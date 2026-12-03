"""Exercise dependency loss in a new local fixture. Run with --help for prerequisites."""
import argparse
from contextlib import closing, contextmanager, ExitStack
import json
import os
from pathlib import Path
import re
import secrets
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import build_opener, ProxyHandler

CATALOG = "/api/v1/projects"
SEEDED = [{"id": 1, "name": "Foundation"}]
LOCAL_HTTP = build_opener(ProxyHandler({}))
LOCAL_ENGINE = (
    "npipe:////./pipe/docker_engine" if os.name == "nt" else "unix:///var/run/docker.sock"
)


def evidence(stage, **fields):
    print(json.dumps({"stage": stage, **fields}), flush=True)


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def eventually(check, timeout=25):
    deadline = time.monotonic() + timeout
    while True:
        try:
            return check()
        except (OSError, ValueError, AssertionError, URLError, subprocess.CalledProcessError):
            if time.monotonic() >= deadline:
                raise
            time.sleep(0.25)


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def docker(*args, timeout=30):
    result = subprocess.run(
        ["docker", "--host", LOCAL_ENGINE, *args], capture_output=True,
        text=True, timeout=timeout,
    )
    if result.returncode:
        raise subprocess.CalledProcessError(
            result.returncode, ["docker", args[0]], stderr=result.stderr.strip()
        )
    return result.stdout.strip()


def fixture_container(stack, run_id, image, internal_port, *options):
    port = free_port()
    output = docker(
        "create", "--label", f"foundation.reliability={run_id}",
        "--publish", f"127.0.0.1:{port}:{internal_port}", *options, image, timeout=180,
    )
    container = output.splitlines()[-1]
    require(re.fullmatch(r"[0-9a-f]{64}", container), "Docker returned no container ID")
    stack.callback(docker, "rm", "--force", "--volumes", container)
    docker("start", container)
    return container, port


@contextmanager
def running_api(binary, directory, database_url, cache=None, *, migrate=True):
    port = free_port()
    # Keep platform loader variables. Pin application settings, including auth, so a
    # shell or parent .env cannot redirect this fixture to another database or service.
    env = {**os.environ, "DATABASE_URL": database_url, "BIND_ADDR": f"127.0.0.1:{port}",
           "FEATURE_REPORTS": "false", "AUTH_ISSUER": "", "AUTH_TARGET": "", "AUTH_JWKS_URL": "",
           "CACHE_ENABLED": "false", **(cache or {})}
    if migrate:
        subprocess.run([binary, "migrate"], env=env, cwd=directory, check=True, timeout=30,
                       stdout=subprocess.DEVNULL)
    with (directory / "api.log").open("wb") as log:
        process = subprocess.Popen([binary], env=env, cwd=directory, stdout=log, stderr=log)
        try:
            origin = f"http://127.0.0.1:{port}"

            def ready():
                if process.poll() is not None:
                    raise RuntimeError(f"API exited during startup ({process.returncode})")
                expect(origin, "/health/ready", 204)

            eventually(ready)
            yield origin
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)


def expect(origin, path, status, *, body=None, problem=None):
    started = time.monotonic()
    try:
        response = LOCAL_HTTP.open(origin + path, timeout=6)
    except HTTPError as error:
        response = error
    with response:
        require(response.status == status, f"{path}: expected {status}, got {response.status}")
        if body is not None:
            require(json.load(response) == body, f"{path}: catalog data changed")
        if problem:
            require(response.headers.get_content_type() == "application/problem+json",
                    f"{path}: missing problem media type")
            value = json.load(response)
            require(value["code"] == problem and value["status"] == status,
                    f"{path}: unexpected problem response")
        evidence("probe", path=path, status=status,
                 elapsed_ms=round((time.monotonic() - started) * 1000),
                 request_id=response.headers.get("x-request-id"))


def healthy(origin):
    expect(origin, "/health/live", 204)
    expect(origin, "/health/ready", 204)
    expect(origin, CATALOG, 200, body=SEEDED)
    expect(origin, CATALOG + "?after=1", 200, body=[])


def database_outage(origin):
    expect(origin, "/health/live", 204)
    expect(origin, "/health/ready", 503)
    expect(origin, CATALOG + "?after=1", 503, problem="unavailable")


def sqlite_exercise(binary, directory):
    database = directory / "exercise.db"
    with running_api(binary, directory, "sqlite://exercise.db?mode=rwc") as origin:
        evidence("steady", fixture="sqlite")
        healthy(origin)
        with closing(sqlite3.connect(database)) as connection:
            connection.execute("ALTER TABLE projects RENAME TO exercise_unavailable")
            try:
                evidence("fault", dependency="catalog table")
                database_outage(origin)
            finally:
                connection.execute("ALTER TABLE exercise_unavailable RENAME TO projects")
        evidence("recovered", dependency="catalog table")
        healthy(origin)


def cache_command(port, command):
    with socket.create_connection(("127.0.0.1", port), timeout=2) as sock:
        sock.sendall(command.encode("ascii") + b"\r\n")
        with sock.makefile("rb") as stream:
            header = stream.readline()
            if header.startswith(b"VALUE "):
                data = json.loads(stream.readline())
                require(stream.readline() == b"END\r\n", "incomplete Memcached reply")
                return data
            return header.strip().decode("ascii")


def container_exercise(binary, directory):
    run_id = secrets.token_hex(10)
    namespace = "exercise-" + run_id
    key = namespace + ":v1:public-projects:first"
    evidence("fixture", label=f"foundation.reliability={run_id}")
    with ExitStack() as stack:
        postgres, pg_port = fixture_container(
            stack, run_id, "postgres:17-alpine", 5432, "-e", "POSTGRES_DB=foundation",
            "-e", "POSTGRES_USER=foundation", "-e", "POSTGRES_PASSWORD=fixture-only",
        )
        redis, redis_port = fixture_container(stack, run_id, "redis:7-alpine", 6379)
        memcached, mem_port = fixture_container(stack, run_id, "memcached:1.6-alpine", 11211)
        eventually(lambda: docker("exec", postgres, "pg_isready", "-h", "127.0.0.1",
                                 "-U", "foundation", "-d", "foundation"))
        cache = {
            "CACHE_ENABLED": "true", "CACHE_NAMESPACE": namespace,
            "REDIS_URL": f"redis://127.0.0.1:{redis_port}/",
            "MEMCACHED_URL": f"memcache://127.0.0.1:{mem_port}?timeout=0.1",
        }
        database = f"postgres://foundation:fixture-only@127.0.0.1:{pg_port}/foundation"
        with running_api(binary, directory, database, cache) as origin:
            def warm():
                expect(origin, CATALOG, 200, body=SEEDED)
                require(cache_command(mem_port, "get " + key) == SEEDED,
                        "expected successful cache fill")

            evidence("steady", fixture="postgres-redis-memcached")
            healthy(origin)
            eventually(warm)

            for name, container in [("redis", redis), ("memcached", memcached),
                                    ("postgres", postgres)]:
                if name == "redis":
                    require(cache_command(mem_port, "delete " + key) == "DELETED",
                            "could not prepare cold-cache workload")
                docker("stop", "--time", "3", container)
                try:
                    evidence("fault", dependency=name)
                    if name == "postgres":
                        database_outage(origin)
                    else:
                        healthy(origin)
                        if name == "redis":
                            require(cache_command(mem_port, "get " + key) == "END",
                                    "cache was filled without its refresh lease")
                finally:
                    docker("start", container)
                evidence("recovery-start", dependency=name)
                eventually(lambda: healthy(origin))
                eventually(warm)
                evidence("recovered", dependency=name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path, help="generated foundation-api built with --all-features")
    parser.add_argument("--sqlite", action="store_true", help="exercise temporary SQLite schema loss without Docker")
    args = parser.parse_args()
    binary = args.binary.resolve(strict=True)
    with tempfile.TemporaryDirectory(prefix="foundation-reliability-") as folder:
        exercise = sqlite_exercise if args.sqlite else container_exercise
        exercise(binary, Path(folder))
    evidence("complete", cleanup="finished")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, AssertionError, RuntimeError, subprocess.SubprocessError) as error:
        evidence("failed", error=str(error), diagnostic=getattr(error, "stderr", None))
        sys.exit(1)
