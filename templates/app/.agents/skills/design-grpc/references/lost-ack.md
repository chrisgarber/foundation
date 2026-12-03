# Recover an RPC whose reply was lost

A publishing client needs to learn whether a timed-out command created a post. Give the operation a stable caller-generated ID and define a scoped outcome lookup.

```proto
message PublishRequest { string request_id = 1; string body = 2; }
message PublishReply { string post_id = 1; }
message GetOutcomeRequest { string request_id = 1; }
```

The service derives publisher identity from the call context. In one transaction, claim `(publisher, request_id)`, bind it to the normalized payload and persist the post ID. On an exact replay return that ID. If another payload reuses the key, return the documented conflict. Store a result long enough for the promised retry window. A client receiving DEADLINE_EXCEEDED after sending can look up the outcome or repeat the same command within that window. Propagate remaining time downstream; budget for the response as well as the write.

Inject cancellation just after commit. Recover the result through another service instance and compare IDs and durable row counts. Test a different publisher using the same key. Mark removed protobuf field numbers reserved before distributing a new schema. [gRPC deadlines](https://grpc.io/docs/guides/deadlines/) · [Protocol Buffers field evolution](https://protobuf.dev/programming-guides/proto3/#updating)
