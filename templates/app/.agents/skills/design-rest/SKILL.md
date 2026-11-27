---
name: design-rest
description: Design or evolve resource endpoints, pagination, HTTP semantics and generated OpenAPI contracts.
---

Start with the resource, its owner and the operation's retry semantics. Follow the existing `/api/v1/projects` collection and its ID cursor. Bind filters in the repository, enforce a deterministic order and cap the page size. For mutable sort keys, use a stable tie-breaker and carry both fields in the cursor.

Add the handler, its utoipa response schemas, access requirements and router test in the same change. Check the emitted contract with `cargo run --locked -- openapi`. Add an example for invalid input and test the authorization boundary. Use 201 and Location for newly created resources and an idempotency key for retryable creates with external side effects.

Prefer additive, optional fields within v1. For a breaking change, serve both versions against one domain operation, monitor v1 use and publish a retirement date. [REST resource conventions](https://restfulapi.net/resource-naming/)
