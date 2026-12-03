# Catalog capacity sample

A release build of the generated Rust API (sources matching `2d229a3`) ran on a 12-logical-CPU Windows 11 host with 50,000 SQLite rows, shared caching disabled and 32 local HTTP clients. Each rate ran for 12 seconds after warmup. The mix was 50% first page, 25% deep page and 25% OpenAPI. The latency threshold was 300 ms at p95 and the error allowance was 0.1% per operation.

| Offered requests/s | Completed requests/s | Dropped arrivals | First-page p95 | Deep-page p95 | OpenAPI p95 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 20 | 20.08 | 0 | 4.21 ms | 22.61 ms | 2.60 ms |
| 80 | 79.96 | 0 | 22.42 ms | 21.61 ms | 20.83 ms |
| 240 | 239.86 | 0 | 24.06 ms | 24.03 ms | 22.95 ms |
| 640 | 636.81 | 25 | 26.39 ms | 25.86 ms | 24.47 ms |

240 requests/s passed all checks. At 640 the driver dropped 25 of 7,680 arrivals. Every completed response was correct and within the p95 target for its class. The driver and server shared a machine, so these drops do not establish the API's saturation point. To isolate that limit, repeat with an independently provisioned load generator and capture CPU, pool wait and database timings on the server.

The separate in-memory repository microbenchmark took 200 warm samples per operation at concurrency one. First, deep and empty pages took 58, 71 and 22 µs respectively at p95. Counting all projects took 36 µs. SQLite used the integer primary key for all three page plans. These timings include ORM row decoding and exclude the HTTP path.

The [HTTP results](http.json) include the binary hash, request mix outcomes and percentiles. The [repository results](queries.jsonl) contain query plans and percentiles per function. Follow the [performance runbook](../../../templates/app/docs/performance.md) to repeat with the same arguments, or supply a disposable PostgreSQL database to measure that engine separately.
