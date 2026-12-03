# Dependency failure exercises

Build the generated API with `cargo build --locked --all-features` from `api`. From the app root, select an exercise. On Windows append `.exe` to the binary path.

```sh
python tools/reliability.py api/target/debug/foundation-api --sqlite
python tools/reliability.py api/target/debug/foundation-api
```

**SQLite** migrates a temporary file, verifies the seeded catalog and briefly renames the catalog table. A healthy process should remain live, fail readiness and return a structured 503 for an uncached read. Restoring the table must restore readiness, the seeded first page and the empty second page without restarting the API. This exercises missing storage schema. TCP and cache dependency loss are covered by the Docker run.

**Docker** requires a local Linux container engine on the standard Unix socket or Docker Desktop pipe and the three images from `compose.yaml`. The fixture obtains its own containers, loopback ports, database, cache namespace and API process. It supplies their addresses directly, creates no production credentials, and accepts no service URL or Docker context. It preserves container IDs across stop/start. Anonymous volumes and containers are removed on exit. Each CLI operation and probe has a timeout. First-time image pulls allow up to three minutes per image. [Docker container lifecycle](https://docs.docker.com/engine/containers/run/)

| Single fault | Steady state and observation during the fault | Evidence after restoration |
| --- | --- | --- |
| Redis stopped | Warm the first page and inspect its Memcached value. Evict just that fixture key before stopping Redis. Both pages still match the database. The cold entry remains absent because no refresh lease was acquired. | A first-page request fills the key with the seeded public projection again. |
| Memcached stopped | Confirm a warm fill, then stop the value store. Read the first and next pages and both health endpoints. Check response contents and bounded request completion. | Inspect the newly filled entry after Memcached restarts. |
| PostgreSQL stopped | Liveness stays 204, readiness becomes 503, and an uncached cursor read returns `application/problem+json` with code `unavailable`. The cursor avoids a warm first page masking storage failure. | The same API process becomes ready again. Both pages match their baseline and a cache read succeeds. |

The harness writes JSON lines for the fixture label, each phase and each HTTP probe, including status, elapsed milliseconds and request ID. A failed assertion or timeout exits nonzero. The `complete` record appears after cleanup. Save stdout alongside the revision when comparing runs. For interruption that kills Python before it can clean up, list only containers owned by the printed run label with `docker ps -a --filter label=foundation.reliability=RUN_ID` on the same local engine. Inspect the exact IDs before removing those disposable containers and their anonymous volumes. [Memcached text protocol](https://docs.memcached.org/protocols/basic/)

Start locally and run in isolated CI before proposing a separate environment exercise. If a real incident involves latency, overload or a partition, define a new hypothesis and data-integrity check for that fault. A dependency stop on a single low-traffic API instance measures a narrower condition. [Principles of chaos engineering](https://principlesofchaos.org/)
