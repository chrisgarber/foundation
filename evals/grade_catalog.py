"""Grade an example's compiled, shared-cache-enabled API through HTTP."""
import argparse
from contextlib import closing, contextmanager
import json
import os
from pathlib import Path
import socket
from socketserver import StreamRequestHandler, ThreadingTCPServer
import sqlite3
import subprocess
import tempfile
from threading import Thread
import time
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


def read(url):
    try:
        with urlopen(url, timeout=5) as response:
            return response.status, json.loads(response.read() or b"null")
    except HTTPError as error:
        return error.code, None


class WarmPage(StreamRequestHandler):
    """Serve one warm Memcached key. Cache misses fall back to the real SQLite DB."""
    def handle(self):
        for line in self.rfile:
            if line == b"version\r\n":
                self.wfile.write(b"VERSION 1.6\r\n")
            elif line.startswith(b"get "):
                key = line.strip().split()[1]
                if key == b"pilot:v1:public-projects:first":
                    value = self.server.page
                    self.wfile.write(b"VALUE %s 0 %d\r\n%s\r\n" % (key, len(value), value))
                self.wfile.write(b"END\r\n")
            else:
                return


@contextmanager
def running_api(binary, directory, env):
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        address = "127.0.0.1:" + str(probe.getsockname()[1])
    process = subprocess.Popen([binary], cwd=directory, env={**env, "BIND_ADDR": address},
                               stdout=subprocess.DEVNULL)
    try:
        origin = "http://" + address
        for _ in range(100):
            if process.poll() is not None:
                raise RuntimeError("API exited before becoming ready")
            try:
                if read(origin + "/health/ready")[0] == 204:
                    break
            except (URLError, OSError):
                pass
            time.sleep(0.05)
        else:
            raise RuntimeError("API did not become ready")
        yield origin
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def grade(binary):
    with tempfile.TemporaryDirectory() as directory, ThreadingTCPServer(("127.0.0.1", 0), WarmPage) as cache:
        env = {k: v for k, v in os.environ.items() if not k.startswith(("AUTH_", "CACHE_", "FEATURE_"))}
        env.update(DATABASE_URL="sqlite://catalog.db?mode=rwc", CACHE_ENABLED="false")
        subprocess.run([binary, "migrate"], env=env, cwd=directory, stdout=subprocess.DEVNULL, check=True)
        names = ["Foundation", "Atlas", "Atlas East", "Atlas", "Atlas_1", "AtlasX1"] + ["Other"] * 54
        rows = [{"id": i, "name": n} for i, n in enumerate(names, 1)]
        with closing(sqlite3.connect(Path(directory) / "catalog.db")) as db:
            db.executemany("INSERT INTO projects(name) VALUES (?)", [(n,) for n in names[1:]])
            db.commit()
        results = {}
        with running_api(binary, directory, env) as origin:
            path = origin + "/api/v1/projects"
            for label, query, expected in [
                ("default page shape and size", "", rows[:50]),
                ("legacy second page", "?after=50", rows[50:]),
                ("minimum limit", "?limit=1", rows[:1]),
                ("maximum limit", "?limit=50", rows[:50]),
                ("exact duplicates in ID order", "?name=Atlas", [rows[1], rows[3]]),
                ("literal underscore", "?name=Atlas_1", [rows[4]]),
                ("filter limit and exclusive cursor together", "?after=2&name=Atlas&limit=1", [rows[3]]),
                ("absent name", "?name=Sunset", []),
            ]:
                results[label] = read(path + query) == (200, expected)
            for value in ("0", "51", "abc"):
                results["reject limit=" + value] = read(path + "?limit=" + value)[0] == 400
            _, contract = read(origin + "/api/v1/openapi.json")
            op = contract["paths"]["/api/v1/projects"]["get"]
            optional = {p["name"] for p in op.get("parameters", [])
                        if p.get("in") == "query" and not p.get("required", False)}
            results["optional inputs in live OpenAPI"] = {"after", "name", "limit"} <= optional

        warm = [dict(row) for row in rows[:50]]
        warm[0]["name"] = "Previously published name"
        cache.page = json.dumps(warm).encode()
        cache.daemon_threads = True
        thread = Thread(target=cache.serve_forever, daemon=True)
        thread.start()
        try:
            env.update(CACHE_ENABLED="true", CACHE_NAMESPACE="pilot", REDIS_URL="redis://127.0.0.1:1/",
                       MEMCACHED_URL=f"memcache://127.0.0.1:{cache.server_address[1]}?protocol=ascii&timeout=0.1")
            with running_api(binary, directory, env) as origin:
                path = origin + "/api/v1/projects"
                results["legacy warm cache still served"] = read(path) == (200, warm)
                results["warm first page respects name"] = read(path + "?name=Atlas") == (200, [rows[1], rows[3]])
                code, page = read(path + "?limit=1")
                results["warm first page respects limit"] = code == 200 and page in (warm[:1], rows[:1])
        finally:
            cache.shutdown()
            thread.join()
        return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    results = grade(parser.parse_args().binary.resolve())
    print(json.dumps(results, indent=2))
    raise SystemExit(0 if all(results.values()) else 1)
