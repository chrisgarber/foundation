# Explain why a green aggregate can reject a release

At the 10% rollout step, two discovered API targets are up. One exports catalog request counters and latency buckets; the other exports no catalog metrics. Even a high traffic count and low p95 from the first target leave an entire target unobserved.

Follow [the generated gate](../../../../deploy/canary.py) from `assess` to `missing_targets`. The query uses per-instance series coverage and an `unless on (instance)` difference against discovered targets. In a disposable environment, expose ordinary traffic on one target and a successful scrape with missing catalog series on the other. Verify the release rejects with one missing target. Repeat with healthy metrics from both before changing thresholds.

Finally inspect the actual controller decision and Service/route state. The useful evidence chain is release SHA → candidate pod hash → AnalysisRun phase → stable Service selector → route weight. A nonzero process exit from the metric script proves just one link in that chain. [Argo rollout analysis](https://argo-rollouts.readthedocs.io/en/stable/features/analysis/)
