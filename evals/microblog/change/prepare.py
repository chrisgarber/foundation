"""Prepare two independent repositories for the existing-system change trial."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

LAB = Path(__file__).resolve().parents[1]


def baseline(app):
    commands = [["init", "--quiet"], ["symbolic-ref", "HEAD", "refs/heads/main"],
                ["-c", "core.autocrlf=false", "add", "."],
                ["-c", "user.name=Microblog trial", "-c", "user.email=trial@example.invalid",
                 "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Generated microblog baseline"]]
    for command in commands:
        subprocess.run(["git", "-C", app, *command], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    dest = parser.parse_args().destination.resolve()
    if dest.exists() or not dest.parent.is_dir():
        parser.error("Choose a new destination under an existing parent")
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        trials = Path(temp) / "trials"
        guided = trials / "a" / "microblog"
        control = trials / "b" / "microblog"
        guided.parent.mkdir(parents=True)
        subprocess.run([sys.executable, LAB / "prepare.py", guided], check=True)
        shutil.copytree(guided, control, ignore=shutil.ignore_patterns(".agents"))
        instructions = control / "AGENTS.md"
        text = instructions.read_text(encoding="utf-8").replace(
            " and [domain discovery](.agents/skills/model-domain/SKILL.md)", "")
        instructions.write_text("\n".join(line for line in text.splitlines()
                                          if not line.startswith("- Repository skills live")) + "\n",
                                encoding="utf-8")
        baseline(guided)
        baseline(control)
        trials.rename(dest)
    print("Give one fresh participant each app and the same brief.md. Keep the grader outside both apps.")
