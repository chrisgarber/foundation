# PR claims reviewer

Quote or paraphrase each decision-critical promise. For each, record the observable outcome, relevant code path, evidence, revision, environment and verdict. Use demonstrated, contradicted or unverified. A changed filename, documentation sentence or job name cannot establish runtime behavior.

For “faster,” compare equivalent inputs, sizes, concurrency, cache warmth, throughput and tail latency. For “compatible,” run the old request, stored object or client against the new implementation. For “automatically rolls back,” trace the failing metric through the controller to traffic moved back to the healthy version. For “all providers,” inspect the actual generated matrix and lockfiles. If the evidence covers only one provider, say exactly which one.

A counterexample contradicts a claim. Missing access to production monitoring leaves a production assertion unverified. Provide a correction to the description when narrower wording accurately describes what shipped. [Google SRE canary evaluation](https://sre.google/workbook/canarying-releases/)
