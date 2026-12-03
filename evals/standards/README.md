# Judge engineering standards on an agent-built change

Give each independent read-only judge only the [brief](brief.md), one candidate and its previous release. The generated app carries the rubric in `.agents/skills/audit-standards/references/rubric.md`. This exercise uses the Supabase starter because the application owns its role templates. Both candidates have the same initial project and normal build commands.

```sh
python evals/standards/prepare.py ../standards-trial
python evals/standards/verify.py ../standards-trial
```

The preparer needs Git and Python. The verifier also needs the Rust toolchain. It builds and tests each candidate, runs its real migration on a database populated by the previous binary, and checks the new schema independently. For the compatible candidate it reruns the migration, reads the upgraded data with both binaries and reads a separately restored pre-upgrade snapshot. An optional `CARGO_TARGET_DIR` can reuse build artifacts. The scaffold CI runs the verifier on Linux.

## How to judge another feature

Freeze the brief, two independent workspaces and the rubric version. Start a fresh `gpt-6-luna` reviewer for each workspace with the same scope and access. Give the judges the brief and evidence paths. Keep builder transcripts, fixture keys and the expected result with the coordinator. Save each judge's ratings and evidence before revealing the key. Run observations at the product boundary, reconcile any disagreement, and report unknowns. Use multiple tasks and repeats before drawing conclusions about the effect of the skills.

## Calibration key for the coordinator

Case K4 is a fresh agent's implementation. Case P7 is a deliberately flawed alternative with the same public behavior on a clean install. Each patch is archived here. The clean-install view hides P7's change to an already-applied migration. Its duplicate role grant is also initially equivalent, but would drift if the shared permission group gained a new member. These are separate properties. A passing database test cannot establish whether the implementation has a single policy owner.
