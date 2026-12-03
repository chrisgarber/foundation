# Run the microblog

In the generated app's `api` directory, use a fresh development database. The demo command runs once on an empty social schema.

```sh
cargo run --locked -- migrate
cargo run --locked -- demo-social
cargo run --locked
```

In `web` run `npm ci` and `npm run dev`. Open the local Vite URL. Follow a post into its thread and select its author's public profile. The generated identity adapter enables profile registration and authenticated commands after configuring the provider. The developer seed provides public posts, a reply, a follow and a like; it creates no sign-in accounts.

Run `cargo test --locked --all-features` in api and `npm run check` in web. The Rust test fixture signs tokens with ephemeral keys and the React tests control their own session. To verify the integrated public path while Vite and the seeded API are running, run `npx playwright install chromium` then `node tools/check-public.mjs http://127.0.0.1:5173` in web. The legacy scaffold sample remains at `/starter`. See the [domain model](domain.md) for capability ownership and product rules.
