---
name: operate-slos
description: Define a user-facing service objective, quantify an incident or evaluate an optimization using error budgets and workload evidence.
---

Worked example — [Compute burn across uneven replicas](references/window-query.md).

# Operate against a service objective

Choose the user journey, eligible events, success or latency threshold, and measurement window. For illustration, a catalog team could target 99.9% successful valid reads and 99% of valid reads within 300 ms over 28 days. Confirm targets and whether latency includes failures before drawing a budget conclusion. Exclude probes and expected input errors according to the agreed definition. Dependency errors visible to valid callers count against availability. [Google SRE Workbook on defining SLOs](https://sre.google/workbook/implementing-slos/)

For an incident or alert, use the [metric definitions and burn-rate example](references/measure-burn.md). Count slow events and failures separately, including overlap. Compute burn as `(bad / eligible) / (1 − target)` over the actual observation window. If the full SLO window is missing, report the slice and identify the missing evidence.

## Decide whether to change the system

Locate the affected operation by time, release or workload. Correlate a representative trace with database plan, pool wait, dependency latency and saturation. The catalog's route label alone cannot distinguish cache-eligible first-page reads from other queries. Measure that mix before attributing a slowdown to cache misses. For a cache proposal, compare database-only, cold, warm and unavailable-cache runs at the same arrival rate and dataset. Record response correctness, latency, database load and accepted staleness. Agree on the success and rollback thresholds before a canary, and report what the evidence supports now and which measurement could change that decision.
