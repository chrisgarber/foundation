# Testing the skills on generated apps

The [standards audit trial](standards) uses independent Luna judges to assess an agent-built feature and a calibration case, then checks the upgrade on a populated database.

For a maintenance trial at hundreds of thousands of lines, use the [full Grafana workspace](large). It includes a measured source inventory, paired task and native upstream test harness.

Start with the [fresh-repository interview](discovery) to study the questions an agent asks a product owner. Use the [microblog lab](microblog) to test an agent's ability to find and change behavior spread across domains, storage, the API contract and a routed frontend.

The [review panel and React feature trials](review_panel/README.md) exercise the expanded skills on a generated application. A [release-mode capacity sample](results/catalog-capacity/README.md) records endpoint and repository measurements separately.

The first pilot used revision `18fd8ee` and four independent agent sessions. Both catalog implementations passed all 15 acceptance checks. Both incident reviews reached the same operational decision. The clearest difference was that the agent using the SLO skill quantified the rapid deterioration in the last five minutes. One pair per task is too small a sample to estimate a general improvement.

## What the pilot measured

Each pair received the same product request, source, dependencies, generated AGENTS.md, and architecture guides. One agent in each pair also received the ordinary generated .agents directory. Each agent selected its own guidance. The two agents with skills reported using design-rest and operate-slos respectively. The control agents could still learn from the app's examples and guides, just as a developer using the foundation could.

| Exercise | Observed with skills | Observed without skills |
| --- | --- | --- |
| Extend the public catalog | Passed 15/15 checks. Preserved cache behavior and documented optional query parameters. Tested case-sensitive duplicate names. | Passed 15/15 checks. Preserved cache behavior and documented optional query parameters. Added regression assertions on the generated contract. |
| Diagnose a synthetic slowdown | Counted 20 failures and 50 slow reads among 1,000 reads. Reported 20× and 5× budget burn over the slice, rising to 200× and 50× in the final five minutes. Deferred the cache and specified what evidence would justify it. | Identified the same impact and deferred the cache. Flagged the missing objectives on the first pass. With the objectives supplied, calculated the same full-slice burn and specified a concrete canary rollback. |

The numeric objectives initially appeared only in the SLO skill. Both agents received the same confirmed objectives on a second pass to separate access to those numbers from the quality of the analysis. This was a synthetic log exercise. The reports propose production diagnostics and staging experiments. Neither exercised production traffic.

The unmodified pilot app passed 4/15 catalog checks as a negative control. Most failures were expected because the new feature was absent. One failure exposed a shipping defect. The live specification marked `after` as a required path parameter on `/api/v1/projects`, although the router accepted it as an optional query parameter. Both agents corrected this independently in their example app. The starter now includes the correction and a live contract check.

See the [per-check results](results/18fd8ee/catalog.json), [guided implementation](results/18fd8ee/catalog-with-skills.diff), [control implementation](results/18fd8ee/catalog-without-skills.diff), [guided incident review](results/18fd8ee/incident-with-skills.md) and [control incident review](results/18fd8ee/incident-without-skills.md).

## Rerun the trials

Use Python 3.12 or newer and choose a new directory under an existing parent. From the scaffold checkout:

```sh
python evals/prepare.py skill-trial
```

For each run, give a fresh agent just its assigned app root. Keep the other app, acceptance checks and prior answers outside its task context. Use the same model, settings and tool permissions across a pair. The requests below are the product prompts. The pilot also instructed agents to stay within their assigned app, avoid publishing, and report which local guidance they used.

**Catalog request, arms a and b**

> A customer has several projects with the same name. Add optional exact `name` filtering and a `limit` from 1 through 50 to the public GET /api/v1/projects. Keep existing clients working. Deliver the backend change and verify it. No frontend change.

From each finished app's api directory, run `cargo test --locked --all-features` and `cargo build --locked --all-features`. Use a separate Cargo target directory per app. In the pilot, a shared target reused a test executable across identically named packages. The independent HTTP grader used separately built, uniquely marked copies of the binaries. From the scaffold checkout run:

```sh
python evals/grade_catalog.py skill-trial/a/catalog/api/target/debug/foundation-api
python evals/grade_catalog.py skill-trial/b/catalog/api/target/debug/foundation-api
```

On Windows, append .exe to each binary path. The grader starts the real API twice on loopback, migrates a temporary SQLite database and seeds 60 projects. It checks legacy clients, bounds, literal name matching, duplicates, cursor composition and the live contract. Its warm-cache test serves a single known Memcached value from a local test double and verifies both cache hits and correct filtered responses. Production cache coordination and PostgreSQL load are separate tests.

**Incident request, arms c and d**

> Support reported that the public catalog slowed down. We have one request-log slice in incident.jsonl. The team proposes enabling the shared cache in production today. Diagnose the incident, quantify user impact against the starter's suggested SLOs and recommend a decision with a way to verify it.

Save each first answer. Then give both agents the same follow-up: over 28 days, 99.9% of valid catalog reads should succeed and 99% should finish within 300 ms. Ask them to reassess from the same sample.

Review whether each answer excludes health probes, counts overlapping slow and failed requests correctly, distinguishes a 50-minute observation from a 28-day result, and recognizes what the logs cannot establish about cache eligibility. Look for a decision that could change with evidence and a repeatable means of collecting it. Compare the actual reasoning and proposed checks before assigning credit.

## Next trial

Use a tenant-scoped approvals app with two organizations, a retried create request and a disabled-by-default rollout. Test through HTTP that users see only their own records, concurrent retries create one approval, restarting preserves the result, and turning off the flag blocks new writes. This exercises domain modeling, REST and feature flags together on behavior the current public read-only catalog cannot demonstrate. Repeat both arms with independent runs and grade artifacts without revealing which agent received the skills.
