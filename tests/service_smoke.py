"""Exercise the generated binary and example plugin. Set CHECK_CACHE=1 for CI services."""
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


def run(binary, plugin):
    with tempfile.TemporaryDirectory() as directory:
        env = dict(os.environ)
        env.setdefault("DATABASE_URL", "sqlite://smoke.db?mode=rwc")
        env["BIND_ADDR"] = "127.0.0.1:3101"
        for _ in range(2):
            subprocess.run([binary, "migrate"], cwd=directory, env=env, check=True)
        contract = subprocess.check_output([binary, "openapi"], cwd=directory, env=env)
        assert json.loads(contract)["components"]["securitySchemes"]["bearer"]["scheme"] == "bearer"
        log_path = Path(directory) / "requests.jsonl"
        with log_path.open("wb") as logs:
            process = subprocess.Popen([binary], cwd=directory, env=env, stdout=logs)
        try:
            origin = "http://" + env["BIND_ADDR"]
            for _ in range(100):
                if process.poll() is not None:
                    raise RuntimeError("API exited during startup")
                try:
                    with urlopen(origin + "/health/ready", timeout=1) as response:
                        if response.status == 204:
                            break
                except URLError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("API never became ready")
            subprocess.run([sys.executable, plugin, origin], check=True)
            marker = "PRIVATE-FIXTURE-MARKER"
            try:
                urlopen(origin + "/api/v1/projects?after=" + marker, timeout=3)
            except HTTPError as error:
                with error:
                    assert error.code == 400
                    request_id = error.headers["x-request-id"]
                    body = error.read().decode()
                    assert json.loads(body)["code"] == "invalid_request" and marker not in body
            else:
                raise AssertionError("invalid cursor should produce a client-safe problem code")
            with urlopen(origin + "/api/v1/projects", timeout=3) as response:
                assert json.load(response) == [{"id": 1, "name": "Foundation"}]
            if env.get("CHECK_CACHE") == "1":
                # A cached value proves that the Redis NX lease and Memcached write both succeeded.
                key = env["CACHE_NAMESPACE"] + ":v1:public-projects:first"
                with socket.create_connection(("127.0.0.1", 11211), timeout=3) as conn:
                    conn.sendall(f"get {key}\r\n".encode())
                    with conn.makefile("rb") as reply:
                        assert reply.readline().startswith(f"VALUE {key} ".encode())
                        assert json.loads(reply.readline()) == [{"id": 1, "name": "Foundation"}]
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
        raw_logs = log_path.read_text(encoding="utf-8")
        assert marker not in raw_logs
        correlated = [json.loads(line) for line in raw_logs.splitlines() if request_id in line]
        assert any(event["fields"].get("operation") == "catalog.parse_cursor" for event in correlated)
        assert any(event["fields"].get("route") == "/api/v1/projects"
                   and event["fields"].get("status") == 400 for event in correlated)


if __name__ == "__main__":
    run(*(str(Path(arg).resolve()) for arg in sys.argv[1:]))
