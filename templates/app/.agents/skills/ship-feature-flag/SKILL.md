---
name: ship-feature-flag
description: Roll out a feature behind a flag, monitor exposure, and remove the flag after rollout.
---

Document the flag owner, default, expiry, affected operation and rollback signal. Put the decision on the server at the domain entry point. Keep identity, permission and tenant checks on every enabled path. The starter's FEATURE_REPORTS is a deployment-wide switch that takes effect on restart.

Test disabled, enabled with permission, and enabled without permission. For cohorts, hash a stable internal assignment key and flag name to a bucket and maintain assignment across pods. Compare error rate and latency by exposure without logging user identifiers. Roll back on the agreed budget threshold. Remove both paths and obsolete config after sustained rollout. A flag cannot reverse an incompatible database migration.
