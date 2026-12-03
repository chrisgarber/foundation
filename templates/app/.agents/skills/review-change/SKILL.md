---
name: review-change
description: Coordinate a read-only expert review of a diff or release candidate, verify PR claims and return a prioritized evidence-backed decision.
---

Worked example — [Review a claim of exactly-once publishing](references/race-review.md).

Establish the base, head, requested outcome and intended review audience. Use the merge base for a branch and capture uncommitted changes when reviewing a worktree. Record the exact revision or snapshot. A claim in a PR, an existing approval and a green job each need to be traced to the behavior they actually cover.

## Choose the panel

For a small single-purpose change, use the applicable lens yourself. For a pre-review or launch review touching independent risks, dispatch separate reviewers in parallel when the environment permits it. Give each reviewer the task below and **only its lens**. Never preload the entire skill library.

| Change signal | Reviewer reads | Decision it owns |
| --- | --- | --- |
| Auth, tenant boundaries, personal data, secrets, error exposure or CI trust | [Security](lenses/security.md) | Can the changed path disclose data or exceed a principal's permissions? |
| Domain behavior, persistence, concurrency, module boundaries or refactor | [Code and domain](lenses/code.md) | Do invariants and callers survive the change? |
| New behavior, a bug fix, or a claim based on tests | [Testing](lenses/testing.md) | Could the named regression still pass the tests? |
| PR description, rollout, speed or compatibility claims | [Claims](lenses/claims.md) | Which promises have evidence for this revision and environment? |

For a launch involving infrastructure, give the claims reviewer the deployment/config diff and monitoring evidence. It may consult the relevant operational skill if needed. For a performance claim, supply the actual benchmark inputs and outputs.

## Dispatch and reconcile

Use a fresh context per reviewer. Send base/head, the user story verbatim, a diff or paths, the applicable lens path, and the location of test or rollout evidence. Ask for independent inspection without suggesting suspected defects. Reviewers may inspect callers and run bounded local checks. They own no edits, external posts, deployment actions or approvals.

Each reviewer returns at most three actionable findings, or a brief account of what it checked. Each finding needs file and line, triggering condition, observable consequence, supporting evidence and the smallest check or correction. Include material unknowns. Distinguish a missing verification from an observed failure.

The coordinator checks cited lines against the same revision, deduplicates findings by root cause, and resolves disagreements by inspecting the contract or running a focused check. Give consequences and blockers first. Report which claims were demonstrated, contradicted or remain unverified. A panel has no authority to approve its own change or waive branch protection. When new commits arrive, recheck affected evidence. [Google review criteria](https://google.github.io/eng-practices/review/reviewer/looking-for.html) · [GitHub review decisions](https://docs.github.com/en/pull-requests/reference/pull-request-reviews)
