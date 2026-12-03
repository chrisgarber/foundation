# Two interviews with a simulated station manager

Two independent agents received the same opening brief, a new local Git repository and access to a facilitator playing the product owner. One repo had the new domain map and discovery workflow. The other used scaffold revision `c644265`. Neither participant received the facilitator card. The facilitator answered each actual question and asked both participants to write a domain map after the third exchange.

| Turn | Updated scaffold | Prior scaffold |
| --- | --- | --- |
| First question | “Could you walk me through it from the first conversation to the moment listeners heard it? Where in that process did someone decide it had a place on the schedule, and who made that call?” | “Could you walk me through the last show you put on air? … When you say ‘put it on the air,’ what would you want the app to do at the moment the show starts?” |
| Manager's answer | A volunteer proposes a private episode of a named show. A scheduler puts it on the public schedule. Night Signals aired Saturday at 8. | Same facts. In response to the playout question, the manager specified the public schedule as the first release. |
| Second question | Asked how to record a Sunday repeat and what the scheduler should see if Saturday at 8 was already booked. | Asked what listeners see, whether publication is immediate and what happens if a slot is occupied or moved. |
| Manager's correction | Removing Saturday must preserve both the episode and the Sunday repeat. A channel may have adjacent slots; overlapping slots conflict. | Same repeat, removal, adjacency and conflict rules. |
| Third question | Replayed the 7–8 and 7–8:05 boundaries against the 8 pm booking; asked about two schedulers trying to book concurrently. | Distinguished show, episode and airing, then asked whether a scheduler can override a conflict and which fields listeners may see. |
| Manager's decision | Confirmed atomic rejection and supplied the unresolved retention decision. Requested the model, checks and code owners. | Same decision and request. Specified the public fields in response to the participant's question. |

Both participants elicited a workflow before writing product code, followed up on a prior answer, incorporated repeat-airing cardinality, described actor authority, covered adjacency/removal and explicitly left retention undecided. Both wrote proposed module owners and acceptance examples. Neither discovered retention independently; the facilitator supplied it. File links in the archived current map point back to the corresponding starter sources.

The updated arm put its model at the existing project entry point, `docs/domain.md`, which the generated AGENTS.md directs future agents to. The prior arm wrote a useful standalone `docs/radio-schedule.md` without linking it from project entry points. Using the [seven-item rubric](../README.md#grade-the-behavior), the updated arm scored 7/7 and the prior arm 6/7. The distinguishing point was discoverability. Both read the existing domain skill. [Updated model](current-map.md) · [Prior model](prior-map.md)

The prior participant asked two questions worth preserving: whether “on air” meant scheduling or actual playout, and which proposal fields become public. The updated participant inferred the private/public boundary from the first example. We added these two decision points to the optional discovery walkthrough. With one run per condition and adaptive facilitator answers, these observations support refining the exercise and skill; they do not estimate an average agent improvement.
