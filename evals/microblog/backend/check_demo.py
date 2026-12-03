"""Exercise a compiled microblog through its real CLI and anonymous HTTP entry points."""
import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import build_opener, ProxyHandler


HTTP = build_opener(ProxyHandler({}))
METHODS = {
    "/me/profile": ["get", "put"], "/profiles/{handle}": ["get"],
    "/profiles/{handle}/follow": ["put", "delete"], "/posts": ["post"],
    "/posts/{id}": ["get", "delete"], "/posts/{id}/like": ["put", "delete"],
    "/posts/{id}/replies": ["get"], "/timeline": ["get"],
}


def fetch(origin, path, status=200):
    try:
        response = HTTP.open(origin + path, timeout=4)
    except HTTPError as err:
        response = err
    with response:
        if response.status != status:
            raise AssertionError(f"{path}: expected {status}, got {response.status}")
        return response.headers, response.read()


@contextmanager
def live(binary, cwd, env):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        host, port = sock.getsockname()
    address = f"{host}:{port}"
    env = {**env, "BIND_ADDR": address}
    with (cwd / "service.log").open("ab") as log:
        process = subprocess.Popen([binary], cwd=cwd, env=env, stdout=log, stderr=log)
        try:
            origin = f"http://{address}"
            deadline = time.monotonic() + 15
            while True:
                if process.poll() is not None:
                    raise RuntimeError(f"API exited during startup: {process.returncode}")
                try:
                    fetch(origin, "/health/ready", 204)
                    break
                except URLError:
                    if time.monotonic() >= deadline:
                        raise
                    time.sleep(.05)
            yield origin
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)


def check(binary):
    binary = Path(binary).resolve(strict=True)
    with tempfile.TemporaryDirectory(prefix="foundation-social-") as folder:
        work = Path(folder)
        env = {**os.environ, "DATABASE_URL": "sqlite://social.db?mode=rwc",
               "CACHE_ENABLED": "false", "AUTH_ISSUER": "", "AUTH_TARGET": "",
               "AUTH_JWKS_URL": "", "FEATURE_REPORTS": "false"}
        for command in ("migrate", "migrate", "demo-social"):
            subprocess.run([binary, command], cwd=work, env=env, check=True, timeout=30)
        rejected = subprocess.run([binary, "demo-social"], cwd=work, env=env, capture_output=True)
        assert rejected.returncode and b"requires an empty social database" in rejected.stderr
        contract = json.loads(subprocess.check_output([binary, "openapi"], cwd=work, env=env))
        for path, methods in METHODS.items():
            for method in methods:
                op = contract["paths"]["/api/v1" + path][method]
                assert "application/problem+json" in op["responses"]["503"]["content"], (path, method)
        with live(binary, work, env) as origin:
            def get(path):
                headers, body = fetch(origin, "/api/v1" + path)
                assert headers["cache-control"] == "private, no-store"
                return json.loads(body)
            page = get("/timeline?limit=2")
            assert [p["author"]["handle"] for p in page["items"]] == ["joan", "omar"]
            second = get(f'/timeline?before={page["nextBefore"]}&limit=2')
            assert len(second["items"]) == 1 and second["nextBefore"] is None
            root = second["items"][0]
            assert root["author"]["handle"] == "mira" and root["likeCount"] == 1
            assert get(f'/posts/{root["id"]}/replies')["items"][0]["id"] == page["items"][1]["id"]
            assert get("/profiles/mira")["followedByMe"] is False
            headers, problem = fetch(origin, "/api/v1/timeline?scope=home", 401)
            assert headers["www-authenticate"] == "Bearer" and json.loads(problem)["code"] == "unauthorized"
            _, live_contract = fetch(origin, "/api/v1/openapi.json")
            assert json.loads(live_contract) == contract
        print("Passed migration replay, demo persistence, public feed and thread, private denial and 12 OpenAPI operations.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    check(parser.parse_args().binary)
