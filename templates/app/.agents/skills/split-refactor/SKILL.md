---
name: split-refactor
description: Split a behavior-preserving code change into reviewable, independently passing steps and verify compatibility at caller boundaries.
---

Worked example — [Extract pagination while clients keep shipping](references/extract-pagination.md).

# Split a refactor

When features have grown apart, identify the decision that should have one owner. Check where callers actually differ, choose a narrow interface, then move one caller at a time. Retire the other implementation when its last caller moves. The [simplicity skill](../keep-code-simple/SKILL.md) helps decide whether sharing the rule pays for the dependency.

Name the outcome a caller can observe. For the catalog repository this might include stable ID order, the exclusive cursor, response shape, error mapping and cache eligibility. For a React extraction it might be preserved pagination and cancellation when switching views. Inventory actual callers, including previous deployed clients and feature-gated code. Capture an ordinary case and a boundary case through the public entry point before changing the implementation. [Fowler on refactoring](https://refactoring.com/)

Choose the smallest step that can compile, run and be reviewed independently. For example, move the catalog query behind a private module while keeping its existing interface, migrate its callers, then narrow visibility after the last caller moves. One local extraction may fit in one change. Keep intentional behavior changes separately identifiable so the comparison has a clear expected result.

For a deployed interface, expand first, migrate callers while both forms work, then remove the old surface after confirming usage and rollback constraints. Database changes may need an additive migration and a resumable backfill before readers switch. A local function move rarely needs this rollout machinery. [Parallel change](https://martinfowler.com/bliki/ParallelChange.html)

At each step, exercise the same inputs and compare outputs, status, headers, side effects and generated schemas where relevant. Run `cargo test --locked --all-features` in `api` for backend changes or the production build in `web` for browser changes. For a shared-cache refactor, warm the first page and fetch a different cursor to catch an accidental key collision. Check the previous deployment still works against any newly written data before calling a revert safe.

Describe the invariant, observed evidence, compatibility window and reversal point in the review. When the task includes merging, apply the repository's required checks and review policy to the actual change. [GitHub auto-merge behavior](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request)
