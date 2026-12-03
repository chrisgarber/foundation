# Interpret a local capacity run

A release-build trial on 50,000 SQLite rows offered 240 and then 640 requests/s for 12 seconds with 32 loopback clients. At 240, 2,880 requests completed. At 640, 7,655 completed correctly and 25 arrivals were dropped. First-page p95 was 26.39 ms at the higher rate.

```text
offered = 640 × 12 = 7,680
unserved fraction = 25 / 7,680 = 0.326%
```

With a 0.1% failure allowance the higher step failed even though completed responses were fast. The [driver](../../../../tools/load_catalog.py) also evaluates each operation separately. The next discriminating experiment is to increase isolated client capacity while holding request mix, row count and server resources fixed. Capture driver scheduling delay, application CPU and DB pool wait. A rate where the generator drops arrivals cannot locate the server bottleneck.

For query work, start from the [repository benchmark](../../../../api/src/catalog/repository/benchmark.rs), compare the same bound statement at first and deep cursors, and preserve its plan. Re-run the endpoint experiment if an index changes. A microsecond improvement in decoded rows may disappear inside HTTP and pool time. [Open workload arrival rates](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/arrival-rate-vu-allocation/) · [Index ordering](https://www.postgresql.org/docs/current/indexes-ordering.html)
