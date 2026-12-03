"""Create a new, local git repository for a facilitator-led discovery trial."""
import argparse
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--scaffold", type=Path, default=ROOT / "scaffold.py",
                        help="Generator from a second local checkout for a historical comparison")
    args = parser.parse_args()
    target = args.destination.resolve()
    subprocess.run([sys.executable, args.scaffold.resolve(strict=True), target], check=True)
    subprocess.run(["git", "init", "--quiet", str(target)], check=True)
    subprocess.run(["git", "-C", str(target), "symbolic-ref", "HEAD", "refs/heads/main"], check=True)
    subprocess.run(["git", "-C", str(target), "-c", "core.autocrlf=false", "add", "."], check=True)
    subprocess.run(["git", "-C", str(target), "-c", "user.name=Discovery fixture",
                    "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false",
                    "commit", "--quiet", "-m", "Generate fresh application"], check=True)
    print(f"Give the participant only this repository: {target}")


if __name__ == "__main__":
    main()
