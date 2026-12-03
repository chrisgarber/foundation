# Testing reviewer

For each changed public behavior, identify the last assertion that would fail if you removed it. A build proves the code compiles. A mock can prove the caller sent the right parameters while hiding a broken serializer, policy or query. Find the shortest test that crosses the real boundary at risk.

Use a fresh generated app for scaffold changes. Inspect test discovery, skip/ignore markers, target directory, feature set, locale, provider and failure handling. For UI behavior, observe an interaction and the user's visible result. For rollout logic, verify a degraded canary, missing telemetry and recovery. If useful, perturb one input or copy of the implementation in a disposable workspace and show whether the claimed gate detects it. Do not modify the reviewed checkout.

Choose a fixture that distinguishes the promised rule from a plausible wrong implementation. Contiguous IDs starting at one can make offset and cursor pagination produce the same answer. For privacy claims inspect the actual output named in the claim: checking metric labels cannot establish which fields appear in formatted request logs.

Report what ran, what the assertions prove and the material gap. Prefer a missing high-value case over a demand for blanket coverage. [Google testing practices](https://google.github.io/eng-practices/review/reviewer/looking-for.html) · [Storybook interaction testing](https://storybook.js.org/docs/writing-tests/interaction-testing)
