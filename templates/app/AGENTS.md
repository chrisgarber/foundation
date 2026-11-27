Read foundation.json for the selected UI, authentication provider and plugins. Start from the runnable commands in README.md.

- Public HTTP routes and generated schemas live in api/src/main.rs. Keep database projections and bounded queries in api/src/data.rs. Add a new versioned migration when an existing database needs to change. Run migrations once per release before scaling the API.
- Keep provider-specific browser code in web/src/auth.tsx. Treat every VITE_ setting as public. Enforce permissions and feature decisions on the server.
- Put visible strings in both catalogs under web/src/locales. Use the selected UI library through web/src/ui.tsx. Change color roles in web/src/theme/tokens.ts.
- Repository skills live under .agents/skills. Select the skill whose description matches the change. Consult docs/choices.md before introducing a second storage engine, service protocol or caching dependency.
- Verify backend changes with `cargo test --locked --all-features` in api and browser changes with `npm ci && npm run build` in web. Include the contract diff when changing public routes.
