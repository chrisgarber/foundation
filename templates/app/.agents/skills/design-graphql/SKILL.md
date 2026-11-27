---
name: design-graphql
description: Introduce or change a GraphQL schema for clients with divergent data selection needs.
---

Write the two client queries that motivate a graph. Build one typed resolver boundary over domain operations, enforce object-level authorization in those operations and scope loaders to each request and principal. Use cursor connections on collections and batch by authorized IDs. Measure backend call count on the largest supported page.

Estimate cost using page sizes, nesting and aliases. Apply depth, breadth and execution budgets before expensive resolution. Give each mutation a domain input and stable error codes. Add fields compatibly, deprecate before removal and inspect operation usage. Verify pagination, null propagation and the worst permitted query. [GraphQL security](https://graphql.org/learn/security/)
