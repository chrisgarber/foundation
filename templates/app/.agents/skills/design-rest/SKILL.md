---
name: design-rest
description: Add or evolve a resource endpoint, including HTTP semantics, stable pagination, errors, compatibility and the generated OpenAPI contract.
---

Worked example — [Two editors rename the same project](references/conditional-edit.md).

# Design a REST operation

Write a representative request and response for an existing client and the proposed client. Identify the owner, access rules, retry behavior, success status and how callers recover from failure. Use the catalog and protected summary as precedents for public and private data.

For list operations, follow the [collection, cursor and cache checks](references/collections.md). For a new resource, use 201 and a Location identifying it. If callers retry a create with side effects, scope the command key to caller and operation, enforce uniqueness, and store the digest and result transactionally with the write. Race two submissions and drop the first response. For conditional edits, use a strong ETag with If-Match and return 412 on a stale precondition. [HTTP methods, validators and status codes](https://www.rfc-editor.org/rfc/rfc9110.html)

Validate inputs at the HTTP boundary and enforce authorization in the operation/query. Map failures through `api/src/problem.rs` to the documented status, public code and media type. Keep internal details in protected diagnostics. [Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html)

Change route registration, extractor, operation and utoipa declaration together. Compare `cargo run --quiet --locked -- openapi` in `api` before and after. Through the migrated router, verify actual status, headers, body and `/api/v1/openapi.json` for a valid and rejected request. Include cross-principal isolation for private data. For a breaking change, overlap versions, migrate consumers and measure usage before retirement. [OpenAPI specification](https://spec.openapis.org/oas/v3.1.1.html)
