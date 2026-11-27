---
name: design-realtime
description: Choose and implement resumable SSE feeds or bidirectional WebSocket sessions.
---

Identify the direction, event rate, payload budget and loss tolerance. Use the concrete reconnect and slow-consumer contracts in docs/realtime.md. Separate per-connection buffers from durable domain events. Establish the tenant and principal before subscribing, recheck authorization for channel changes, and bound memory per connection.

Test a dropped connection, a slow reader, an expired session and a rolling restart with two pods. Document whether recovery delivers a snapshot or replay and when a cursor expires. Measure active connections, lag and resyncs.
