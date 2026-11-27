---
name: design-grpc
description: Design typed service RPCs, streaming contracts and safe retries using Protocol Buffers.
---

Start with the caller deadline and expected message size. Model one operation per RPC. Use a versioned package, reserve removed field numbers and names, and check wire compatibility against the previous descriptor. Propagate caller cancellation and the remaining deadline to storage and downstream calls.

Return canonical status codes. Permit automatic retries only for idempotent operations within the original deadline and retry budget. Bound stream buffers and individual messages. Test an older client against the new server, including unknown enum values and a slow consumer. [gRPC deadlines](https://grpc.io/docs/guides/deadlines/)
