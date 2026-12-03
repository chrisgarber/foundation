"""Prepare independent copies of the generated Supabase starter for blinded standards audits."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]


def prepare(destination):
    destination = destination.resolve()
    if destination.exists():
        raise FileExistsError(destination)
    with tempfile.TemporaryDirectory(dir=destination.parent) as temp:
        pair = Path(temp) / "trial"
        pair.mkdir()
        base = pair / "reference"
        subprocess.run([sys.executable, ROOT / "scaffold.py", base, "--auth", "supabase"], check=True)
        for tag in ("k4", "p7"):
            app = pair / f"case-{tag}"
            shutil.copytree(base, app)
            # Apply relative to this generated tree even inside an enclosing Git workspace.
            subprocess.run(["git", "apply", "--no-index", HERE / f"{tag}.diff"], cwd=app,
                           env={**os.environ, "GIT_CEILING_DIRECTORIES": str(pair)}, check=True)
        pair.rename(destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    prepare(parser.parse_args().destination)
