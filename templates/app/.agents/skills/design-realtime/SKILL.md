---
name: design-realtime
description: Choose and implement a live browser feed, including React SSE subscriptions, authenticated reconnect and replay, or bidirectional WebSocket sessions.
---

# Design a live update path

Start with one interaction and its delivery contract. For occasional status checks with loose freshness, bounded polling is sufficient. Use server-sent events (SSE) when the server pushes progress, invalidations or snapshots and commands can use ordinary HTTP. Use a WebSocket when both parties continuously exchange messages. Specify the expected connections, event rate, latency, retention, ordering scope and acceptable loss.

Choose how a fresh client loads state and how a reconnecting client catches up. For a progress display, a new snapshot can supersede intermediate updates. For an activity history, replay every retained event after an acknowledged cursor. Keep authorization scope, durable order and bounded connection queues explicit. Write down the behavior when a credential or cursor expires and when another replica resumes the connection.

Read only the section matching the implementation:

- For a transport or dependency choice, compare [polling, native SSE, fetch clients and WebSocket providers](references/transport.md).
- For changing rows in a sorted or filtered table, follow [the ticket feed from SSE into the React query cache](references/ticket-table.md).
- For concurrent editing, open [the shared draft, admission rules and reconnect test](references/shared-draft.md).
- For a server feed, use [snapshot, replay and SSE framing](../../../docs/realtime.md#server-sent-events).
- For a browser feature, use [bearer authentication, parsing and React lifecycle](../../../docs/realtime.md#the-browser-subscription).
- For two-way messages, use [WebSocket commands and flow control](../../../docs/realtime.md#bidirectional-sessions).

Exercise the actual browser and server together. Drop a connection mid-event, commit a change during catch-up, reconnect to another replica, switch identity or resource, and throttle a reader. Demonstrate which events the UI applied, which protected data it cleared and when the server released resources. Record active connections, delivery lag, resyncs and bounded queue high-water marks.
