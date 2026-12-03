# Community radio public schedule

The first release lets a listener see when an episode airs. A scheduler makes an airing public by booking it. Audio playback and transmitter control are outside this slice.

## Station vocabulary and ownership

| Term | Meaning and lifetime | Who can see or act |
| --- | --- | --- |
| Show | A named series, such as Night Signals. A show has many episodes. | Its name appears on the schedule when an episode has a booking. |
| Episode | One installment of a show. It has an identity independent of its proposal and any bookings. | Listeners see the episode name on its airings. |
| Proposal | A volunteer producer proposes an episode for scheduling. The proposal records its producer. | Only that producer and station schedulers can read it, including after booking. |
| Airing | One booking of an episode on one channel for one slot. A repeat is another airing with its own identity. | Schedulers book or remove airings. Listeners see committed bookings. |
| Slot | Start and end instants on a channel. Start must precede end. The end instant is free for the next airing. | A scheduler chooses the channel and slot. |

## Walk through Saturday

A producer proposes an episode of Night Signals. The scheduler reviews it and books Saturday at 8 pm, with a channel and end time. On commit, a listener sees the show, episode, channel and slot. The schedule reads the booked airing and names directly, so publication and booking occur together. The public response contains only those four pieces of information. The producer's identity, proposal details and withdrawn proposals stay private.

The scheduler can book the same episode again. Removing Saturday's airing by its own ID frees only that slot. The episode, proposal and repeat survive. A conflicting booking fails as one operation and leaves the existing bookings intact.

## Where the rules live

These are proposed implementation owners in the generated project.

| Owner | Responsibility and evidence |
| --- | --- |
| Episode and proposal feature, proposed `api/src/programming/` | Own show and episode identifiers, episode-to-show membership, proposal ownership and private queries. Derive producer identity and scheduler authority from verified context in `api/src/auth.rs`. Scope private reads in the query. |
| Scheduling feature, proposed `api/src/schedule/` | Own AiringId, channel, validated slot, booking, removal and the listener's public row. Reference the episode by ID. Select public fields explicitly. |
| Scheduling repository and `api/src/migrations.rs` | Add a versioned migration. Persist episode and airing identities separately. Require valid endpoints and references. For the same channel, two intervals overlap when each starts before the other ends. Serialize all writes for the affected channel before checking and committing the booking. PostgreSQL can lock a stable channel row, then check overlaps in a fresh statement under READ COMMITTED. SQLite can acquire its write transaction before checking. A contention retry restarts the whole transaction. |
| `api/src/main.rs` and `api/src/problem.rs` | Register public schedule and restricted workflow handlers in the router and OpenAPI contract. Return a conflict for overlapping bookings. |
| Listener feature, proposed `web/src/schedule/` | Fetch and render public rows. Register in `web/src/App.tsx`. Put strings in both catalogs under `web/src/locales/`. |

## Checks for this slice

- Exercise the private proposal through real handlers with its producer, another producer, a scheduler and an anonymous listener. Only its producer and schedulers can read it. Verify producer and listener booking requests fail without changing the schedule.
- Submit a proposal and read the public schedule before and after booking. Only the booking publishes a row. Check the exact public fields and check that a listener cannot retrieve proposal details using an identifier.
- Book two airings of one episode. Remove the Saturday airing. Reopen the database and verify the episode, its proposal and the second airing survive and only the second airing is public.
- Reject zero-length and reversed slots. Accept adjacent bookings on one channel and overlapping bookings on different channels. Reject same-channel overlaps, including containment and exact matches.
- Race two overlapping bookings from independent connections on SQLite and PostgreSQL. Exactly one commits. The losing request receives a conflict, and an independent read after restart finds only the winning booking with prior bookings intact.
- Cover the workflow in API handler tests alongside `api/src/tests.rs` and the listener's empty, scheduled and repeat views under `web/src/schedule/`. Run `cargo test --locked --all-features` in `api` and `npm ci` then `npm run check` in `web` when implementing. Review the OpenAPI diff.

## Decision still open

The station has not chosen how long to retain a withdrawn proposal. The station owner needs to decide that period before implementing expiry. Removing an airing is a separate operation and does not trigger proposal deletion.
