# Live updates

The starter serves HTTP resources. These designs illustrate how to add a job monitor or collaborative editor when the product calls for live delivery. The browser and API share an origin in the starter's development proxy and recommended deployment.

Choose a worked example for [live table rows](../.agents/skills/design-realtime/references/ticket-table.md) or [a shared draft](../.agents/skills/design-realtime/references/shared-draft.md). Each has a runnable test. The [transport decision](../.agents/skills/design-realtime/references/transport.md) compares client libraries and their connection behavior.

## Server-sent events

For a proposed job monitor, authorize both the snapshot and `GET /api/v1/jobs/{id}/events` for the same resource and verified principal. A cursor identifies progress within that authorized feed. Return a UTF-8 `text/event-stream` response. End each event with a blank line, flush through the deployed proxy, and send heartbeat comments within its idle timeout. Verify that the first update arrives before the response ends. [HTML event streams](https://html.spec.whatwg.org/multipage/server-sent-events.html)

```text
id: 1042
event: progress
data: {"completed":18,"total":30}

```

For a snapshot-based view, obtain the snapshot and its watermark from the same consistent read, then request changes after that watermark. For a history feed, commit each durable event with the state change. Use an order that reflects **committed, visible events**. An auto-increment ID allocated by one transaction can become visible after a later ID has already been delivered. For example, serialize version assignment under the job row lock and insert the event in that transaction. Repeatedly read committed versions after the last delivered version. A wake-up signal can shorten an idle wait if the reader also rechecks the durable log, including across lost notifications. Keep the cursor exclusive and scoped to the resource. A separately queried snapshot and a subscription starting at “now” can lose an intervening write.

Send a reset event with a documented recovery action when retention expires. The client closes the old stream, loads an authorized snapshot and watermark, then reconnects from that point. State delivery is at least once during replay. Parameterize the cursor format, retention and queue limits for the workload. Disconnect a reader exceeding the queue limit so it can recover. Coalesce replaceable progress updates only if the contract allows intermediate states to be skipped.

## The browser subscription

Native `EventSource` accepts a URL and a credentials option, and manages reconnect and `Last-Event-ID` for the life of the object. It suits public or cookie-authenticated streams. It cannot set an Authorization header. For a protected feature in this bearer-token starter, use `useSession()` from `web/src/session.tsx`, obtain a token with `session.token()` per connection attempt, and use `fetch` with that header, `Accept: text/event-stream`, an abort signal and the last applied cursor when present. Keep credentials out of URLs. For an explicit cross-origin deployment, verify the CORS headers and preflight for the actual credential and cursor headers. [EventSource interface and reconnect rules](https://html.spec.whatwg.org/multipage/server-sent-events.html#the-eventsource-interface) · [Fetch Standard](https://fetch.spec.whatwg.org/)

**Read and apply.** Check the status and media type before reading. Use a streaming UTF-8 decoder and a conforming SSE parser. A network chunk can split a multibyte character, a CRLF or a JSON object, or contain several events. Accumulate `data:` lines through a blank line, honor named events and IDs, ignore comments and discard an unterminated last event on EOF. Validate each complete payload. Apply the event and advance its cursor together in one reducer/store transition. With per-job numeric versions, ignore previously applied versions and reset on an unexplained gap if the contract guarantees contiguous versions. For opaque IDs, rely on the feed's documented identity and reset protocol. Persist a cursor across reloads only alongside the matching scoped state. [Event stream parsing and dispatch](https://html.spec.whatwg.org/multipage/server-sent-events.html#parsing-an-event-stream)

**Reconnect.** On network loss or a retryable service error, show the last authorized view as stale and retry with capped backoff and jitter. Honor a bounded server retry hint. On 401, attempt a fresh credential through the selected provider and stop for sign-in if it still fails. On 403, clear protected state and stop. On an intentional terminal response (for example 204), stop. Close on the server at credential expiry and reauthorize every new connection. For faster revocation, add periodic or event-driven authorization checks. Never run a second retry loop around native EventSource's automatic retries.

The starter's `session.token()` takes no refresh option. A second call can return the cached token that the API just rejected. For a feed with a 401 retry, extend the session contract to request renewal explicitly and implement it inside the selected adapter in `web/src/auth.tsx`. For Auth0, use `getAccessTokenSilently({ cacheMode: "off" })` on that retry. Keep normal cache behavior for initial requests and routine reconnects. Verify the retry uses the renewed credential and a second 401 clears the protected view. [Auth0 token cache options](https://auth0.github.io/auth0-spa-js/interfaces/GetTokenSilentlyOptions.html)

**Bind to React.** Put the parser and reconnect loop outside the view. A feature hook owns one subscription per feed identity. Include the resource, verified session/account boundary and tenant in that identity. The starter exposes `session.subject` and `session.token()`, and `web/src/App.tsx` gives each subject its own QueryClient. Mount a protected feed only for a signed-in subject. Include the resource and, for tenant data, its verified tenant in the query key. A bearer token itself is unsuitable as a UI key.

A component keyed by that feed identity starts with a fresh reducer and an unset cursor. For invalidations, invalidate the exact authorized TanStack Query key and let its query refresh. For deltas, update that key's snapshot and watermark together. Its effect creates one AbortController, starts the loop, and aborts it in cleanup. Pass that signal through pending reads and backoff waits. Check it after asynchronous token or snapshot retrieval and before delivering a result. Supply a stable token accessor bound to the current identity so ordinary renders do not restart the stream. Display connecting, live, reconnecting and denied/ended states through the selected UI adapter and both locale catalogs. Strict Mode's extra setup/cleanup cycle should leave one live subscription. If the page is suspended or restored from browser history, resume through the same cursor or snapshot path. [React effect setup and cleanup](https://react.dev/reference/react/useEffect) · [Browser page lifecycle](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)

**Exercise the full path.** In a browser behind the actual proxy, start at 1041, apply 1042, cut the connection midway through 1043 and reconnect to a different API process. Confirm that the client requests 1042 and ends with 1043 applied once. Repeat after cursor retention expires. Change jobs, sign out and switch accounts while a token promise or retry timer is pending. Verify the old view clears, late updates are ignored and connection counts return to baseline on unmount. Feed the parser fragmented Unicode, multiline data, comments and multiple events in one chunk. Throttle the reader and check memory and recovery.

## Bidirectional sessions

For collaborative editing, negotiate a versioned WebSocket subprotocol and validate the browser Origin against configured origins. Authenticate the browser via an existing secure session or a short-lived, single-use ticket obtained over authenticated HTTPS and presented as the first protocol message over TLS. Give unauthenticated connections a short deadline and no subscriptions. Authorize each document subscription and command, including after a membership change. Origin validation supplements identity and permissions. [WebSocket protocol](https://www.rfc-editor.org/rfc/rfc6455.html)

```json
{"v":1,"type":"edit","documentId":"d7","commandId":"c9","baseVersion":1042,"delta":"..."}
```

Acknowledge durable edits after commit, deduplicate retries by scoped command ID and detect stale base versions. A reconnecting client resubscribes from the last applied version or replaces its state from a snapshot. Define frame size, message rate and send-queue limits, heartbeat timeout and deploy drain. Coalesce ephemeral cursor positions separately from persisted edits. Test a lost acknowledgement by replaying the same command on another replica. Verify one durable edit, equivalent acknowledgement, a conflict for an incompatible base version, and a recoverable disconnect for a slow reader.
