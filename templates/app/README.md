# Running your application

This project serves a public project catalog through a Rust API and a localized React interface. The scaffold choices are recorded in foundation.json. You can start the catalog without signing up for a service.

## First run

Install current stable Rust, Node 24 LTS and npm. From the project directory, use two terminals.

```sh
cd api
cargo run --locked -- migrate
cargo run --locked
```

```sh
cd web
npm ci
npm run dev
```

Open the local URL printed by Vite. The page reads a project from SQLite through the API, offers English and Spanish, and follows the system color scheme. Vite proxies /api to port 3001. In production, serve web/dist and reverse-proxy /api on the same HTTPS origin. Set BIND_ADDR when running the API behind a proxy or container network.

| Operation | Where | Command or path |
| --- | --- | --- |
| Test backend and optional cache code | api | `cargo test --locked --all-features` |
| Format, lint, test and build web assets | web | `npm run check` |
| Explore display views and run their browser interactions | web | `npm run storybook` or `npx playwright install chromium` followed by `npm run test:stories` |
| Read internal Prometheus metrics | API | /metrics |
| Generate OpenAPI without a database | api | `cargo run --quiet --locked -- openapi` |
| Read the live contract | API | /api/v1/openapi.json |
| Rehearse a catalog migration and snapshot restore on disposable SQLite | project root | `python tools/rehearse_migration.py <previous-api-binary> <candidate-api-binary>` |
| Page through projects | API | /api/v1/projects?after=1 (use the last returned ID) |
| Probe liveness / database readiness | API | /health/live and /health/ready |

## Before running multiple replicas

Use a shared PostgreSQL instance. For local development set POSTGRES_PASSWORD in the project root .env for Compose, then run `docker compose up -d postgres`. Set DATABASE_URL in api/.env to `postgres://foundation:YOUR_URL_ENCODED_PASSWORD@127.0.0.1:5432/foundation`. Run the same migrate command once per release. Starting the API never runs migrations. Logs use route templates, response status and elapsed milliseconds. Budget database connections across replicas and ship logs to your monitoring system.

- Connect the selected provider and exercise the protected feature using [authentication setup](docs/authentication.md).
- Select infrastructure and enable optional caching using [architecture choices](docs/choices.md).
- Design a stream using [live update patterns](docs/realtime.md).
- Plan marketing consent, rights handling and expiry with [privacy and retention](docs/privacy.md).
- Configure CI, merge queues, CD and monitored rollback using [delivery](docs/delivery.md).
- Measure capacity with [endpoint and query workloads](docs/performance.md) and check recovery with [disposable fault exercises](docs/reliability.md).
- Agents start at [AGENTS.md](AGENTS.md) and use the repository skills for changes.
