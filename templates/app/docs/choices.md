# Architecture choices

Record the user journey, current load, failure budget and a representative query before adding infrastructure. Each row below names a signal that justifies a change.

## Component libraries

| Choice | Delivery and customization | What to measure |
| --- | --- | --- |
| Mantine (default) | Layout props, a broad form/control set and packaged styles make a small dashboard quick to compose. Its Styles API and CSS variables suit a bespoke product theme. | Measure first-load JS **and CSS**, then render a representative dense form and time an interaction. |
| Material UI | Material conventions and familiar interactions shorten design work for enterprise screens. Theme component overrides, slots and the sx prop support deeper changes. A divergent visual identity takes design effort. | Include Emotion and any MUI X components in the build. Check the license of the exact grid features needed. |

There is no universal speed ranking. Build the same route in each variant, serve compressed production assets, use the same network and device profile, and compare transfer size, LCP, interaction latency and implementation time. Both generated kits map light and dark semantic roles to core colors and compose pages with library props. [Mantine styling](https://mantine.dev/styles/styles-overview/) · [MUI theming](https://mui.com/material-ui/customization/theming/) · [eBay semantic tokens](https://playbook.ebay.com/design-system/tokens/color-tokens?tab=semantic)

In a production build of the same catalog with the Auth0 adapter, Vite reported 173.37 kB gzip JS and 29.93 kB gzip CSS for Mantine, and 199.99 kB gzip JS for MUI with Emotion. These are asset sizes for the shipped lockfiles. They do not measure runtime interaction speed.

## Storage

| Workload and decision signal | Starting design | Boundary to protect |
| --- | --- | --- |
| Single-process development or an embedded workload | SQLite with migrations and an indexed ID cursor | Put the file on persistent local storage. Choose PostgreSQL before adding application replicas that must share writes. |
| Transactions, joins, constraints and concurrent writers | PostgreSQL through the existing SeaORM repository | Budget connections across all replicas, inspect EXPLAIN plans using production-like data, and index the filter and ordering together. |
| A whole aggregate is usually retrieved by key and its fields evolve independently | Evaluate a document store or a PostgreSQL JSONB column using the same reads and writes | Bound document growth. Embed values with a common lifecycle and reference unbounded/shared children. [Document modeling](https://www.mongodb.com/docs/manual/data-modeling/concepts/embedding-vs-references/) |
| SQL reporting across historical business datasets | Land changes in Snowflake using incremental ingestion and versioned tables | Isolate compute by workload, cap spend and track batch freshness. Keep warehouse queries off synchronous user paths. [Snowflake warehouses](https://docs.snowflake.com/en/user-guide/warehouses-overview) |
| Large raw files, transformation pipelines and data science over object storage | Land raw data in Databricks, validate and deduplicate into refined tables, publish curated aggregates | Record checkpoints, schema contracts, lineage and replay keys. Budget compute and compact small files. [Databricks lakehouse layers](https://docs.databricks.com/aws/en/lakehouse/medallion) |
| High-volume timestamped events and time-window aggregates | Batch immutable events into ClickHouse, sort by common filter keys and event time, preaggregate hot windows | Test late events, deduplication, TTLs, cardinality and partition counts on a realistic span. [ClickHouse time series](https://clickhouse.com/docs/use-cases/time-series/overview) |

Keep a single system of record per business fact. Use a transactional outbox or CDC checkpoint to deliver changes to analytics. Deduplicate on stable event IDs, monitor lag and reconcile row counts before switching reporting traffic.

## API and live transport

| Consumer need | Choice | Cost to account for |
| --- | --- | --- |
| Browser or external resource API, predictable operations | Versioned REST with generated OpenAPI | Extra round trips across fine-grained resources. Consider a task-specific read projection first. |
| Multiple clients select overlapping graph-shaped data | GraphQL schema over the same domain operations | N+1 queries, depth/cost controls and field-level access checks. |
| Typed service contracts or high-throughput internal streams | gRPC with protobuf packages and deadlines | Proxy support, compatibility checks and browser translation. |
| Server publishes progress or invalidations | SSE with reconnect cursor | Proxy buffering, connection limits and replay. |
| Both ends continuously exchange messages | WebSocket | Backpressure, resubscription and session lifecycle. |

The generated HTTP service implements REST. The GraphQL, gRPC and realtime skills guide adding those protocols when the workload calls for them. [REST resource naming](https://restfulapi.net/resource-naming/) · [Realtime patterns](realtime.md)

## Caching and coordination

The sample only caches the public first page. It accepts stale data for 30 seconds. Other cursors and the protected report read from the source. Enable caching after tracing attributes a material part of the catalog latency or load to repeated identical reads.

1. Set a unique CACHE_NAMESPACE per app, environment and dataset. Start the local services with `docker compose --profile cache up -d redis memcached` (set POSTGRES_PASSWORD for Compose interpolation).
2. In api/.env set CACHE_ENABLED=true and the three cache settings from .env.example. Start with `cargo run --locked --features shared-cache`.
3. Memcached holds the serialized public response. A short Redis SET NX EX lease coordinates refresh writers across pods. A competing reader waits briefly for the fill, then falls back to the database. Cache timeouts also fall back. The lease provides load shedding only and must never guard a business invariant.
4. Compare cold, warm and dependency-outage latency and database load. Keep the feature only if the observed benefit meets the objective. For a new write path needing immediate freshness, version cache keys from committed state or use transactionally recorded invalidation with explicit race handling. For sensitive or tenant-scoped results, design isolation and revocation before sharing responses.

## Patterns to grow into

| Trigger | Next pattern | Evidence before shipping |
| --- | --- | --- |
| Clients retry creates or billing calls | Idempotency record scoped to caller and operation, with request digest and stored result | Concurrent duplicates produce one effect, including after process restart. |
| Jobs outlive the HTTP deadline | Transactional outbox, idempotent worker, bounded retries and dead-letter handling | Crash between effect and acknowledgement and replay the same event. |
| Two releases serve traffic during deploy | Expand schema, deploy dual-compatible code, backfill with checkpoints, then contract | Run old and new binaries against the expanded schema and rehearse rollback. |
| One customer dominates traffic | Per-tenant quotas, queue fairness, scoped indexes and connection budgets | Load-test a noisy tenant alongside an ordinary tenant and check both SLOs. |
| Recovery time or loss matters | Choose RPO and RTO, automate backups and run a restore drill | Restore to an isolated environment, check invariants and record elapsed recovery time. |
| Third-party plugin or dependency enters production | Inventory licenses and provenance, pin a reviewed version, rehearse replacement | Verify the lockfile diff, build from clean checkout and identify the owner. |
