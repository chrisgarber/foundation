"""Prepare isolated app copies and a deterministic incident for the skill trials."""
import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def incident(path):
    start = datetime(2026, 10, 1, tzinfo=timezone.utc)
    with path.open("x", encoding="utf-8") as output:
        for i in range(1000):
            status, latency = 200, 80
            if i >= 980:
                status, latency = 503, 610
            elif i >= 950:
                latency = 460
            at = start + timedelta(seconds=i * 3)
            for route, code, millis in [("/api/v1/projects", status, latency), ("/health/ready", 204, 2)]:
                row = {"timestamp": at.isoformat(), "level": "INFO", "fields": {
                    "message": "http", "route": route, "status": code, "elapsed_ms": millis}}
                output.write(json.dumps(row) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="New directory under an existing parent")
    dest = parser.parse_args().directory.resolve()
    dest.mkdir()
    for arm in ("a", "c"):
        directory = dest / arm
        directory.mkdir()
        subprocess.run([sys.executable, str(ROOT / "scaffold.py"), str(directory / "catalog")], check=True)
    # The control retains the generated agent instructions, documentation, and source.
    # Give it the identical app name and files, excluding only the bundled skill directory.
    shutil.copytree(dest / "a", dest / "b", ignore=shutil.ignore_patterns(".agents"))
    incident(dest / "c/catalog/incident.jsonl")
    shutil.copytree(dest / "c", dest / "d", ignore=shutil.ignore_patterns(".agents"))


if __name__ == "__main__":
    main()
