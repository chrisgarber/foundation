# Station domain model

The station product owner confirmed this first slice for the public schedule. A scheduler can give one episode several airings and remove one airing independently. An airing appears on the public schedule once the booking commits. Broadcasting audio is outside this slice.

## Who acts on what

| Term | Meaning and authority |
| --- | --- |
| Show | A named station program such as Night Signals. A show can have many episodes. |
| Episode proposal | A volunteer producer proposes one episode of one show. Only that producer and station schedulers can read the proposal. |
| Airing | One scheduled occurrence of one episode on one channel, with a start and an end. An episode may have zero or more airings, each separately identifiable. Schedulers book and remove airings. |
| Public schedule | Listeners see booked airings of episodes. Publishing an airing exposes the schedule entry while the underlying producer proposal stays private. |

## Booking and removal

A scheduler chooses an episode, a channel and a time interval. The booking must check the channel and commit the new airing as one operation, including when schedulers use different service instances. For a positive-duration interval, two slots on the same channel conflict when each starts before the other ends. Touching endpoints are valid. Reject an overlap and preserve the existing schedule. Other channels have their own schedules.

The scheduler removes an airing by its own identifier. The selected airing disappears from the public schedule. The episode and its other airings survive. Removing an airing and withdrawing a proposal are distinct actions.

## Acceptance examples and proposed code owners

Radio-specific modules below are planned. The existing [route registry](../../../templates/app/api/src/main.rs), [authentication](../../../templates/app/api/src/auth.rs), [migrations](../../../templates/app/api/src/migrations.rs) and [API tests](../../../templates/app/api/src/tests.rs) provide integration points.

| Check through the application | Owner to implement it |
| --- | --- |
| A producer proposes a Night Signals episode. Its producer and schedulers can read it. A second producer and an anonymous listener cannot discover it in proposal lists or detail reads. | A new episode-proposal module under `api/src/episodes/` owns show membership, proposing producer and scoped reads. The auth module supplies verified caller identity. |
| A scheduler books Saturday at 8 pm and a Sunday repeat. An anonymous listener sees both schedule entries. A producer without scheduler authority cannot book or remove one. | A new `api/src/schedule/` module owns the scheduler commands and public projection. Exercise its handlers from the API tests. A new `web/src/schedule/` feature displays the public result. |
| On one channel an airing ending at 8 pm allows a booking that starts at 8. An airing ending at 8:05 blocks that booking. The same interval on a different channel succeeds. The rejected booking leaves existing airings intact. | The schedule module owns interval validation and conflict responses. Its private repository and a versioned migration own durable enforcement. |
| Two schedulers book overlapping slots on one initially free channel using separate database connections. Exactly one succeeds. After reopening the database, only the winning airing is public. Exercise SQLite and PostgreSQL. | The schedule repository owns atomic writes. Integration checks in the API suite read the result through the public handler. |
| Remove the Saturday airing. A fresh public read still shows the Sunday repeat, and an authorized read still finds the same episode. | The schedule repository scopes removal to the airing ID. The API suite verifies the public and private reads. |

## Open decision

The station has yet to decide how long to retain a withdrawn proposal. Defer the expiry rule and any automatic purge until the product owner sets the retention period.
