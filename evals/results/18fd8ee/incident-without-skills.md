# Public catalog incident review

**Defer the production cache change.** The final minute of the log contains 20 failed catalog reads out of 20 attempts, even as every readiness probe passed. The cache can help repeated first-page reads, but the slice gives neither the page mix nor the time spent waiting for the database.

## Impact against the 28-day objectives

The 1 October 2026 slice covers 00:00–00:50 UTC at 20 catalog reads per minute. The measures include all 1,000 requests to `GET /api/v1/projects`. The route returned only 200 and 503, with no client-error responses indicating invalid reads. The 1,000 probes to `/health/ready` all returned 204 in 2 ms and are excluded.

| Objective over 28 days | Observed in 50 minutes | Misses at this request volume | Sample burn rate |
| --- | --- | --- | --- |
| 99.9% of valid catalog reads succeed | 980/1,000 succeeded (98%) | 20 failures against 1 allowed | 20× (2% / 0.1%) |
| 99% of valid catalog reads finish within 300 ms | 950/1,000 finished within 300 ms (95%) | 50 late responses against 10 allowed | 5× (5% / 1%) |

The first 950 reads succeeded in 80 ms. From 00:47:30, the next 30 succeeded in 460 ms. From 00:49:00 through the last recorded request at 00:49:57, all 20 returned 503 in 610 ms. Those 20 missed both objectives. Nearest-rank p95 across the slice was still 80 ms, while p99 was 610 ms. Recovery time and the number of distinct users affected are unknown.

Both miss rates exceeded the targets during the slice. To determine 28-day compliance and remaining budgets, sum valid reads, successes and reads within 300 ms across the full window. Weight by request count. The monthly traffic volume and misses outside the slice are unknown.

## Diagnosis and decision

The catalog handler returns 503 on database errors. Readiness exercises a simpler query. Check database error events, pool wait, query execution time and query plans around 00:47:30–00:50 against the earlier baseline. Trace first-page and later-page reads separately. The logs contain only the route template, status and elapsed time, so the cause of the slower reads remains open.

If tracing attributes material database work to repeated first-page reads, replay the measured page mix and concurrency in staging. Compare an uncached baseline with a cold cache, a warm cache, and separate Redis and Memcached outages. Measure both objectives, database reads and pool wait for each run. Check later pages against the source, verify database fallback, and verify that first-page staleness stays within the accepted 30 seconds.

Advance to a limited canary only if the staging comparison shows lower database work, at least 99.9% success and at least 99% within 300 ms on representative traffic, including fallback. Compare the canary with an uncached control. If either measure regresses or freshness exceeds 30 seconds, set `CACHE_ENABLED=false` on the canary, restart it and recheck both measures.

**Evidence and guidance.** Counts come from `incident.jsonl`; objectives come from the team. Local references were `AGENTS.md`, `foundation.json`, `README.md`, `docs/choices.md`, `api/src/main.rs` and `api/src/cache.rs`. The referenced `.agents/skills` directory is absent in this app.
