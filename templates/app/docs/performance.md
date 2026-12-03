# Measuring catalog capacity

Build the actual generated binary and run the endpoint load driver from the app root. Use the .exe suffix on Windows.

```sh
cargo build --release --locked --manifest-path api/Cargo.toml
python tools/load_catalog.py api/target/release/foundation-api --rows 50000 --clients 32 --rates 20,80,160,320 --seconds 30
```

The driver creates a disposable SQLite database, migrates it, starts its own loopback API and verifies the returned IDs or OpenAPI shape. Its mix is 50% first-page reads, 25% deep keyset reads, and 25% contract reads. Requests arrive independently of response completion. It reports dropped arrivals when the generator falls behind or has no free client. Latency includes local scheduling delay, HTTP connection setup, transfer and response checking. Credentials, production URLs and writes to running services are outside this interface.

The exit code is nonzero on a failed step. The highest passing rate and first failing rate bracket **this workload on this host**. If every step passes, you have a lower bound. If clients drop requests, rerun with more client capacity or a separate load generator before attributing the limit to the API. Change one parameter at a time and repeat trials. Treat per-route percentiles based on a handful of requests as a smoke check. Record the commit, binary hash, build profile, dataset, pool size, client settings, CPU, cache state and response-size distribution with any claim.

## Repository functions and query plans

From api, run the opt-in benchmark in release mode. Set BENCH_ROWS and BENCH_SAMPLES to select cardinality and repetitions. Unset BENCH_POSTGRES_URL uses SQLite in memory. Supply a disposable PostgreSQL database URL in the environment to exercise the production query engine. Its role must be allowed to create a temporary table. The benchmark opens a transaction, builds a temporary projects table, collects statistics and rolls back. Never point it at production.

```sh
cargo test --release --locked benchmark_catalog_queries -- --ignored --nocapture
```

It measures the actual ORM page and count functions, including deserialization, across first, deep, empty and aggregate reads. Each case has five warmups and 200 default timed samples at concurrency one. For page queries it also explains the **same bound ORM statement**. SQLite reports its query plan and PostgreSQL reports analyzed rows and buffers. Compare plans across dataset sizes and cursor positions. A slower count can reflect work proportional to table size even when indexed keyset reads stay flat. Profile pool wait separately before changing indexes. [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html) · [Open and closed workload models](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/)
