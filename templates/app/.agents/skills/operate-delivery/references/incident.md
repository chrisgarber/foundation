# Trace a release

1. Capture the branch or queue SHA, pipeline URL, failing command and both image digests. Compare them with the packaged `release.env`. Check cluster context and namespace.
2. For startup failures, inspect the migration Job status and logs, pod events, pull credentials and readiness probes. Verify the database accepts connections from the namespace. Redact credential values.
3. For a canary failure, inspect the Rollout generation, stableRS/currentPodHash, AnalysisRun phase, analysis Job log, VirtualService weights and stable Service selector. Query the same revision, namespace and time in Prometheus. Separate missing targets, stale scrapes and insufficient traffic from elevated errors or latency.
4. Verify the stable catalog route and identity journey through the gateway. If both revisions fail after a migration, investigate schema compatibility and use the database recovery plan. Record impact, recovery time, selected evidence and the follow-up check.

Use the promotion and recovery commands in `docs/delivery.md`. Rehearse the fixed artifact on staging and confirm that the same failure signal still rejects a bad candidate.
