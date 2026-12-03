# Public catalog incident review

**Defer the production cache rollout.** During the 50-minute slice, 5% of catalog reads took over 300 ms and 2% failed. Every read in the final minute returned 503. The proposed shared cache covers only the public first page. The logs do not identify which pages slowed or how much time the database took.

## Impact against the team's 28-day objectives

The denominator is the 1,000 logged reads on `/api/v1/projects` from 00:00 through 00:49:57 UTC on October 1, 2026. Treat both observed statuses, 200 and 503, as valid attempts. The 1,000 readiness probes are outside the catalog journey.

| Confirmed objective | Good reads in slice | Bad reads | Bad reads allowed at this volume | Slice burn rate |
| --- | ---: | ---: | ---: | ---: |
| 99.9% of valid reads succeed | 980/1,000 (98%) | 20 | 1 | 20× |
| 99% of valid reads finish within 300 ms | 950/1,000 (95%) | 50 | 10 | 5× |

The first 950 reads succeeded in 80 ms. At 00:47:30, the next 30 began taking 460 ms and still succeeded. From 00:49:00, the final 20 took 610 ms and failed. All failures therefore count among the 50 affected reads. Across all eligible reads, nearest-rank p50 and p95 were 80 ms and p99 was 610 ms.

In the final five minutes, 20 of 100 reads failed and 50 of 100 exceeded 300 ms, giving 200× availability burn and 50× latency burn. Both windows show deterioration. The slice ends during the failure and cannot establish recovery, the number of distinct users, or compliance over the full 28 days. Calculate both objectives from the full period and check recent short- and long-window burn by release and region.

## Diagnosis and verification

The catalog handler maps database read errors to 503. All readiness probes returned 204 in 2 ms, but they exercise a separate single-row query. Correlate failing requests with database errors and trace slow reads by first versus later page, release and region. Measure pool acquisition separately from query execution and inspect the plan for the ordered, 50-row cursor query. The slice alone cannot distinguish a query slowdown from pool contention.

If traces implicate repeated first-page reads, replay representative traffic in staging with the same dataset, request mix and concurrency. Change only the cache setting. Compare the disabled baseline with cold, warm and cache-dependency outage runs. Record both SLO counts, p99, cache hits, database read volume and pool wait. Verify updated first-page data appears within the accepted 30-second stale-data bound and later pages continue to read from the database. Reconsider rollout when the trial demonstrates a latency or load reduction, meets both objectives at representative traffic, and preserves availability during fallback.

The assessment follows the app's `AGENTS.md`, `operate-slos` skill, README and `docs/choices.md`. Counts come from `incident.jsonl`. Handler, query and cache behavior come from `api/src/main.rs`, `api/src/data.rs` and `api/src/cache.rs`.
