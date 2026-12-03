"""Measure an isolated generated API at fixed scheduled arrival rates. Python 3.12+."""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import socket
import sqlite3
import subprocess
import tempfile
from threading import BoundedSemaphore
import time
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


@contextmanager
def fixture(binary, rows):
    with tempfile.TemporaryDirectory() as tmp:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            address = "127.0.0.1:" + str(sock.getsockname()[1])
        env = {k: v for k, v in os.environ.items() if not k.startswith(("AUTH_", "CACHE_"))}
        env.update(BIND_ADDR=address, DATABASE_URL="sqlite://load.db?mode=rwc",
                   CACHE_ENABLED="false", FEATURE_REPORTS="false")
        subprocess.run([binary, "migrate"], env=env, cwd=tmp, check=True, stdout=subprocess.DEVNULL)
        with closing(sqlite3.connect(Path(tmp) / "load.db")) as db:
            db.executemany("INSERT INTO projects(name) VALUES (?)", ((f"Project {i}",) for i in range(2, rows+1)))
            db.commit()
        api = subprocess.Popen([binary], cwd=tmp, env=env, stdout=subprocess.DEVNULL)
        try:
            origin = "http://" + address
            for _ in range(100):
                if api.poll() is not None:
                    raise RuntimeError("API exited before readiness")
                try:
                    with urlopen(origin + "/health/ready", timeout=1) as response:
                        if response.status == 204:
                            break
                except (OSError, URLError):
                    pass
                time.sleep(.05)
            else:
                raise RuntimeError("API did not become ready")
            yield origin
        finally:
            api.terminate()
            try:
                api.wait(timeout=5)
            except subprocess.TimeoutExpired:
                api.kill()
                api.wait()


def fetch(origin, operation, rows):
    after = rows // 2 if operation == "deep_page" else 0
    path = "/api/v1/openapi.json" if operation == "openapi" else f"/api/v1/projects?after={after}"
    try:
        with urlopen(origin + path, timeout=3) as response:
            value = json.load(response)
        if operation == "openapi":
            valid = "get" in value["paths"]["/api/v1/projects"]
        else:
            valid = [r["id"] for r in value] == list(range(after + 1, min(after + 50, rows) + 1))
        return "ok" if valid else "wrong_body"
    except HTTPError as exc:
        return f"http_{exc.code}"
    except (OSError, ValueError, TypeError, KeyError, URLError):
        return "transport_or_body_error"


def step(origin, args, rate):
    # Requests arrive on a schedule independent of response completion. Record any
    # arrival the client cannot start; silently queuing it would conceal saturation.
    pending = []
    slots = BoundedSemaphore(args.clients)
    operations = ("first_page", "deep_page", "first_page", "openapi")
    drops = Counter()
    attempted = rate * args.seconds

    def visit(operation, due):
        try:
            status = fetch(origin, operation, args.rows)
            return operation, status, (time.perf_counter() - due) * 1000
        finally:
            slots.release()

    with ThreadPoolExecutor(max_workers=args.clients) as pool:
        start = time.perf_counter()
        for i in range(attempted):
            due = start + i / rate
            operation = operations[i % len(operations)]
            remaining = due - time.perf_counter()
            if remaining > 0:
                time.sleep(remaining)
            if time.perf_counter() - due > 1 / rate or not slots.acquire(blocking=False):
                drops[operation] += 1
                continue
            pending.append(pool.submit(visit, operation, due))
        observations = [f.result() for f in pending]
        elapsed = time.perf_counter() - start

    result = {}
    passed = True
    for operation in dict.fromkeys(operations):
        group = [(status, duration) for op, status, duration in observations if op == operation]
        durations = sorted(d for _, d in group)
        statuses = Counter(status for status, _ in group)
        offered = len(group) + drops[operation]
        problems = offered - statuses["ok"]
        p = lambda fraction: round(durations[math.ceil(fraction * len(durations)) - 1], 2) if durations else None
        p95 = p(.95)
        within = bool(offered and p95 is not None and p95 <= args.p95_ms and problems / offered <= args.error_fraction)
        passed = passed and within
        result[operation] = dict(offered=offered, completed=len(group), dropped=drops[operation],
                                 statuses=dict(statuses), p50_ms=p(.5), p95_ms=p95, p99_ms=p(.99), passed=within)
    return dict(target_rps=rate, completed_rps=round(len(pending)/elapsed, 2), elapsed_s=round(elapsed, 3),
                operations=result, passed=passed)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path, help="Built API binary; use --release for performance decisions")
    parser.add_argument("--rates", default="10,50,100")
    parser.add_argument("--seconds", type=int, default=10, help="Measurement duration at each rate")
    parser.add_argument("--clients", type=int, default=16)
    parser.add_argument("--rows", type=int, default=10_000)
    parser.add_argument("--p95-ms", type=float, default=300)
    parser.add_argument("--error-fraction", type=float, default=0.001)
    args = parser.parse_args()
    try:
        rates = [int(r) for r in args.rates.split(",")]
    except ValueError:
        parser.error("rates must be comma-separated integers")
    if (rates != sorted(set(rates)) or not all(1 <= r <= 2_000 for r in rates)
            or not 1 <= args.seconds <= 300 or not 1 <= args.clients <= 128 or not 100 <= args.rows <= 1_000_000
            or rates[0] * args.seconds < 4 or not 0 <= args.error_fraction < 1 or not 0 < args.p95_ms):
        parser.error("use increasing rates 1..2000, seconds 1..300, clients 1..128, rows 100..1000000, at least four arrivals per step and valid thresholds")
    binary = args.binary.resolve(strict=True)
    with binary.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    with fixture(binary, args.rows) as origin:
        for operation in ("first_page", "deep_page", "openapi"):
            for _ in range(5):
                if fetch(origin, operation, args.rows) != "ok":
                    raise RuntimeError(f"Warmup failed for {operation}")
        steps = []
        for rate in rates:
            value = step(origin, args, rate)
            steps.append(value)
            if not value["passed"]:
                break
    print(json.dumps(dict(binary_sha256=digest, platform=platform.platform(), cpus=os.cpu_count(),
                          rows=args.rows, clients=args.clients, seconds=args.seconds,
                          warmup_per_operation=5, p95_target_ms=args.p95_ms, error_fraction=args.error_fraction,
                          highest_passing_rps=max((s["target_rps"] for s in steps if s["passed"]), default=None),
                          first_failing_rps=next((s["target_rps"] for s in steps if not s["passed"]), None),
                          steps=steps), indent=2))
    return 0 if all(s["passed"] for s in steps) else 1


if __name__ == "__main__":
    raise SystemExit(main())
