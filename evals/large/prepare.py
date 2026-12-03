"""Prepare independent full Grafana checkouts for a paired maintenance experiment."""
import argparse
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
UPSTREAM = "https://github.com/grafana/grafana.git"
TAG = "v11.6.0"
REVISION = "d2fdff9ee4d75c74bfd3a97c18a0b8e4d029f06e"


def git(*args, cwd=None):
    return subprocess.run(["git", "-c", "core.longpaths=true", *args], cwd=cwd, check=True,
                          stdout=subprocess.PIPE, text=True).stdout.strip()


def check_base(base):
    if git("rev-parse", "HEAD", cwd=base) != REVISION:
        raise ValueError(f"The benchmark requires upstream revision {REVISION}")


def prepare(destination, source=None):
    dest = destination.absolute()
    if dest.exists() or not dest.parent.is_dir():
        raise ValueError("Choose a new destination under an existing parent")
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        staging = Path(temp)
        base = source.resolve() if source else staging / "upstream"
        if not source:
            git("clone", "--no-checkout", "--depth=1", "--branch", TAG, UPSTREAM, str(base))
        check_base(base)
        pair = staging / "pair"
        pair.mkdir()
        for name in ("a", "b"):
            app = pair / name
            git("clone", "--quiet", "--no-checkout", "--no-hardlinks", str(base), str(app))
            git("config", "core.autocrlf", "false", cwd=app)
            git("config", "core.longpaths", "true", cwd=app)
            git("remote", "set-url", "origin", UPSTREAM, cwd=app)
            git("checkout", "--quiet", "--detach", REVISION, cwd=app)
            check_base(app)
        # Preserve upstream ownership and paths. The optional reference shelf
        # includes the starter code that its skills' relative links point into.
        shelf = pair / "a" / ".foundation"
        shutil.copytree(ROOT / "templates/app", shelf / "app")
        (shelf / "README.md").write_text(
            "Foundation reference material. Start with the skill matching the task under "
            "app/.agents/skills and open deeper material when needed. Paths inside that "
            "material describe the example starter. Follow this checkout's own conventions "
            "for product code.\n", encoding="utf-8")
        pair.rename(dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--source", type=Path, help="Already downloaded local clone at the pinned commit")
    args = parser.parse_args()
    prepare(args.destination, args.source)
