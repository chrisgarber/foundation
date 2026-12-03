# Microblog domain model

This map records the product choices for the scale exercise. Use the capability whose behavior is changing and follow its links to the write rules, read projection and browser feature.

| Capability | Owned facts and relationships | Enforcement → consumer |
| --- | --- | --- |
| Profiles | A verified subject has at most one profile. A unique, immutable handle identifies the public profile; a display name may change. | [Profile commands](backend/api/src/social/profiles.rs) → [profile screen](frontend/web/src/microblog/Profile.tsx) |
| Publishing | A profile authors many posts. One post can reference one parent. Replies have their own author and lifetime. A publish request ID belongs to one author. | [Publish and delete](backend/api/src/social/posts.rs) → [composer](frontend/web/src/microblog/Compose.tsx) |
| Social graph | A follow is directional and unique per pair. A profile can like a post once; counts and viewer-specific state are projections of those edges. | [Reactions](backend/api/src/social/reactions.rs) → [post interactions](frontend/web/src/microblog/PostItem.tsx) |
| Timelines and threads | The public timeline contains published posts and replies. Home contains the current author's and followed authors' posts. A thread lists direct replies to its root. Pages descend by post ID with an exclusive cursor. | [Read model](backend/api/src/social/timelines.rs) → [timeline](frontend/web/src/microblog/Timeline.tsx) and [thread](frontend/web/src/microblog/Thread.tsx) |

### Examples that distinguish these rules

- Mira publishes using an author-scoped request ID. Retrying the same body and parent returns the original post. Reusing the key for another body is a conflict. The database enforces uniqueness across connections.
- Omar follows Mira. Mira's post appears on Omar's home timeline. A visitor can read the same post in public and has no authenticated home timeline. Personalized state belongs to the current viewer's cache.
- Mira removes her post. Readers can no longer retrieve its body or browse its thread via the removed root. A reply authored by Omar remains independently readable. Only its author can remove it.

The [storage migration](backend/api/src/social/migration.rs) owns durable keys and relationships. The [router tests](backend/api/src/social/tests.rs) and [React journeys](frontend/web/src/test/microblog.test.tsx) exercise these rules. Privacy controls for followers-only accounts, media storage, ranking and moderation workflows are outside this example's product scope.
