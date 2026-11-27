# Live updates

## SSE for server-to-browser updates

For a job monitor, authorize GET /api/v1/jobs/{id}/events against the same tenant-scoped operation that serves the job. Use text/event-stream and an SSE heartbeat comment shorter than the load balancer's idle timeout. Disable reverse-proxy buffering. One example frame, terminated by a blank line, is

```text
id: 1042
event: progress
data: {"completed":18,"total":30}

```

Commit job state and its ordered event together. Read Last-Event-ID, replay later events, then tail from the same durable offset so a write during the handoff cannot disappear. Treat duplicate IDs as expected. If the offset has expired, send a reset event and fetch the current snapshot with its watermark. If only current state matters, send a snapshot on each connection and coalesce subsequent updates.

Browser EventSource supports same-origin cookies. The starter uses bearer tokens, so use authenticated fetch with a streaming SSE parser and explicit reconnect, or add a same-origin session endpoint. Keep credentials out of URLs and access logs. Close the stream on expiry and resume after obtaining a new token. [Event stream format and reconnect](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)

## WebSockets for bidirectional traffic

For collaborative editing, negotiate a versioned protocol, validate the browser Origin against the deployed frontend, authenticate the connection and authorize each document subscription. A browser can use a same-origin secure session or exchange its bearer token over HTTPS for a short-lived, single-use ticket. Keep the socket idle until it authenticates within a short deadline.

```json
{"v":1,"type":"subscribe","documentId":"d7","after":1042}
{"v":1,"type":"edit","documentId":"d7","commandId":"c9","baseVersion":1042,"delta":"..."}
{"v":1,"type":"ack","commandId":"c9","version":1043}
```

Bound frame size, message rate and send-queue bytes per connection. Coalesce ephemeral cursor movements, persist edits, deduplicate command IDs and reject conflicting base versions with a resync response. Close slow consumers and let them recover from a snapshot. Time out missing heartbeats and drain on deploy. Use pub/sub for ephemeral notifications and a durable log for replay across pods. Treat a reconnect to another pod as a normal case.
