# Review a claim of exactly-once publishing

A PR says “Retrying a publish request can never create another post.” Its unit test calls the handler twice in sequence. Trace independent evidence:

| Lens | Inspection | Counterexample to try |
| --- | --- | --- |
| Domain/code | Locate the database uniqueness boundary on actor + request ID and the transaction recording the post and result. | Two connections both observe a missing key before either inserts. |
| Security | Follow the authenticated subject to lookup and replay. | Two users submit the same synthetic request ID; neither may receive the other's result. |
| Testing | Check what is retained after a process restarts and whether the test forces overlapping operations. | Synchronize two clients at the race, reopen the DB and count durable posts. |
| Claims | Compare the same request vs a changed body under the same key and the promised retention window. | If only sequential equality was verified, scope the claim accordingly. |

The coordinator owns deduplication of findings. One row-level uniqueness defect can explain several failing tests. Report its triggering condition, impact and verifying assertion once. Use the full [Google reviewer criteria](https://google.github.io/eng-practices/review/reviewer/looking-for.html) only when more evidence is needed.
