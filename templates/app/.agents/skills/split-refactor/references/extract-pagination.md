# Extract pagination while clients keep shipping

Suppose two routes need the catalog's cursor extraction. Start with a characterization test using IDs 2 through 51 followed by 52. A count-based cursor happens to pass when the first ID is 1. The observable sequence for the existing catalog is `after=0 → after=51 → stop`.

| Change | Diff a reviewer should see | Independent check |
| --- | --- | --- |
| 1. Capture behavior | One test drives the existing route across the page boundary. | Temporarily substitute row count for cursor in a disposable copy. The test must fail. |
| 2. Extract | Move the pure next-cursor function and call it from the original [query definition](../../../../web/src/catalog/queries.ts). | Same request sequence, response and cache key. |
| 3. Add a caller | Reuse the function only for a second route with the same ordering, page size and termination contract. | Exercise both callers; reverting this change should leave the original route working. |

If the new API returns an opaque cursor in an envelope, it owns a different extraction rule. Separate that contract change from the behavior-preserving move. [Small changes](https://google.github.io/eng-practices/review/developer/small-cls.html)
