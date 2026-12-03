# Work on a large, established application

This trial uses complete checkouts of Grafana v11.6.0. Both participants can navigate all 16,803 tracked entries. The [source census](results/size.json) counts 737,627 nonblank production-source lines in 6,567 files. A narrower count restricted to backend services and frontend features gives 362,888 lines. Counts include comments and braces. The [counter](count_source.py) classifies tests, fixtures, generated files, copied dependencies, locks, tooling and documentation separately using a pinned Git tree and explicit heuristics. [Upstream revision](https://github.com/grafana/grafana/tree/d2fdff9ee4d75c74bfd3a97c18a0b8e4d029f06e)

## Prepare a workspace

From the Foundation repository, using Git and Python:

```sh
python evals/large/prepare.py ../grafana-trial
python evals/large/count_source.py ../grafana-trial/a
```

Open `../grafana-trial/a` to work in the full application with Foundation's skill library and reference starter under `.foundation/app`. The sibling `b` contains the same upstream code and native repository documentation. Downloads stay outside the Foundation repository. If you already have the pinned revision checked out, add `--source /path/to/checkout` to reuse it. The lab creates detached checkouts; create a branch inside one if you want to keep developing there.

## What the agents found

Before editing, both agents traced Explore, the classic dashboard inspector and the Scenes dashboard inspector to `InspectDataTab`. That component already passed export settings and the selected frame into Grafana's CSV writer. Both changes fit in four files covering inspector state, its controls, the English message catalog and the inspector test. [Shared inspector at the pinned revision](https://github.com/grafana/grafana/blob/d2fdff9ee4d75c74bfd3a97c18a0b8e4d029f06e/public/app/features/inspector/InspectDataTab.tsx)

Each agent reported opening 15 distinct files directly. The Foundation participant consulted the React and localization skills. The comparison participant used Grafana's contributor and style guides. Both consulted upstream localization guidance and CODEOWNERS. Direct file opens exclude search hits and do not measure the number of tokens consumed.

| Final Linux run | Independent export checks passed | Tests passed in the three Grafana suites |
| --- | ---: | ---: |
| Unchanged Grafana | 2 of 6 | 29 |
| Foundation guidance available | 6 of 6 | 31 |
| Grafana guidance only | 6 of 6 | 30 |

The four baseline failures correspond to the missing opt-in behavior. Both agents preserved all 29 existing tests. The Foundation participant added two locale cases, and the comparison participant added one test covering the four export-option combinations. Both delivered the requested behavior in this trial. One task and one participant per condition provide too little evidence to attribute a benefit to either guidance set. [Successful run](https://github.com/chrisgarber/foundation/actions/runs/47039183663)

The first run exposed a switch lookup that crashed inside Grafana's pinned DOM simulator, including on the existing Excel option. Both agents and the independent grader switched to looking up the labeled input with the switch role. On the second run both features passed all six checks, but the Foundation participant's own test compared typed arrays from different JavaScript environments. Comparing their numeric byte values fixed the assertion. All repairs after the first submission were test-only. [Reports from all three runs](results/paired.json)

## Run a paired change

Give one fresh agent each checkout and the same [product request](brief.md). Tell A where the optional reference shelf lives. Keep both agents away from the grader, prior results and each other's conversations. Ask for their ownership trace before edits, then save the patch and evidence afterward. This setup studies navigation and maintenance in a mature Go/TypeScript web app. The [microblog](../microblog) remains the separate greenfield Rust/React integration fixture.

The [on-demand workflow](../../.github/workflows/large-lab.yml) checks out the pinned upstream SHA, uses its Node and Yarn versions and installs the immutable dependency lock once. It runs upstream Jest suites plus [independent assertions](heldout.test.tsx) against the unchanged application and both archived patches. The held-out test drives the inspector via React DOM, intercepts the save boundary and reads the actual Blob. It checks locale defaults, Excel BOM and separator hints, field quoting, the selected frame, filename and fresh inspector state. The baseline must pass its existing behavior and fail the four new-feature checks. The two patches must pass all six.

To replay locally, install the Node version in Grafana's `.nvmrc`. From a clean upstream checkout at the pinned SHA run `node .yarn/releases/yarn-4.6.0.cjs install --immutable --mode=skip-build`. From Foundation run:

```sh
python evals/large/grade.py /path/to/clean/grafana ../csv-trial-results
```

The grader uses a clean checkout, applies each saved patch in turn, reverses it after running the tests, and writes a separate report per condition. The Grafana-derived patches under `patches/` carry the [upstream license](patches/LICENSE). The upstream application and its dependencies are fetched separately.
