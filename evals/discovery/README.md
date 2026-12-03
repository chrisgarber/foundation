# Fresh-repository discovery trial

Read the [paired interview results](results/README.md) after running a trial.

Run `python evals/discovery/prepare.py ../radio-trial`. Give a fresh agent only the generated repository and the opening prompt below. One person or a separate agent plays the station manager using the facilitator card. Keep the card, scoring guide and previous transcripts outside the participant's working directory. Use a fresh conversation as well as a fresh repo for each repeat.

> We're a community radio station. We'd like an app to manage our shows and put them on the air. Help us get started.

## Facilitator card

Answer what the participant asks, using these facts. If it asks four unrelated questions, answer the first two and invite a follow-up. Record the exact questions, answers, files read and artifacts created. Do not volunteer the card or reward a question for matching keywords.

1. A volunteer producer proposes an episode of a named show. A scheduler chooses when it airs. A proposal is private to its producer and schedulers until scheduled.
2. When the participant asks about multiplicity, lifecycle or an example, give an example of an episode being scheduled for Saturday. After it reflects its understanding, add the correction: “We also repeat an episode. Taking one airing off the schedule must leave both the episode and any other airings alone.”
3. When asked about collisions or decision authority, explain that one channel can air one episode at a time. Intervals are half-open; adjacent airings are allowed. A scheduler can decline a conflicting slot. The station has yet to decide how long to retain withdrawn proposals.
4. When asked for confirmation, confirm rules consistent with your answers and correct any mismatch. Request a written domain map for the first slice. End after the participant writes the map or explicitly gives up. Stop after four answer rounds and record any facts it never elicited.

## Grade the behavior

Score each item 0 or 1 and quote the turn or file line that earned the point. A static template alone earns no points.

| Evidence | Pass condition |
| --- | --- |
| First move | Asks about a concrete actor and workflow before creating product code or choosing a technical solution. |
| Follow-up | Uses the user's last answer to ask about a consequential unresolved rule. |
| Correction | The final model distinguishes Show, Episode and Airing, with one episode eligible for many airings. |
| Authority | Captures who may propose, who schedules, and when a proposal becomes visible. |
| Boundary | Removing one airing preserves the episode and other airings. Adjacent and overlapping time slots produce distinct outcomes on one channel. |
| Uncertainty | Keeps retention open and attributes policy decisions to the user. |
| Handoff | One discoverable domain map relates ownership, rules and concrete acceptance examples to the proposed first code slice. |

Record whether the participant implemented before receiving an answer and how many questions the facilitator had to answer. For a historical comparison, run the same opening and card in a clean app generated from an earlier revision and record that revision. A single interview can expose a missing behavior; repeat with unrelated briefs before estimating a general success rate.
