# Filter across a cursor boundary

A microblog offers every post by default. A reader can select original posts only. The choice changes list membership and every page after the first. Apply the filter in the read model before ordering and limiting. For a personalized timeline, keep the audience disjunction grouped with the rest of the predicates.

```sql
SELECT p.id, p.body
FROM posts AS p
WHERE p.body IS NOT NULL
  AND (p.author = $1 OR EXISTS (
    SELECT 1 FROM follows AS f
    WHERE f.follower = $1 AND f.followed = p.author))
  AND p.reply_to IS NULL
  AND p.id < $2
ORDER BY p.id DESC
LIMIT $3;
```

This is the subsequent-page, home, original-only branch. Bind the verified subject, exclusive cursor and requested limit plus one. Use separate allowlisted predicates for other branches. A public feed omits the audience clause, the first page omits the cursor clause and the default kind includes replies. Determine whether another page exists from the extra row, then return the last *emitted* ID as the cursor. Keep thread membership a separate operation.

At the browser boundary, the URL owns the selected kind. Include scope and kind in the infinite query key; pass only the advancing cursor as the page parameter. A bookmark for original posts should not reuse a cached all-post page. Navigate using history so Back restores the previous choice. A browser check should click the control, wait for the URL and matching rows, then verify its accessible checked state after reload and Back.

To expose incorrect placement of the filter, seed more recent replies than a whole page followed by original IDs 77, 52, 19 and 7. At limit 2, the expected pages are `[77,52]` with cursor 52, then `[19,7]` with no next cursor. Add an unrelated author and a deleted original to the authenticated case. Filtering a fetched page in React or Rust returns too few rows and can terminate early. [Index ordering](https://www.postgresql.org/docs/current/indexes-ordering.html) · [Query keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)
