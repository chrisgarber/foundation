---
name: operate-delivery
description: Debug merge checks, package or deploy failures, edit CI/CD configuration, and rehearse a canary rollback.
---

Worked example — [Explain why a green aggregate can reject a release](references/silent-replica.md).

Read `foundation.json` for the selected CI provider. Identify the failing job, commit, environment and last known good release. Start with its first failing command.

- For runner, branch protection, build, or canary configuration changes, use [change a delivery setting](references/change.md).
- For a blocked release or failed rollout, use [trace a release](references/incident.md).

When independent reviewers are available, assign one the CI artifact trail and another the controller and telemetry trail. Reconcile their revision IDs and evidence before proposing a change. Record the command, result and remaining unknowns.
