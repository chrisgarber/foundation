# Change a collection without losing its boundaries

For changing membership across an infinite list, trace the [original-post filter through SQL, cursors and browser history](timeline-filter.md).

The starter's public catalog returns an array ordered by ascending ID. The optional `after` query parameter is exclusive and the default page contains at most 50 entries. Preserve the shape and defaults for existing clients. Apply bound filters, cursor, deterministic order and limit to one database query. A nonunique sort needs a unique tie-breaker in the ordering, token and seek predicate. Mutable sort keys can move across pages. Document that traversal or use a snapshot when callers need a consistent result.

If introducing an opaque page token, bind it to the query shape and scope, validate it and authorize every page independently. Compare the first unfiltered page with filtered, resized, noninitial and private requests. The starter's shared cache key represents only the default first public page. Create a more specific cache contract before extending its eligibility. [Google API pagination guidance](https://google.aip.dev/158)

Seed enough rows for multiple pages, including duplicate sort values. Traverse to exhaustion and assert every expected ID appears exactly once for unchanged data. Exercise a malformed cursor, a different filter and an empty page. Warm the default cache before fetching a filtered page. Compare utoipa's parameter location, required flag and bounds in the live contract with the actual requests. [OpenAPI Parameter Object](https://spec.openapis.org/oas/v3.1.1.html#parameter-object)
