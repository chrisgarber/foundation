---
name: operate-slos
description: Set an SLO or decide whether a measured service problem warrants an optimization.
---

Choose a user journey, denominator, good event and window. Example starting hypothesis for the public catalog: 99.9% of valid reads succeed over 28 days and 99% finish within 300 ms. Report counts alongside percentiles. Compute allowed bad events as eligible requests × (1 − target). Include dependency failures in user-visible symptoms.

Use the API's structured route, status and elapsed_ms fields. Aggregate by route template, release and region. Compare short and long error-budget burn windows before paging. Trace the slow operation, inspect its query plan and pool wait, make one change and repeat the same workload. Adopt caching only with a measured gain and a stale-data bound or invalidation event. [Implementing SLOs](https://sre.google/workbook/implementing-slos/)
