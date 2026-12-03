---
name: debug-service
description: Diagnose an application or infrastructure incident, verify a configuration change at runtime, and hand off reproducible findings.
---

Worked example — [Trace a configuration rollout to a running pod](references/config-adoption.md).

Start with one observed user operation, UTC interval, environment and release. Capture its expected and actual status, request ID and scope. Establish what still works. Compare the affected revision, replica or route with a known-good peer. Write one hypothesis and the cheapest observation that could rule it out. [SRE troubleshooting](https://sre.google/sre-book/effective-troubleshooting/)

| Symptom | First discriminating observation |
| --- | --- |
| Liveness succeeds and readiness fails | Follow the readiness query to the configured database and migration revision. Check connection-pool exhaustion separately from a missing relation. |
| Only protected reports fail | Follow the request ID to the authorization operation. Check flag state, issuer/target and key availability through safe identifiers. Keep tokens and raw provider responses out of incident artifacts. |
| Catalog slows with healthy probes | Compare user-route latency and errors with traffic volume, cursor class, cache state and repository timings. A successful probe has a cheaper query. |
| One replica behaves differently after a config edit | Compare image digest, desired config version, pod start time, readiness and observed behavior across replicas. Kubernetes environment variables sourced from a ConfigMap require new pods to adopt the update. |

Inspect status, events, and current/previous container logs before restarting. Bound log queries by time and revision. A symptom that disappears after restart can still have an unknown cause. For a config fix, record source of truth, precedence, secret references and reload semantics; change one setting, exercise a fresh generated instance, then observe one candidate and the stable control. Verify the application actually consumed the new value. Restore the last known-good config if the agreed signal regresses. [Kubernetes pod debugging](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/) · [ConfigMap update behavior](https://kubernetes.io/docs/tutorials/configuration/updating-configuration-via-a-configmap/)

Hand off the timeline, confirmed facts, rejected hypotheses, remaining unknowns, commands that reproduce the issue and owner of the next check. Use the delivery skill for rollout authority, the reliability skill to replay an outage in isolation, or the performance skill to measure a bottleneck. Open just the relevant one.
