"""Grade a built candidate against a private sparse feed through real process boundaries."""
import argparse
from contextlib import closing
import json
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import build_opener, ProxyHandler

HERE = Path(__file__).resolve().parent
HTTP = build_opener(ProxyHandler({}))


def fixture(dbfile):
    roots = [7, 19, 52, 77]
    with closing(sqlite3.connect(dbfile)) as db:
        db.execute("INSERT INTO profiles VALUES ('writer','writer','Writer')")
        for post in range(7, 105):
            parent = None if post in roots else 7
            body = None if post == 104 else f"Fixture item {post}"
            db.execute("INSERT INTO posts(id,author,body,reply_to,request_id) VALUES (?,?,?,?,?)",
                       (post, "writer", body, parent, str(post)))
        db.commit()
    return list(reversed(roots))


def grade(app, binary, browser):
    checks = {}
    with tempfile.TemporaryDirectory(prefix="microblog-grade-") as temp:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            address = f"127.0.0.1:{sock.getsockname()[1]}"
        env = {**os.environ, "DATABASE_URL": "sqlite://grade.db?mode=rwc", "BIND_ADDR": address,
               "AUTH_ISSUER": "", "AUTH_TARGET": "", "AUTH_JWKS_URL": "", "CACHE_ENABLED": "false"}
        subprocess.run([binary, "migrate"], cwd=temp, env=env, check=True, stdout=subprocess.DEVNULL, timeout=30)
        roots = fixture(Path(temp) / "grade.db")
        process = subprocess.Popen([binary], cwd=temp, env=env, stdout=subprocess.DEVNULL)
        origin = "http://" + address

        def read(path):
            try:
                response = HTTP.open(origin + "/api/v1" + path, timeout=4)
            except HTTPError as error:
                response = error
            with response:
                return response.status, json.load(response)

        def page(path, expected, cursor):
            status, body = read(path)
            return status == 200 and [p["id"] for p in body["items"]] == expected and body["nextBefore"] == cursor

        try:
            for _ in range(100):
                if process.poll() is not None:
                    raise RuntimeError("API exited before serving its contract")
                try:
                    status, contract = read("/openapi.json")
                    break
                except URLError:
                    time.sleep(.05)
            else:
                raise RuntimeError("API did not start")
            first = "/timeline?limit=2"
            checks["legacy page"] = page(first, [103, 102], 102)
            checks["explicit all"] = page(first + "&kind=all", [103, 102], 102)
            checks["filtered before limit"] = page(first + "&kind=original", roots[:2], roots[1])
            checks["filtered final page"] = page(first + f"&kind=original&before={roots[1]}", roots[2:], None)
            checks["filtered exhaustion"] = page(first + "&kind=original&before=7", [], None)
            checks["thread unaffected"] = page("/posts/7/replies?limit=2", [103, 102], 102)
            status, body = read("/timeline?kind=unsupported")
            checks["unknown kind"] = status == 400 and body.get("code") == "invalid_request"
            status, body = read("/timeline?scope=home&kind=original")
            checks["home requires identity"] = status == 401 and body.get("code") == "unauthorized"
            params = contract["paths"]["/api/v1/timeline"]["get"]["parameters"]
            checks["OpenAPI optional query parameter"] = any(p.get("name") == "kind" and p.get("in") == "query"
                                                             and not p.get("required", False) for p in params)
            if browser:
                result = subprocess.run(["node", HERE / "browser.mjs", app / "web", origin], timeout=60,
                                        text=True, capture_output=True)
                if result.returncode:
                    print(result.stderr)
                checks["browser URL, rows, history, reload, translation"] = result.returncode == 0
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
    return checks


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("app", type=Path)
    parser.add_argument("binary", type=Path)
    parser.add_argument("--browser", action="store_true")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    results = grade(args.app.resolve(), args.binary.resolve(strict=True), args.browser)
    report = json.dumps(results, indent=2) + "\n"
    print(report)
    if args.output:
        args.output.write_text(report, encoding="utf-8")
    raise SystemExit(0 if all(results.values()) else 1)
