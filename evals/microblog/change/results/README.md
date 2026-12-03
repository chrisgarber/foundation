# Changing a medium-sized application

Two agents independently implemented the [original-posts request](../brief.md) in fresh copies of the full microblog. Each started with 2,474 lines in 22 Rust source files and 1,849 lines in 36 TypeScript/TSX files, including application tests. Both repos included the domain model and ordinary documentation. Arm A also had the packaged skills. We assigned the same prompt and tools, withheld the grader, and used the same fixture and thresholds for both.

| Verification | Unchanged app | A · skill library | B · ordinary docs |
| --- | ---: | ---: | ---: |
| Independent HTTP and Chromium checks | 3/10 | 10/10 | 10/10 |
| Held-out signed two-viewer home-feed test | Failed | Passed | Passed |
| Generated frontend unit tests after change | — | 17 passed | 17 passed |
| Generated Rust suite after change | — | 4 passed, 1 opt-in benchmark skipped | 4 passed, 1 opt-in benchmark skipped |
| Files changed | — | 12 | 11 |

Both agents passed the first implementation round without receiving grader feedback. Both traced a reader's choice from browser history to a cache key and a SQL predicate inside the existing audience, visibility and keyset boundaries. The independent home check preserved a viewer-specific like across pagination and isolated an unrelated account. The baseline's unknown-kind pass was expected because it rejected *all* unknown parameters, including the proposed valid kinds.

A reported reading the project domain map and the domain, REST, React, errors and localization skills. B reported following the domain map directly to the timeline, query cache, UI adapter and tests. A also updated the microblog runbook. These are participant-reported navigation paths. We did not instrument token use, or measure the time advantage of either approach. This one pair found no correctness advantage for the skill library on this change.

The browser grader initially sampled a controlled checkbox immediately after a click; in A the router transition was still pending. We changed the grader for all three runs to wait for the URL and matching rows, then check the control, reload, navigate Back and switch locale. Both candidate implementations passed with their original code. The resulting [worked filter example](../../../../templates/app/.agents/skills/design-rest/references/timeline-filter.md) records the shared SQL/cache boundary and the browser assertion.

The [per-check results](http-browser.json) and [signed router check](../signed_home.rs) show what was graded. Generate the default microblog and run `git apply` with [A's patch](arm-a.diff) or [B's patch](arm-b.diff). Both patches were checked against another clean generated app. These experiments used SQLite, synthetic signed identities and a real loopback Chromium session. The base microblog's separate hosted check also exercises PostgreSQL. The two candidate patches were graded on SQLite.
