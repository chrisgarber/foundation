"""Rehearse a catalog schema change with previous and candidate API binaries on disposable SQLite."""
import argparse
from contextlib import closing
import os
from pathlib import Path
import sqlite3
import subprocess
import tempfile

from reliability import CATALOG, SEEDED, evidence, expect, running_api


def migrate(binary, directory, url):
    subprocess.run([binary, "migrate"], cwd=directory, env={**os.environ, "DATABASE_URL": url},
                   check=True, timeout=60)


def copy_database(source, destination):
    with closing(sqlite3.connect(source)) as reader, closing(sqlite3.connect(destination)) as writer:
        reader.backup(writer)


def rehearse(previous, candidate, assertion=None):
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp)
        database = directory / "upgrade.db"
        url = "sqlite://upgrade.db?mode=rw"
        migrate(previous, directory, "sqlite://upgrade.db?mode=rwc")
        with closing(sqlite3.connect(database)) as db:
            db.execute("INSERT INTO projects (id, name) VALUES (?, ?)", (37, "Before upgrade"))
            db.commit()
        expected = [*SEEDED, {"id": 37, "name": "Before upgrade"}]
        snapshot = directory / "snapshot.db"
        copy_database(database, snapshot)
        for stage in ("upgrade", "repeat migration"):
            migrate(candidate, directory, url)
            if assertion is not None:
                with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as db:
                    db.execute("PRAGMA query_only = ON")
                    if db.execute(assertion).fetchall() != [(1,)]:
                        raise ValueError(f"Candidate data assertion failed after {stage}")
            with running_api(candidate, directory, url, migrate=False) as origin:
                expect(origin, CATALOG, 200, body=expected)
            evidence(stage)
        with running_api(previous, directory, url, migrate=False) as origin:
            expect(origin, CATALOG, 200, body=expected)
        evidence("previous reader on upgraded database")
        copy_database(snapshot, directory / "restored.db")
        with running_api(previous, directory, "sqlite://restored.db?mode=rw", migrate=False) as origin:
            expect(origin, CATALOG, 200, body=expected)
        evidence("previous reader on restored snapshot")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous", type=Path, help="API binary from the last supported release")
    parser.add_argument("candidate", type=Path, help="API binary with the proposed migrations")
    parser.add_argument("--assert-sql", type=Path, help="SQLite SELECT file returning a single 1 for the new invariant")
    args = parser.parse_args()
    rehearse(args.previous.resolve(strict=True), args.candidate.resolve(strict=True),
             args.assert_sql.read_text(encoding="utf-8") if args.assert_sql else None)
