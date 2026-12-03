import json
import os
from pathlib import Path
import subprocess
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlsplit

DEPLOY = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(DEPLOY))
import release


class MetricGateTests(unittest.TestCase):
    def setUp(self):
        self.samples = {"min(up": 1, "unless on (instance)": 0, "max(time": 8, "sum(increase": 200,
                        'status_class="5xx"': 1, "histogram_quantile": 0.15}
        self.mode = "normal"
        self.queries = []
        test = self

        class Prometheus(BaseHTTPRequestHandler):
            def do_GET(self):
                args = parse_qs(urlsplit(self.path).query)
                expr = args["query"][0]
                test.queries.append(expr)
                if test.mode == "offline":
                    self.send_error(503)
                    return
                key = next((k for k in reversed(test.samples) if k in expr), None)
                if key is None:
                    self.send_error(400)
                    return
                result = [{"metric": {}, "value": [float(args["time"][0]), str(test.samples[key])]}]
                if test.mode == "empty":
                    result = []
                payload = {"status": "success", "data": {"resultType": "vector", "result": result}}
                self.send_response(200)
                self.end_headers()
                self.wfile.write(json.dumps(payload).encode())

            def log_message(self, *args):
                pass

        server = ThreadingHTTPServer(("127.0.0.1", 0), Prometheus)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(thread.join)
        self.addCleanup(server.shutdown)
        self.endpoint = f"http://127.0.0.1:{server.server_port}"

    def assess(self):
        return subprocess.run([sys.executable, str(DEPLOY / "canary.py")],
                              env={**os.environ, "PROMETHEUS_URL": self.endpoint,
                                   "CANARY_HASH": "abc123", "POD_NAMESPACE": "production"},
                              text=True, capture_output=True, timeout=15)

    def test_promotes_healthy_candidate_only(self):
        result = self.assess()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["errors"], 1)
        self.assertEqual(len(self.queries), 6)
        for query in self.queries:
            self.assertIn('namespace="production",rollout_hash="abc123"', query)

    def test_regressions_and_insufficient_evidence_fail_the_job(self):
        for key, value in (('status_class="5xx"', 3), ("histogram_quantile", .31),
                           ("sum(increase", 99), ("min(up", 0), ("unless on (instance)", 1), ("max(time", 46),
                           ("histogram_quantile", "NaN")):
            with self.subTest(key=key), patch.dict(self.samples, {key: value}):
                self.assertNotEqual(self.assess().returncode, 0)
        for self.mode in ("offline", "empty"):
            with self.subTest(mode=self.mode):
                self.assertNotEqual(self.assess().returncode, 0)


class ReleaseTests(unittest.TestCase):
    sha = "a" * 40
    promotion = "abc123"

    def rollout(self, generation=2, promotion=promotion, sha=sha, **status):
        return json.dumps({"metadata": {"generation": generation, "resourceVersion": "24",
                                        "annotations": {"foundation.promotion": promotion}},
                           "spec": {"template": {"metadata": {"annotations": {"foundation.release": sha}}}},
                           "status": status})

    def test_observes_its_own_promotion(self):
        kube = Mock(side_effect=[
            self.rollout(observedGeneration="1", phase="Healthy", stableRS="old", currentPodHash="old"),
            self.rollout(generation=3, observedGeneration="2", phase="Healthy", stableRS="old", currentPodHash="old"),
            self.rollout(generation=3, observedGeneration="3", phase="Healthy", stableRS="new", currentPodHash="new"),
        ])
        release.wait_for_release(kube, self.promotion, self.sha, interval=0)
        self.assertEqual(kube.call_count, 3)

    def test_reports_controller_abort_and_never_mutates_a_successor(self):
        for result in (self.rollout(observedGeneration="2", phase="Degraded", abort=True),
                       self.rollout(promotion="successor"), self.rollout(sha="b" * 40)):
            kube = Mock(return_value=result)
            with self.assertRaises(RuntimeError):
                release.wait_for_release(kube, self.promotion, self.sha, timeout=0)
            self.assertEqual(kube.call_count, 1)

    def test_deadline_aborts_own_candidate(self):
        kube = Mock(return_value=self.rollout(observedGeneration="2", phase="Progressing"))
        with self.assertRaisesRegex(RuntimeError, "abort"):
            release.wait_for_release(kube, self.promotion, self.sha, timeout=0)
        self.assertEqual(kube.call_args.args[:5], ("patch", "rollout", "foundation", "--subresource=status", "--type=json"))
        patch_ops = json.loads(kube.call_args.args[-1])
        self.assertEqual(patch_ops[0], {"op": "test", "path": "/metadata/generation", "value": 2})
        self.assertIn({"op": "test", "path": "/metadata/annotations/foundation.promotion", "value": self.promotion}, patch_ops)
        self.assertIn({"op": "test", "path": "/metadata/resourceVersion", "value": "24"}, patch_ops)
        self.assertEqual(patch_ops[-1], {"op": "add", "path": "/status/abort", "value": True})

    def test_failed_migration_keeps_current_release(self):
        kube = Mock(side_effect=[self.rollout(), "", "job.batch/migration", subprocess.CalledProcessError(1, "wait")])
        with self.assertRaises(subprocess.CalledProcessError):
            release.deploy(kube, {"API_IMAGE": "reg/api@sha256:" + "a" * 64}, bootstrap=False)
        self.assertEqual(kube.call_count, 4)
        self.assertFalse(any("kind: Rollout" in c.kwargs.get("manifest", "") for c in kube.call_args_list))

    def test_requires_immutable_release_and_intent_for_first_deploy(self):
        with patch.dict(os.environ, {"API_IMAGE": "reg/api:latest", "WEB_IMAGE": "reg/web:latest",
                                     "RELEASE_SHA": self.sha}), self.assertRaises(ValueError):
            release.release_values()
        kube = Mock(return_value="")
        with self.assertRaisesRegex(RuntimeError, "bootstrap"):
            release.deploy(kube, {}, bootstrap=False)
        self.assertEqual(kube.call_count, 1)
