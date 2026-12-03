---
name: manage-migrations
description: Plan, rehearse and ship database schema and data changes, including mixed-version rollouts, backfills and irreversible transitions.
---

# Change a database that already has users

Identify the table owner, deployed readers and writers, row count, backend, and deployment order. Read the applied migration history and append a new migration. In this app register it in [the SeaORM migrator](../../../api/src/migrations.rs) and apply once per release with `cargo run --locked -- migrate` from `api`. Account for lock duration and data volume on the actual engine. [SeaORM migration commands](https://www.sea-ql.org/SeaORM/docs/migration/running-migration/)

Find the **first one-way door**. Dropping original values, merging identities, truncating precision, or letting new writers emit values the previous binary cannot interpret can make a code rollback ineffective. A down migration that recreates a column does not bring back its contents. Name what would be lost, who owns the decision, the last safe rollback point and the tested recovery route. Before executing an irreversible step on shared data, get the data owner's authorization for that step.

For a simple additive change, try a single compatible migration. For a rename that must serve two releases, add the new representation, keep writes compatible, backfill in bounded resumable batches, verify agreement, and move readers. Remove old data only after old writers, readers and the rollback window have retired. Reconcile writes concurrent with the backfill. If downtime is acceptable, an agreed maintenance window may be simpler. [Parallel change](https://martinfowler.com/bliki/ParallelChange.html)

Run a populated previous database through the upgrade and a second migration invocation. Verify data using both application versions while rollback is supported. The [SQLite catalog rehearsal](../../../tools/rehearse_migration.py) also restores a pre-change snapshot into a separate database. For PostgreSQL, rehearse on a disposable PostgreSQL restore with representative volume, locks and concurrent writes. Verify business invariants, recovery time and the treatment of writes since the backup. [PostgreSQL recovery](https://www.postgresql.org/docs/current/continuous-archiving.html)

Build the previous and candidate binaries in separate target directories. From the project root run `python tools/rehearse_migration.py <previous-binary> <candidate-binary> --assert-sql invariant.sql`. Supply one SQLite SELECT returning a single 1 when the proposed schema or data rule holds. The tool checks it after both migration runs and checks the existing catalog through HTTP. Adapt the probe for a changed business workflow. A successful old read alone cannot demonstrate that a new column exists.
