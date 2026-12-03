"""Promote a packaged release into the kubectl namespace selected by the operator."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import time
import uuid

HERE = Path(__file__).resolve().parent
IMAGE = re.compile(r"[a-z0-9][a-z0-9./:_-]*@sha256:[a-f0-9]{64}")


def release_values():
    values = {name: os.environ[name] for name in ("API_IMAGE", "WEB_IMAGE", "RELEASE_SHA")}
    if not all(IMAGE.fullmatch(values[name]) for name in ("API_IMAGE", "WEB_IMAGE")):
        raise ValueError("Both published images must be pinned by registry digest")
    if not re.fullmatch("(?:[a-f0-9]{40}|[a-f0-9]{64})", values["RELEASE_SHA"]):
        raise ValueError("Expected a full release commit SHA")
    return values


def render(file, values):
    manifest = (HERE / file).read_text(encoding="utf-8")
    for key, value in values.items():
        manifest = manifest.replace("__" + key + "__", value)
    return manifest


def get_rollout(kube):
    raw = kube("get", "rollout", "foundation", "--ignore-not-found", "-o", "json")
    return json.loads(raw) if raw.strip() else None


def wait_for_release(kube, promotion, sha, timeout=1200, interval=5):
    deadline = time.monotonic() + timeout
    while True:
        rollout = get_rollout(kube)
        if not rollout or rollout["metadata"].get("annotations", {}).get("foundation.promotion") != promotion or (
            rollout["spec"]["template"]["metadata"]["annotations"]["foundation.release"] != sha
        ):
            raise RuntimeError("Another release replaced the observed revision")
        # Argo's typed revision update can default the spec and advance its generation.
        generation = rollout["metadata"]["generation"]
        status = rollout.get("status", {})
        if str(status.get("observedGeneration")) == str(generation):
            phase = status.get("phase")
            if phase == "Healthy" and status.get("stableRS") == status.get("currentPodHash") and status.get("stableRS"):
                return
            if phase == "Degraded" or status.get("abort"):
                raise RuntimeError("Argo rejected the release. Inspect the Rollout and AnalysisRun")
        if time.monotonic() >= deadline:
            operations = [{"op": "test", "path": "/metadata/generation", "value": generation},
                          {"op": "test", "path": "/metadata/resourceVersion", "value": rollout["metadata"]["resourceVersion"]},
                          {"op": "test", "path": "/metadata/annotations/foundation.promotion", "value": promotion},
                          {"op": "test", "path": "/spec/template/metadata/annotations/foundation.release", "value": sha},
                          {"op": "add", "path": "/status/abort", "value": True}]
            kube("patch", "rollout", "foundation", "--subresource=status", "--type=json", "-p", json.dumps(operations))
            raise RuntimeError("Timed out and requested a rollout abort")
        time.sleep(interval)


def deploy(kube, values, bootstrap):
    current = get_rollout(kube)
    if (current is None) != bootstrap:
        raise RuntimeError("Use --bootstrap exactly once to establish the first stable release")
    kube("apply", "-f", "-", manifest=render("analysis.yaml", values))
    job = kube("create", "-f", "-", "-o", "name", manifest=render("migration.yaml", values)).strip()
    print("Waiting for", job, flush=True)
    kube("wait", "--for=condition=complete", "--timeout=310s", job)
    promotion = uuid.uuid4().hex
    kube("apply", "-f", "-", manifest=render("rollout.yaml", {**values, "PROMOTION_ID": promotion}))
    wait_for_release(kube, promotion, values["RELEASE_SHA"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--namespace", required=True)
    parser.add_argument("--bootstrap", action="store_true")
    args = parser.parse_args()

    def kubectl(*command, manifest=None):
        return subprocess.run(["kubectl", *command, "--namespace", args.namespace], input=manifest,
                              text=True, stdout=subprocess.PIPE, check=True).stdout

    deploy(kubectl, release_values(), args.bootstrap)
