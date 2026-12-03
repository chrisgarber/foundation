---
name: evaluate-tools
description: Compare candidate libraries, platforms or infrastructure against a workload and document a reproducible adoption decision.
---

Worked example — [Select a table implementation for one release](references/decision-record.md).

# Evaluate a technology choice

Start with the decision the team can make. Identify users, current pain, operating environment, hard constraints and the evidence that would justify a switch. Read `foundation.json` and [architecture choices](../../../docs/choices.md) for this application's selected components and assumptions. Include improving or retaining the current implementation as a candidate. [UK Government Service Manual on choosing technology](https://www.gov.uk/service-manual/technology/choosing-technology-an-introduction)

## Run a fair comparison

1. Separate gates from preferences. For example, a grid's required license or keyboard interaction is a gate. Compressed transfer size and implementation time can be weighted preferences. Agree on gates, units, evaluation scale and rough weights before observing results. Mark an unknown gate as unresolved.
2. Use primary documentation for each candidate's supported versions, compatibility, lifecycle, licensing and data portability. Record versions and links. A feature announced for another edition or a different runtime needs verification in the edition that would ship.
3. Build the smallest slice that distinguishes the finalists. For two UI kits, render the same dense form, with the same auth adapter, content, fonts, production settings and device/network profile. Check keyboard navigation, JS **and** CSS transfer, first render and an actual form interaction. For a store, replay the same distribution of reads and writes, including cardinality, contention and a dependency failure. Observe the bottleneck during the trial. A saturated load generator or an empty database can reverse the apparent winner. [Brendan Gregg on active benchmarking](https://www.brendangregg.com/activebenchmarking.html)
4. Keep the inputs, commands, raw observations, repetition count and cold/warm conditions with the result. Compare ranges and outliers as well as typical performance. If a trial is unavailable, identify the missing measurement and state how its plausible range changes the decision. Label documentation claims separately from measurements.

## Make the decision reversible

Report each candidate's gate results, measurements and weighted tradeoffs on a common scale. Change the most uncertain weight or load assumption to see whether the recommendation flips. Include migration, lock-in, staffing and ongoing operating cost. Record context, chosen option or deferral, consequences, an owner and a measurable revisit trigger. For example, if the baseline meets the interaction budget, record the requirement that would justify revisiting a second UI kit. A decision record can preserve the reasons for a superseded choice. [Michael Nygard on architecture decision records](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
