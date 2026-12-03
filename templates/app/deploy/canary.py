"""Measure a single candidate from inside an Argo AnalysisRun Job."""
import json
import math
import os
import re
import time
from urllib.parse import urlencode
from urllib.request import urlopen


def sample(endpoint, expression, at):
    query = urlencode({"query": expression, "time": at, "timeout": "10s"})
    with urlopen(endpoint.rstrip("/") + "/api/v1/query?" + query, timeout=15) as response:
        payload = json.load(response)
    if payload["status"] != "success" or payload.get("warnings"):
        raise ValueError("Prometheus reported an incomplete query")
    data = payload["data"]
    if data["resultType"] != "vector" or len(data["result"]) != 1:
        raise ValueError("expected one Prometheus sample")
    timestamp, raw = data["result"][0]["value"]
    value = float(raw)
    if not math.isfinite(float(timestamp)) or abs(float(timestamp) - at) > 2 or not math.isfinite(value) or value < 0:
        raise ValueError("invalid Prometheus sample")
    return value


def assess(endpoint, namespace, revision, at):
    for label in (namespace, revision):
        if not re.fullmatch("[a-z0-9][a-z0-9.-]*", label):
            raise ValueError("invalid candidate selector")
    pods = f'job="foundation-api",namespace="{namespace}",rollout_hash="{revision}"'
    selector = pods + ',route="/api/v1/projects"'
    requests = f"foundation_http_requests_total{{{selector}}}"
    failures = f'foundation_http_requests_total{{{selector},status_class="5xx"}}'
    latency = f"foundation_http_request_duration_seconds_bucket{{{selector}}}"
    # Every discovered replica must contribute current counters and usable rates.
    # A successful scrape can contain none of the metrics from our middleware.
    classes = f'foundation_http_requests_total{{{selector},status_class=~"2xx|4xx|5xx"}}'
    buckets = f'foundation_http_request_duration_seconds_bucket{{{selector},le=~"0[.]3|[+]Inf"}}'
    def coverage(series, required):
        return f"(count by (instance) (rate({series}[2m]) and {series}) == {required})"

    reporting = f"({coverage(classes, 3)} and on (instance) {coverage(buckets, 2)})"
    expressions = {
        "targets_up": f"min(up{{{pods}}})",
        "missing_targets": f"count(up{{{pods}}} unless on (instance) {reporting}) or vector(0)",
        "scrape_age_s": f"max(time() - timestamp({requests}))",
        "requests": f"sum(increase({requests}[2m]))",
        "errors": f"sum(increase({failures}[2m]))",
        "p95_s": f"histogram_quantile(0.95, sum by (le) (rate({latency}[2m])))",
    }
    values = {name: sample(endpoint, expr, at) for name, expr in expressions.items()}
    print(json.dumps({"revision": revision, **values}), flush=True)
    return (values["targets_up"] == 1 and values["missing_targets"] == 0
            and values["scrape_age_s"] <= 45 and values["requests"] >= 100
            and values["errors"] <= 0.01 * values["requests"] and values["p95_s"] <= 0.30)


if __name__ == "__main__":
    passed = assess(os.environ["PROMETHEUS_URL"], os.environ["POD_NAMESPACE"],
                    os.environ["CANARY_HASH"], time.time())
    raise SystemExit(0 if passed else 1)
