---
name: measure-performance
description: Establish workload-specific capacity limits for endpoints and repository functions and evaluate an optimization against a repeatable baseline.
---

Worked example — [Interpret a local capacity run](references/rate-envelope.md).

Choose the user journey and a pass condition before starting. Specify the request mix, dataset cardinality and skew, concurrency or scheduled arrival rate, allowed failure fraction, and latency percentile. Pin the build and host. A completion-paced client reduces its offered load as the server slows. Use a scheduled-arrival experiment for capacity claims and count dropped arrivals as failures.

Start with the reproducible [catalog endpoint and query benchmarks](../../../docs/performance.md). Run several increasing steps, confirm response correctness and bracket the highest passing and first failing rate. Record achieved throughput, drops, errors and per-operation p50/p95/p99 with sample counts. When every step passes, report a tested lower bound. When the load generator saturates, change the measurement setup before claiming an endpoint limit.

Separate database acquisition, execution, decoding and network transfer where the evidence points. Compare the actual bound query's row estimate, scanned rows, index and buffer activity at realistic cardinality. Use an isolated fixture for EXPLAIN ANALYZE and write-path tests. Repeat the same workload after changing one variable. Compare against the same objective and return the raw results, build identity and a reason to keep or revert the change. [PostgreSQL query plans](https://www.postgresql.org/docs/current/using-explain.html) · [Grafana load models](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/)
