"""Assemble an independent microblog app from the current scaffold and lab changes."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

LAB = Path(__file__).resolve().parent
SCAFFOLD = LAB.parents[1] / "scaffold.py"


def prepare(destination, ui="mantine", auth="auth0", ci="github"):
    destination = destination.resolve()
    if destination.exists() or not destination.parent.is_dir():
        raise ValueError("Choose a new app directory under an existing parent")
    with tempfile.TemporaryDirectory(dir=destination.parent) as staging:
        app = Path(staging) / destination.name
        subprocess.run([sys.executable, SCAFFOLD, app, "--ui", ui, "--auth", auth, "--ci", ci], check=True)
        shutil.copytree(LAB / "backend/api", app / "api", dirs_exist_ok=True)
        subprocess.run([sys.executable, LAB / "backend/integrate.py", app], check=True)
        shutil.copytree(LAB / "frontend/web", app / "web", dirs_exist_ok=True)
        shutil.copyfile(LAB / "frontend/kits" / ui / "fields.tsx",
                        app / "web/src/microblog/fields.tsx")
        model = (LAB / "domain.md").read_text(encoding="utf-8")
        model = model.replace("](backend/api/", "](../api/").replace("](frontend/web/", "](../web/")
        (app / "docs/domain.md").write_text(model, encoding="utf-8")
        shutil.copyfile(LAB / "run.md", app / "docs/microblog.md")
        with (app / "README.md").open("a", encoding="utf-8") as readme:
            readme.write("\n## Microblog\n\n[Run the microblog](docs/microblog.md) · [Domain model](docs/domain.md)\n")
        app.rename(destination)
    return destination


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--ui", choices=["mantine", "mui"], default="mantine")
    parser.add_argument("--auth", choices=["auth0", "supabase", "workos"], default="auth0")
    parser.add_argument("--ci", choices=["github", "gitlab"], default="github")
    print(prepare(**vars(parser.parse_args())))
