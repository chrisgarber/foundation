---
name: split-refactor
description: Prepare a small behavior-preserving refactor for independent review or policy-controlled merge.
---

Name the behavior that must hold and capture it at a public entry point. Move one dependency seam or type at a time. Put feature changes, schema changes and dependency upgrades in separate PRs. Keep callers working at each step, including callers in the preceding deployment.

In the PR, state the invariant, evidence, expected diff and simple rollback. Use the repository's existing auto-merge rules if authorized and required checks and reviews pass. Authentication semantics, public contracts and data migrations need their own review scope when their behavior changes.
