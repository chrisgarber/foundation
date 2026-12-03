"""Exercise the generated canary analysis with loopback API replicas and real Prometheus."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager, ExitStack, redirect_stdout
import io
import json
from pathlib import Path
import runpy
import sqlite3
import subprocess
import tempfile
import time
from urllib.error import HTTPError


NAMESPACE = "foundation-production"
CATALOG = "/api/v1/projects"


def target(address, revision, port_name="api"):
    return {"targets": [address], "labels": {
        "__meta_kubernetes_pod_label_app": "foundation",
        "__meta_kubernetes_pod_container_port_name": port_name,
        "__meta_kubernetes_namespace": NAMESPACE,
        "__meta_kubernetes_pod_label_rollouts_pod_template_hash": revision,
    }}


@contextmanager
def prometheus(executable, directory, deploy, port, targets):
    # Retain the generated job and all relabeling. Replace the Kubernetes API
    # discovery input with the same pod meta labels in a private target file.
    job = (deploy / "prometheus-scrape.yaml").read_text()
    prefix, discovery = job.split("  kubernetes_sd_configs:", 1)
    _, relabel = discovery.split("  relabel_configs:", 1)
    prefix = prefix.replace("scrape_interval: 15s", "scrape_interval: 1s")
    config = ("global: {scrape_timeout: 1s}\nscrape_configs:\n" + prefix
              + "  file_sd_configs: [{files: ['targets.json']}]\n  relabel_configs:" + relabel)
    (directory / "prometheus.yml").write_text(config)
    (directory / "targets.json").write_text(json.dumps(targets))
    with (directory / "prometheus.log").open("wb") as log:
        process = subprocess.Popen([
            executable, "--config.file=prometheus.yml", "--storage.tsdb.path=data",
            f"--web.listen-address=127.0.0.1:{port}",
        ], cwd=directory, stdout=log, stderr=log)
        try:
            yield f"http://127.0.0.1:{port}"
        except BaseException:
            print((directory / "prometheus.log").read_text(errors="replace"))
            raise
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)


def run(app, binary, server):
    fixture = runpy.run_path(str(app / "tools" / "reliability.py"))
    gate = runpy.run_path(str(app / "deploy" / "canary.py"))
    with tempfile.TemporaryDirectory() as temp, ExitStack() as stack:
        directory = Path(temp)
        replicas = []
        for name in ("fast", "slow"):
            replica = directory / name
            replica.mkdir()
            replicas.append(stack.enter_context(fixture["running_api"](
                str(binary), replica, "sqlite://fixture.db?mode=rwc")))
        fast, slow = replicas
        port = fixture["free_port"]()
        targets = [target(url.removeprefix("http://"), "candidate") for url in replicas]
        targets.extend([
            target(fast.removeprefix("http://"), "control"),
            target(fast.removeprefix("http://"), "partial"),
            target(f"127.0.0.1:{port}", "partial"),  # reachable with no catalog telemetry
            target(f"127.0.0.1:{port}", "candidate", "http"),  # web sidecar is filtered
        ])
        endpoint = stack.enter_context(prometheus(server, directory, app / "deploy", port, targets))

        def read(url, status=200):
            try:
                response = fixture["LOCAL_HTTP"].open(url + CATALOG, timeout=6)
            except HTTPError as error:
                response = error
            with response:
                assert response.status == status, (response.status, status)
                if status == 200:
                    assert json.load(response) == fixture["SEEDED"]

        def observed(query, expected):
            def check():
                value = gate["sample"](endpoint, query, time.time())
                assert value == expected, (query, expected, value)
            fixture["eventually"](check)

        def counter(revision, status, count):
            observed(f'sum(foundation_http_requests_total{{rollout_hash="{revision}",'
                     f'route="{CATALOG}",status_class="{status}"}})', count)

        def decision(stage, revision, expected, future=0):
            output = io.StringIO()
            with redirect_stdout(output):
                passed = gate["assess"](endpoint, NAMESPACE, revision, time.time() + future)
            values = json.loads(output.getvalue())
            print(stage, values, flush=True)
            assert passed == expected, (stage, values)
            return values

        observed('sum(up{job="foundation-api",rollout_hash="candidate"})', 2)
        # Prometheus schedules each revision's scrape independently. Establish
        # a zero baseline in every series before generating the request burst.
        observed('count(count_over_time(up{job="foundation-api"}[2m]) >= 2)', 5)
        for revision in ("candidate", "control", "partial"):
            counter(revision, "2xx", 0)
        counter("candidate", "5xx", 0)
        read(fast)
        counter("candidate", "2xx", 1)
        low = decision("low traffic", "candidate", False)
        assert low["missing_targets"] == 0 and low["requests"] < 100

        def slow_reads(number):
            # Hold the local SQLite read lock across request handling, so the
            # generated middleware records actual responses over the SLO bucket.
            with closing(sqlite3.connect(directory / "slow" / "fixture.db")) as db:
                with ThreadPoolExecutor(max_workers=number) as pool:
                    db.execute("BEGIN EXCLUSIVE")
                    pending = [pool.submit(read, slow) for _ in range(number)]
                    time.sleep(0.8)
                    db.rollback()
                    for future in pending:
                        future.result()

        slow_reads(1)
        for _ in range(128):
            read(fast)
        counter("candidate", "2xx", 130)
        healthy = decision("healthy across replicas", "candidate", True)
        assert healthy["errors"] == 0 and healthy["p95_s"] <= 0.30
        observed('sum(up{rollout_hash="partial"})', 2)
        counter("partial", "2xx", 129)
        assert decision("partial metrics", "partial", False)["missing_targets"] == 1
        stale = decision("old scrape", "candidate", False, future=50)
        assert stale["scrape_age_s"] > 45 and stale["requests"] >= 100

        slow_reads(8)
        slow_reads(8)
        counter("candidate", "2xx", 146)
        assert decision("slow catalog", "candidate", False)["p95_s"] > 0.30
        counter("control", "2xx", 129)
        decision("other revision isolated", "control", True)

        with closing(sqlite3.connect(directory / "fast" / "fixture.db")) as db:
            db.execute("ALTER TABLE projects RENAME TO unavailable")
        for _ in range(12):
            read(fast, 503)
        counter("candidate", "5xx", 12)
        counter("control", "5xx", 12)
        errors = decision("server errors", "control", False)
        assert errors["errors"] > 0.01 * errors["requests"] and errors["p95_s"] <= 0.30
        try:
            gate["assess"](endpoint, NAMESPACE, "absent", time.time())
        except ValueError as error:
            assert "expected one Prometheus sample" in str(error)
        else:
            raise AssertionError("gate accepted a missing revision")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ("app", "binary", "prometheus"):
        parser.add_argument(argument, type=lambda value: Path(value).resolve())
    args = parser.parse_args()
    run(args.app, args.binary, args.prometheus)
