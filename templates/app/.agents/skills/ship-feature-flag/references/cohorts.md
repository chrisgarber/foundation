# Release to a stable cohort

If gradual exposure is needed, choose a stable assignment unit matching the product (often a tenant for collaborative workflows). Use a deterministic, versioned bucketing rule shared across replicas, salted per flag, with a defined fallback for missing assignment context. Count exposure when the feature path is taken, using bounded variant/release labels. Keep tokens and identifying attributes out of telemetry. [OpenFeature evaluation context and targeting keys](https://openfeature.dev/specification/sections/evaluation-context/)

Assign a small panel of internal test tenants using two independent processes. Identical inputs should give the same assignment after a restart and across replicas. Increase the percentage and verify the chosen algorithm keeps previously exposed tenants in the enabled cohort. Compare the measured exposure distribution with the configured rollout, allowing for low volume and a few tenants that dominate traffic.
