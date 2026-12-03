# Batch authors on a feed

The feed resolver returns posts in publication order. Resolving the author field separately per post produces N additional queries. Create one loader when constructing the request context. Its repository method applies the viewer's visibility predicate in SQL.

```ts
const authors = new DataLoader(async (ids: readonly string[]) => {
  const rows = await profiles.visibleByIds(viewer, [...new Set(ids)]);
  const byId = new Map(rows.map(row => [row.id, row]));
  return ids.map(id => byId.get(id) ?? null);
});
```

Here the schema deliberately allows a nullable author. For input `[B, hidden, A, B]`, a database result in order `[A, B]` must still resolve to `[B, null, A, B]` in the caller. A repeated key may be served by the loader cache. Never zip unordered database results to requested keys. Prime or clear the same request's cache if a mutation renames a profile before a subsequent read. Exercise two viewers in the same process with disjoint visibility and count SQL queries as page size grows. [DataLoader batch contract](https://github.com/graphql/dataloader#batch-function) · [GraphQL pagination](https://graphql.org/learn/pagination/)
