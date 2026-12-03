---
name: design-graphql
description: Design or evolve a GraphQL schema when clients need graph-shaped selection, including resolver authorization, pagination, query budgets and compatibility.
---

Worked example — [Batch authors on a feed](references/batch-owner.md).

# Design a GraphQL boundary

Capture the actual client operations first. A catalog list might select only project IDs and names while a review screen selects owners and their pending approvals. Sketch both queries, the maximum cardinalities and the database calls each would cause. A single extra field on one existing REST read may meet the need. If the graph is justified, keep its schema and resolvers as adapters over the same domain operations as REST.

## Design the schema and execution together

- Expose consumer concepts with explicit nullability. A non-null field error propagates to the nearest nullable parent, possibly erasing an entire list or the root response. Model an owner that may be missing or hidden accordingly. For mutations, give the operation a business input and a typed payload for expected outcomes such as a version conflict. Keep unexpected execution failures observable. [GraphQL specification](https://spec.graphql.org/September2025/)
For collections and nested objects, use the [pagination, batching and cost checks](references/collections.md). Authorize direct IDs, nested edges, counts and mutations within the same scoped operations.

## Verify what clients experience

Execute both operations with representative data. Compare backend call counts for one and a full page of distinct owners, then check two principals with different visibility. Force one nested lookup to fail and inspect both `data` and the error path. Submit a query just inside the budget and one outside it, checking that the rejected request performs no expensive work. Validate the proposed schema against stored client operations. Adding a required argument or tightening an input constraint can break callers even when a field name stays the same. Deprecate in the schema, observe usage, then schedule removal.
