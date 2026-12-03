---
name: ship-feature-flag
description: Introduce, exercise, gradually release or retire a feature flag while preserving authorization and rollback behavior.
---

Worked example — [Assign a reproducible rollout bucket](references/cohort-code.md).

# Ship a feature flag

Write the affected operation, owner, default, rollback trigger and expected lifetime. A short-lived release switch, an experiment and a long-lived operational kill switch have different removal and monitoring plans. Inspect the actual configuration path. The starter reads `FEATURE_REPORTS` at API startup and enables it for the literal value `true`. Changing it requires restarting replicas. [Feature toggle categories and lifetimes](https://martinfowler.com/articles/feature-toggles.html)

## Place and exercise the decision

Evaluate the flag once per operation on the server. A browser may mirror the resulting state for presentation. On the enabled path keep identity, permission and tenant checks before protected reads or writes. Check that shared cache entries, background jobs and alternate transports respect the same decision wherever they can expose the feature.

For the report, exercise the real endpoint with the switch off (404), on with verification configured and no token (401), on with the wrong permission (403), and on with the required permission (200 and private cache policy). Check the generated server's failure contract when verification is unavailable. If the feature writes, test that a disabled request produces no durable effect and define whether already accepted jobs complete or pause.

## Roll out and retire

For a deployment-wide switch, rehearse changing the setting and verify the running processes picked it up. For gradual rollout, use the [assignment and exposure checks](references/cohorts.md).

Compare exposed and baseline cohorts at representative volume for failures, latency and the intended product outcome. Rehearse disabling the feature with mixed-version replicas. A switch can stop future work while committed effects and deployed schemas persist. Plan backwards-compatible storage and compensation if those effects matter. After sustained success and the rollback window, remove the losing branch, simplify the surviving path, then retire configuration once older consumers are gone. Retest the surviving permissions and behavior.
