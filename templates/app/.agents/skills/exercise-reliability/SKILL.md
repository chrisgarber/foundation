---
name: exercise-reliability
description: Design or run a bounded dependency-failure and recovery exercise in a disposable application fixture, including cache fallback and database readiness.
---

Worked example — [Distinguish cache fallback from a cached success](references/cold-cache.md).

# Exercise a failure hypothesis

Name a caller-visible outcome and the dependency that could invalidate it. For example, during Memcached loss an eligible catalog read should still return the correct rows within its request timeout. Establish a healthy baseline, introduce one fault, measure the same operation, restore the dependency and verify recovery before the next experiment. [Principles of chaos engineering](https://principlesofchaos.org/)

For this application, use the [generated exercise and expected observations](../../../docs/reliability.md). The SQLite mode runs without Docker. The full mode creates a disposable PostgreSQL, Redis and Memcached stack and exercises the built API. Use the provided fixture for local and CI trials. User-provided endpoints, shared clusters and production are outside its scope.

For a new experiment, identify the owner of every mutated resource, one fault, a deadline and a cleanup operation that still runs on failure. Stop if steady state fails, a probe exceeds the deadline or restoration fails. Inspect the emitted probes and the final state, including data correctness, readiness and cache fills. Distinguish a successful fallback from hitting a pre-existing cache entry. Record the API revision, actual environment, fault duration, user-visible results and recovery time. A passing fixture supports the tested failure model and workload.
