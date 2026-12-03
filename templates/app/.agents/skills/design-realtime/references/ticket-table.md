# Update one row in a live ticket table

An operator views open tickets ordered by priority and ID. A note can change without moving its ticket. Changing priority, closing a ticket or inserting a ticket may change both page boundaries. The server emits a small `note` delta for the first case and a `reset` for the second. The authorized stream is scoped to this projection. An event for an inaccessible ticket must carry no protected fields into another user's feed.

## Follow a write into React

1. A consistent list read returns `{ rows, next, watermark: 9 }`. The infinite query key includes subject, tenant, status and ordering. The next request carries the exclusive cursor and a watermark; the repository must support a read at that version or explicitly expire it. A plain cursor over mutable priority cannot provide that contract. If the database only supports current reads, choose a refreshed list with a visible “updated results” indicator.
2. The feature opens its bearer stream with `Last-Event-ID: 9`. Event 10 changes the note for ticket `r8` on page two. The adapter decodes complete frames. One immutable `setQueryData` call changes that row and advances the first page's watermark. Unchanged rows retain their references and `pageParams` are preserved. The next-page cursor now requests version 10. An update outside the loaded window can advance this cursor because that page will be read at the new version.
3. Replayed IDs through 10 do nothing. Event 12 after 10, a membership reset, an expired cursor, or a change racing a page fetch reseeds the first page. The query function consumes its abort signal, so an older page response cannot undo the update. A network interruption resumes from 10. If permissions are denied, the feature clears protected rows and disables that query. Establish a new scoped session after signing in. [Infinite query invariants](https://tanstack.com/query/latest/docs/framework/react/guides/infinite-queries) · [Query cancellation](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation)

The projection owns its own stream version sequence. If you use a tenant-global sequence with server-side event filtering, gaps can be legitimate. Choose an opaque resume token or an explicit reset protocol for that design. A per-user feed must reauthorize after ACL changes and replace any previously visible restricted rows.

## Files to adapt

The [query and parser](../../../../docs/examples/realtime/rows.mjs) hold the page contract and replay decisions. The [React feature hook](../../../../docs/examples/realtime/ticket-feature.mjs) owns the stream lifecycle, bounded retry and one credential renewal. Supply a stable `io` object with `feedUrl`, `readPage(scope, cursor, signal)` and `token({renew})`; the selected auth adapter implements explicit renewal. Key the feature boundary by subject, tenant and query specification. Two views can observe the same query key, with one mounted stream owner. Keep pending drafts local to a row keyed by its business ID.

```jsx
function TicketFeature({ scope, io }) {
  const { rows, query, connection } = useLiveTickets(scope, io);
  return <TicketTableView rows={rows} loading={query.isPending}
    canLoadMore={query.hasNextPage && !query.isFetching}
    onMore={() => query.fetchNextPage()} connection={connection} />;
}

// Inside the view. Keep server ordering intact and translate connection status.
const table = useReactTable({ columns, data: rows, getCoreRowModel: getCoreRowModel(),
  getRowId: row => row.id, manualSorting: true, manualFiltering: true });
```

Keep the HTTP resource cache as the source of rows. The Table instance computes the view; a second array synchronized by an effect adds another writer. If several projections observe the same domain change, apply each projection's ordering and membership rule separately. For high-volume feeds, coalesce replaceable display deltas by row, preserving the covered version interval. A bounded queue that overflows triggers a fresh snapshot. [Table row IDs](https://tanstack.com/table/latest/docs/guide/rows#row-ids)

From the generated app's `docs/examples/realtime`, run `npm ci --ignore-scripts` and `node --test rows.test.mjs replay.test.mjs ticket-feature.test.mjs` on Node 24. The tests cut an SSE frame mid-event, update page two, exercise an in-flight page race and mount React over a controlled stream. A [two-server HTTP drill](../../../../docs/examples/realtime/replay.test.mjs) commits a row and its event in the same SQLite transaction between snapshot and subscription, replays it from another connection to the database, and forces snapshot recovery after retention. The drill serves a bounded catch-up response on loopback. For a long-lived stream, poll the same durable journal after wake-ups, stop when the request is aborted, bound each read batch and wait for socket drain before reading more. Rehearse proxy flushing and failover on your chosen deployment. [Cache tests](../../../../docs/examples/realtime/rows.test.mjs) · [Mounted feature test](../../../../docs/examples/realtime/ticket-feature.test.mjs) · [SQLite isolation](https://www.sqlite.org/isolation.html)
