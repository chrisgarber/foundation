# Foundation

Generate a Rust and React web application with a versioned API, a working database-backed catalog and repository-local skills for coding agents. Start on a laptop with SQLite. Move the same repository queries to PostgreSQL when the app needs shared storage.

## Create a project

Clone this repository and run the CLI with Python 3.12 or newer. The destination's parent directory must already exist.

```sh
python scaffold.py ../my-app
```

The default is Axum, SeaORM, React, TypeScript, Mantine and an Auth0 adapter. The public catalog runs without credentials. From the generated directory, run `cargo run --locked -- migrate` and `cargo run --locked` in api. In a second terminal run `npm ci` and `npm run dev` in web. Open Vite's local URL. [Generated application runbook](templates/app/README.md)

```sh
python scaffold.py ../customer-portal --ui mui --auth workos --plugin examples/catalog-smoke --dry-run
python scaffold.py ../customer-portal --ui mui --auth workos --plugin examples/catalog-smoke
```

| Option | Values and behavior |
| --- | --- |
| --ui | mantine (default), mui, or the name of a supplied UI plugin |
| --auth | auth0 (default), supabase, workos |
| --ci | github (default) or gitlab. Each includes verification and a configurable deployment pipeline. |
| --plugin | Path to a local extension. Repeat for multiple extensions. |
| --dry-run | Assemble and validate the requested output in temporary staging, then print the selections as JSON. |

The CLI refuses an existing destination. It installs no packages and runs no plugin hooks. Generated apps contain their source, lockfiles, CI workflow and foundation.json selection record. They run independently of the scaffold.

## What ships

| Area | Implementation in each app | Guidance for extensions |
| --- | --- | --- |
| Identity and release control | Provider SDK, signed access-token verification, server-side roles/permissions and a disabled-by-default report flag | [Provider setup and claim mapping](templates/app/docs/authentication.md) |
| UI | Choice of two component libraries, light/dark semantic tokens, English/Spanish catalogs and locale switching | [Library tradeoffs and performance comparison method](templates/app/docs/choices.md) |
| API and data | REST v1, generated OpenAPI, migrations, bounded cursor queries, SQLite and PostgreSQL | [REST, GraphQL, gRPC, document and analytical storage decisions](templates/app/docs/choices.md) |
| Operations | Liveness/readiness, structured request timing, opt-in Redis coordination and Memcached response caching | [Cache adoption and scale triggers](templates/app/docs/choices.md) |
| Delivery | Selectable CI provider, merge queue or merge train, immutable images and monitored Argo canary rollback | [Delivery setup](templates/app/docs/delivery.md) |
| Reliability and capacity | Disposable fault drills, endpoint load steps and timed repository queries with plans | [Reliability drills](templates/app/docs/reliability.md) · [Performance measurements](templates/app/docs/performance.md) |
| Agent workflows | Discoverable skills for protocols, domain modeling, feature flags, small refactors, SLOs, realtime and tool selection | [Agent skills](templates/app/.agents/skills) |
| Product policies | Marketing integrations start disabled by absence | [Marketing, privacy and data retention](templates/app/docs/privacy.md) |

GraphQL, gRPC, SSE, WebSockets, ClickHouse, Snowflake and Databricks have selection and implementation guidance. The running sample demonstrates REST over a relational database. The pattern backlog includes retry-safe writes, background jobs, tenant fairness, online migrations and recovery drills. [Live update contracts](templates/app/docs/realtime.md) · [Architecture choices](templates/app/docs/choices.md)

## Work with agents

To work in an established application at scale, run `python evals/large/prepare.py ../grafana-trial` and open `../grafana-trial/a`. The [large-codebase lab](evals/large) provides the complete pinned Grafana checkout, Foundation guidance and a reproducible paired experiment.

A fresh app starts with [a domain map](templates/app/docs/domain.md) and a short conversation about who acts, what changes and which rules the product owner confirms. The [fresh-repo interview](evals/discovery) tests that interaction. The [microblog lab](evals/microblog) exercises feature work across a larger generated system. For runnable realtime examples, follow [a row update into React](templates/app/.agents/skills/design-realtime/references/ticket-table.md) or [merge two disconnected edits to a shared draft](templates/app/.agents/skills/design-realtime/references/shared-draft.md).

Start with the user story and the generated AGENTS.md. Each skill has a short entry point and opens deeper material only when the change needs it. A React feature can start with develop-react, use design-frontend for its display contract, and bring in localize-ui or test-storybook for the relevant tests. The generated frontend provides domain queries, routed views, React Hook Form, TanStack Table, and Storybook fixtures. The server returns stable problem codes and logs request-correlated diagnostics.

Before review or launch, use review-change for a panel focused on the changed risks. Its coordinator assigns security, domain/code, test, and PR-claim reviewers independent evidence to check, then resolves duplicate or conflicting findings. See the [skill directory](templates/app/.agents/skills) and [example-app evaluations](evals).

As new features overlap, [keep-code-simple](templates/app/.agents/skills/keep-code-simple/SKILL.md) helps choose one owner for a business rule and a consistency guarantee proportionate to its consequences. Use [manage-rbac](templates/app/.agents/skills/manage-rbac/SKILL.md) for action permissions and role templates, and [manage-migrations](templates/app/.agents/skills/manage-migrations/SKILL.md) for upgrades, compatibility windows and one-way doors. [Audit the resulting app](templates/app/.agents/skills/audit-standards/SKILL.md) using the same rubric as the [Luna calibration exercise](evals/standards).

| When working on… | Start with the matching skill |
| --- | --- |
| A screen, input flow, or reusable view | [Design a frontend](templates/app/.agents/skills/design-frontend/SKILL.md), [Develop in React](templates/app/.agents/skills/develop-react/SKILL.md), [Test in Storybook](templates/app/.agents/skills/test-storybook/SKILL.md) |
| User-facing language and failures | [Localize the UI](templates/app/.agents/skills/localize-ui/SKILL.md), [Handle API errors](templates/app/.agents/skills/handle-api-errors/SKILL.md) |
| A domain or dependency decision | [Model the domain in code](templates/app/.agents/skills/model-domain/SKILL.md), [Evaluate tools](templates/app/.agents/skills/evaluate-tools/SKILL.md) |
| An API or live-update contract | [REST](templates/app/.agents/skills/design-rest/SKILL.md), [GraphQL](templates/app/.agents/skills/design-graphql/SKILL.md), [gRPC](templates/app/.agents/skills/design-grpc/SKILL.md), [SSE and WebSockets](templates/app/.agents/skills/design-realtime/SKILL.md) |
| A change heading to production | [Split a refactor](templates/app/.agents/skills/split-refactor/SKILL.md), [Ship behind a flag](templates/app/.agents/skills/ship-feature-flag/SKILL.md), [Coordinate a review](templates/app/.agents/skills/review-change/SKILL.md), [Operate delivery](templates/app/.agents/skills/operate-delivery/SKILL.md) |
| Reliability or capacity | [Set and use SLOs](templates/app/.agents/skills/operate-slos/SKILL.md), [Debug a service](templates/app/.agents/skills/debug-service/SKILL.md), [Exercise failure and recovery](templates/app/.agents/skills/exercise-reliability/SKILL.md), [Measure performance](templates/app/.agents/skills/measure-performance/SKILL.md) |

## Author a plugin

Create a local directory with plugin.json and a files tree mirroring the desired application paths. Example manifest

```json
{"schemaVersion": 1, "name": "catalog-smoke"}
```

The included extension contributes tools/check_catalog.py. After starting its generated API, run `python tools/check_catalog.py` from the project root. Extensions can also contribute a domain module, service, migration source or repository skill. Include setup steps for integrations requiring application wiring. Each plugin owns its added files. Duplicate names, file conflicts and unsupported entries stop generation before publication. Review third-party files, including workflows, before using a plugin. [Example plugin](examples/catalog-smoke)

To register a new selectable kit, add `"kind": "ui"` to its manifest and pass `--plugin path/to/kit --ui kit-name`. Start from templates/ui/mui or templates/ui/mantine. Supply your adapter under files/web/src/ui.tsx and declare its npm packages in dependencies.json. For each supported auth provider, start from a generated app with that provider, replace its UI dependencies, run `npm install --package-lock-only --ignore-scripts`, and save the resulting lock as locks/auth0.json, locks/supabase.json or locks/workos.json in the plugin. The generator checks that the selected lock matches the combined manifest. Build each supported combination before distributing the kit.

## Verify changes

Run `python -m unittest discover -s tests` from this checkout. GitHub Actions generates and builds all six UI/auth combinations, checks the signed-token policy for each provider and exercises PostgreSQL, Redis and Memcached together. To propose a new default, record the workload, comparative evidence, operational cost and condition for revisiting it. [Evaluation workflow](templates/app/.agents/skills/evaluate-tools/SKILL.md)

## License

The scaffold and its generated starter code use the [MIT License](LICENSE). Each generated app includes the copyright and permission notice. Third-party dependencies and external plugins carry their own licenses.
