"""Exercise an authenticated home feed with an independent signed-router test."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


def check(app):
    source = app / "api"
    test = Path(__file__).with_name("signed_home.rs").read_text(encoding="utf-8")
    with tempfile.TemporaryDirectory() as temp:
        api = Path(temp) / "api"
        shutil.copytree(source, api, ignore=shutil.ignore_patterns("target", ".env", "*.db", "*.db-*"))
        # Keep the participant's repository and existing tests untouched.
        with (api / "src/social/tests.rs").open("a", encoding="utf-8") as tests:
            tests.write("\n" + test)
        env = dict(os.environ)
        env.setdefault("CARGO_TARGET_DIR", str(source / "target"))
        run = subprocess.run(["cargo", "test", "--locked", "--all-features", "held_out_signed_home_projection"],
                             cwd=api, env=env, text=True, stdout=subprocess.PIPE)
        print(run.stdout)
        return run.returncode == 0 and "1 passed" in run.stdout


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("app", type=Path)
    raise SystemExit(0 if check(parser.parse_args().app.resolve()) else 1)
