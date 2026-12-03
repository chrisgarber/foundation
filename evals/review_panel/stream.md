# Authenticated job progress in React

An independent agent received a fresh Mantine/Auth0 app and the following task, with the generated project’s skills and docs available.

> Build a reusable browser adapter and React hook for a same-origin job progress feed. Load an authorized snapshot and watermark, resume after a network drop and recover from an expired cursor. Test partial chunks, missing and duplicate updates, late work after account changes and unmount, and denials with deterministic simulated fetch streams. Keep the backend and identity provider out of the exercise.

The example uses `GET /api/v1/jobs/{id}` for the snapshot and `GET /api/v1/jobs/{id}/events` for changes after `Last-Event-ID`. Versions are contiguous per job. A named `reset` event or a version gap discards the old state and obtains another authorized snapshot. These are proposed contracts for the exercise. The generated server has no jobs routes.

## Reproduce

Run these commands from the foundation checkout with Node 24 and npm on the path. The destination is a new sibling directory.

```sh
python scaffold.py ../stream-example --ui mantine --auth auth0 --ci github
git -C ../stream-example init --quiet
git -C ../stream-example apply --check ../foundation/evals/review_panel/react-stream.diff
git -C ../stream-example apply ../foundation/evals/review_panel/react-stream.diff
cd ../stream-example/web
npm ci
npm test -- src/test/jobProgress.test.tsx
npm run check
```

## Observed

On Node 24.8.0, the full frontend check passed formatting, lint, all 19 unit tests in four files, TypeScript and the Vite build. Nine tests exercised the patch. The replay test started at version 1, delivered version 2 one byte at a time, split a multibyte character and CRLF, and cut version 3 mid-frame. The reconnect sent cursor 2. Replaying 2, 3 and 3 produced final version 3. Separate cases verified fresh snapshots after reset and gaps, malformed data and media types, 503 recovery, terminal 204, renewed credentials after 401 and protected-state clearing on repeated 401 or on 403. React Strict Mode, account changes, changing jobs, sign-out and unmount ran against simulated fetches. Aborting a retry removed its timer.

The trial found that the starter's ordinary token getter can return a cached token on a 401 retry. The patch extends the selected session adapter with explicit refresh and stabilizes its callback. The generated realtime guide now explains the distinction. The tests inject credentials and mount the hook in jsdom. Actual Auth0 renewal, server authorization, proxy flushing, cross-replica replay, background-tab behavior and deployed connection limits remain unmeasured. [Example patch](react-stream.diff) · [Auth0 cache behavior](https://auth0.github.io/auth0-spa-js/interfaces/GetTokenSilentlyOptions.html)
