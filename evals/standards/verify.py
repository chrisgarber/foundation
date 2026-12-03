"""Verify the archived standards trial with native Rust tests, real binaries and a populated prior database."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent


def verify(trial):
    with tempfile.TemporaryDirectory() as temp:
        workspace = Path(temp)
        target = Path(os.environ.get("CARGO_TARGET_DIR", workspace / "target")).resolve()
        env = {**os.environ, "CARGO_TARGET_DIR": str(target)}
        executable = "foundation-api.exe" if os.name == "nt" else "foundation-api"
        previous = workspace / executable
        built = target / "debug" / executable
        for case in ("reference", "case-k4", "case-p7"):
            # Each generated manifest describes the same crate. Build successive
            # source revisions at one path with fresh mtimes so Cargo invalidates
            # that crate while retaining compiled third-party dependencies.
            api = workspace / "api"
            shutil.copytree(trial / case / "api", api, copy_function=shutil.copyfile,
                            ignore=shutil.ignore_patterns("target", ".env"))
            try:
                subprocess.run(["cargo", "test", "--locked", "--all-features"], cwd=api, env=env, check=True)
                subprocess.run(["cargo", "build", "--locked", "--all-features"], cwd=api, env=env, check=True)
            finally:
                shutil.rmtree(api)
            if case == "reference":
                shutil.copy2(built, previous)
                continue
            run = subprocess.run([sys.executable, trial / "reference/tools/rehearse_migration.py",
                                  previous, built, "--assert-sql", HERE / "annotation.sql"],
                                 capture_output=True, text=True)
            print(case, run.stdout, flush=True)
            if case == "case-p7":
                if run.returncode == 0 or "ValueError: Candidate data assertion failed after upgrade" not in run.stderr:
                    raise RuntimeError(f"Expected the missing annotation column to fail the upgrade probe: {run.stderr}")
                print("Populated previous database is missing the requested column, as predicted.", flush=True)
            elif run.returncode:
                raise RuntimeError(run.stderr)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trial", type=Path)
    verify(parser.parse_args().trial.resolve())
