---
name: design-grpc
description: Design or evolve typed service RPCs, protobuf messages, streaming lifecycles, deadlines and retry semantics for service clients.
---

Worked example — [Recover an RPC whose reply was lost](references/lost-ack.md).

# Design a gRPC service contract

Identify the callers, deploy order, runtime/proxy support, latency budget and largest message. Keep the starter's public REST route available to its browser. Introduce a service adapter when a concrete caller benefits from generated types or streaming. Write an example call and its failure outcome before choosing unary, server-streaming, client-streaming or bidirectional RPCs.

## Define the wire contract

For a proposed job service, `GetJob` fits a unary RPC. `WatchJob` could return a stream of versioned job updates carrying a resume cursor. Give each method its own request and response messages in a versioned package such as `jobs.v1`. Use presence when omission differs from zero. Give enums a zero-valued unspecified case and define how older clients handle unknown values. Keep assigned field numbers stable, reserve deleted field numbers and names, and check source/JSON compatibility separately if those surfaces have callers. [Proto3 language and wire compatibility](https://protobuf.dev/programming-guides/proto3/)

Authenticate request metadata, then pass the verified principal and request values into the same authorized domain operation used by other adapters. Map invalid input, missing identity, denial, absence and transient unavailability to documented canonical statuses. Preserve internal diagnostics in service logs and return caller-actionable information in the RPC. [gRPC status codes](https://grpc.io/docs/guides/status-codes/)

Set the caller deadline and propagate remaining time. For retries, streams and cancellation, use the [call lifecycle and recovery checks](references/call-lifecycle.md).

Generate a client from the prior descriptor and call the new server over a real channel. If rollout permits new clients to reach old servers, exercise that direction too. Verify an added field and unknown enum, elapsed deadline and stopped work, a dropped response after a committed command, and a slow stream consumer with bounded memory. Record observed status, durable side effects and the cursor from which recovery succeeds.
