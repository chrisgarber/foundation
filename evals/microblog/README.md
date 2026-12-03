# Build and change a microblog

Run `python evals/microblog/prepare.py ../station-square` from the scaffold checkout, then follow the generated `docs/microblog.md`. The command generates a regular Rust/React project, adds the example's feature modules and connects them through the existing router, authentication verifier and migrations. The selectable UI and identity adapters still come from the scaffold. See the [model](domain.md) and [local runbook](run.md).

## Change an existing system

The first [paired change results](change/results/README.md) include the participants' patches, the unchanged-app baseline and the grading evidence.

1. Run `python evals/microblog/change/prepare.py ../feed-trials`. The two apps have identical feature code and domain maps. Arm A has the local skill library. Arm B omits it and removes the navigation instructions pointing to it. Both retain the ordinary project docs, runbooks and tests.
2. Give two independent agents the [same change request](change/brief.md) and one app directory each. Keep the other arm, grading material and prior answers out of their context. Give both the same time, dependency availability, model settings and tool permissions. Record each agent's self-reported reading separately from observed file changes.
3. Run `cargo test --locked --all-features` and `cargo build --locked --all-features` in each api directory. Give each arm its own Cargo target directory. In each web directory run `npm ci`, `npm run check` and `npx playwright install chromium`. Grade an unchanged baseline as well.
4. Run the independent commands below from the scaffold checkout, passing each arm's actual binary (append `.exe` on Windows). The first grader starts the API, migrates an isolated SQLite database, seeds posts across mixed page boundaries, serves the built React app and drives Chromium. The second compiles a held-out test into a disposable copy of the candidate. It checks authenticated home feeds for unrelated users, a followed author, a deleted post, a reply and a viewer-specific like. Each grader exits nonzero on failure.

```sh
python evals/microblog/change/grade.py ../feed-trials/a/microblog ../feed-trials/a/microblog/api/target/debug/foundation-api --browser --output arm-a.json
python evals/microblog/change/grade_home.py ../feed-trials/a/microblog
```

Read the patch as well as the score. Trace the filter through the route URL, query key, request, database predicate, cursor and published contract. Compare code and docs touched with the intended changes. Report sample size and conditions. The host's compile time, fixture size and prior agent knowledge can all affect a result.
