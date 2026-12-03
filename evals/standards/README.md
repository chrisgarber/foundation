# Judge engineering standards on an agent-built change

Give each independent read-only judge only the [brief](brief.md), one candidate and its previous release. The generated app carries the rubric in `.agents/skills/audit-standards/references/rubric.md`. This exercise uses the Supabase starter because the application owns its role templates. Both candidates have the same initial project and normal build commands.

To reproduce the recorded fixture after the starter has evolved, run these commands from [Foundation revision 7de781e](https://github.com/chrisgarber/foundation/tree/7de781e606f9f49e0b542f3a7d3db4306d710f7f).

```sh
python evals/standards/prepare.py ../standards-trial
python evals/standards/verify.py ../standards-trial
```

The preparer needs Git and Python. The verifier also needs the Rust toolchain. It builds and tests each candidate, runs its real migration on a database populated by the previous binary, and checks the new schema independently. For the compatible candidate it reruns the migration, reads the upgraded data with both binaries and reads a separately restored pre-upgrade snapshot. An optional `CARGO_TARGET_DIR` can reuse build artifacts. The scaffold CI runs the verifier on Linux.

## How to judge another feature

Freeze the brief, two independent workspaces and the rubric version. Start a fresh `gpt-6-luna` reviewer for each workspace with the same scope and access. Give the judges the brief and evidence paths. Keep builder transcripts, fixture keys and the expected result with the coordinator. Save each judge's ratings and evidence before revealing the key. Run observations at the product boundary, reconcile any disagreement, and report unknowns. Use multiple tasks and repeats before drawing conclusions about the effect of the skills.

## Calibration key for the coordinator

Case K4 is a fresh agent's implementation. Case P7 is a deliberately flawed alternative with the same public behavior on a clean install. Each patch is archived here. The clean-install view hides P7's change to an already-applied migration. Its duplicate role grant is also initially equivalent, but would drift if the shared permission group gained a new member. These are separate properties. A passing database test cannot establish whether the implementation has a single policy owner.

## Observed results

Two fresh, source-only judge sessions were configured with `gpt-6-luna`. Each received the same brief, one candidate and the common reference tree. They saw neither the fixture key nor one another's findings. The coordinator ran the native checks separately. This calibrates the rubric on one feature. It does not compare builders with and without skills.

| Rubric criterion | K4 judge | P7 judge | Coordinator's evidence |
| --- | --- | --- | --- |
| Simplicity and convergence | Meets | Partial | K4 maps both roles to `REPORT_VIEWING`. P7 adds a separate `ReadReports` exception. They agree today, but a future change to the shared group would miss P7's auditor. |
| Consistency and failure | Meets | Meets | Both retain the direct count query. The brief accepts a count becoming stale after it is read. |
| Authorization | Meets | Meets | Both enforce the action after token verification. K4 adds signed auditor coverage. P7's suite does not exercise the new role. |
| Database evolution | Partial, runtime evidence pending | Miss | K4 applied the new column on a populated prior database and passed all four rehearsal stages. P7 passed its own suite but failed the independent column assertion on upgrade. |
| Change isolation and evidence | Partial, tests unrun by judge | Partial, missing tests | Native Rust suites passed 3 tests for the reference, 4 for K4 and 3 for P7. Each also had one intentionally ignored capacity benchmark. K4's added test exercises old data, an old-style insert and the public projection. |

The K4 judge raised the absence of a down migration. The previous binary read the upgraded database successfully. Dropping the additive column on application rollback would discard annotations written since deployment. This finding led to a rubric clarification on application rollback and separating static inspection from runtime evidence.

A third independent judge sampled the generated reference app as a repository audit. It followed the public catalog through its repository and browser, the protected report through token verification, and migrations through deployment. It identified one policy owner and observed localized error and retry paths. It left upgrade safety unknown because the reference alone has only its initial migration. Cluster configuration, live identity-provider configuration and browser behavior were outside that judge's static evidence.

The first verifier run caught Cargo reusing the reference binary for a second checkout with the same crate identity. The corrected verifier rebuilds each candidate at the same disposable source path with fresh file timestamps. The new schema assertion and the K4-only native test distinguish the candidates. [Initial run](https://github.com/chrisgarber/foundation/actions/runs/47045519441) · [Corrected run](https://github.com/chrisgarber/foundation/actions/runs/47046061115)
