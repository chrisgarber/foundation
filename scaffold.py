"""Generate a Rust and React application using only the Python standard library."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import tempfile

ROOT = Path(__file__).resolve().parent
SLUG = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*")
RESERVED = {"aux", "con", "nul", "prn", *(f"com{i}" for i in range(1, 10)),
            *(f"lpt{i}" for i in range(1, 10))}


def safe_name(value):
    return SLUG.fullmatch(value) and value not in RESERVED and len(value) <= 64


def copy_layer(source, dest):
    """Copy regular files, refusing ambiguous names, links and collisions."""
    for entry in sorted(source.iterdir()):
        name = entry.name
        if (entry.is_symlink() or os.path.isjunction(entry) or
                name.lower() in {".git", ".env"} or name.endswith((".", " ")) or
                name.split(".")[0].lower() in RESERVED or
                re.search(r'[<>:"/\\|?*\x00-\x1f]', name)):
            raise ValueError(f"Unsupported template path: {entry}")
        target = dest / name
        if entry.is_dir():
            target.mkdir(exist_ok=True)
            copy_layer(entry, target)
        elif entry.is_file():
            with target.open("xb") as output, entry.open("rb") as input_file:
                shutil.copyfileobj(input_file, output)
        else:
            raise ValueError(f"Unsupported template entry: {entry}")


def plugin(path):
    manifest = json.loads((path / "plugin.json").read_text(encoding="utf-8"))
    name = manifest["name"]
    if manifest["schemaVersion"] != 1 or not safe_name(name):
        raise ValueError(f"Invalid plugin manifest in {path}")
    files = path / "files"
    if not files.is_dir() or files.is_symlink() or os.path.isjunction(files):
        raise ValueError(f"Expected a files directory in {path}")
    kind = manifest.get("kind", "addon")
    if kind not in {"addon", "ui"}:
        raise ValueError(f"Unknown plugin kind in {path}")
    return name, kind, files


def generate(args):
    target = args.destination.absolute()
    if target.exists() or target.is_symlink():
        raise ValueError(f"Destination already exists: {target}")
    if not safe_name(target.name):
        raise ValueError("Use a lowercase project name with letters, numbers and hyphens.")
    if not target.parent.is_dir():
        raise ValueError("Choose an existing parent directory.")
    if ROOT == target or ROOT.is_relative_to(target) or any(
        target.resolve().is_relative_to(p) for p in (ROOT / "templates", ROOT / "examples")
    ):
        raise ValueError("Choose a destination outside template and plugin sources.")
    layers = [plugin(path.resolve()) for path in args.plugin]
    names = [name for name, _, _ in layers]
    if len(names) != len(set(names)):
        raise ValueError("Plugin names must be unique.")
    if any(target.resolve().is_relative_to(path.parent) for _, _, path in layers):
        raise ValueError("Choose a destination outside plugin sources.")
    themes = {name: ROOT / "templates" / "ui" / name for name in ("mantine", "mui")}
    for name, kind, files in layers:
        if kind == "ui":
            if name in themes or name != args.ui:
                raise ValueError(f"UI plugin {name} must have a unique name and be selected with --ui.")
            themes[name] = files.parent
    if args.ui not in themes:
        raise ValueError(f"Unknown UI choice: {args.ui}. Supply its --plugin directory.")
    ui = themes[args.ui]
    plan = dict(schemaVersion=1, project=target.name, ui=args.ui, auth=args.auth, ci=args.ci, plugins=names)
    with tempfile.TemporaryDirectory(dir=target.parent, prefix=".foundation-") as staging:
        project = Path(staging) / "project"
        project.mkdir()
        common = ROOT / "templates" / "app"
        copy_layer(common, project)
        copy_layer(ROOT / "templates" / "ci" / args.ci / "files", project)
        shutil.copyfile(ROOT / "LICENSE", project / "LICENSE")
        dependencies = {}
        for layer in (ui, ROOT / "templates" / "auth" / args.auth):
            copy_layer(layer / "files", project)
            dependencies.update(json.loads((layer / "dependencies.json").read_text()))
        web = project / "web" / "package.json"
        package = json.loads(web.read_text())
        package["name"] = target.name
        package["dependencies"].update(dependencies)
        web.write_text(json.dumps(package, indent=2) + "\n", encoding="utf-8")
        lock_path = ROOT / "templates" / "locks" / f"{args.ui}-{args.auth}.json"
        if args.ui not in ("mantine", "mui"):
            lock_path = ui / "locks" / f"{args.auth}.json"
        lock = json.loads(lock_path.read_text(encoding="utf-8"))
        root_package = lock["packages"][""]
        for group in ("dependencies", "devDependencies"):
            if root_package[group] != package[group]:
                raise ValueError(f"Dependency declarations differ from {lock_path.name}")
        lock["name"] = root_package["name"] = target.name
        (web.parent / "package-lock.json").write_text(json.dumps(lock, indent=2) + "\n", encoding="utf-8")
        for _, kind, files in layers:
            if kind == "addon":
                copy_layer(files, project)
        with (project / "foundation.json").open("x", encoding="utf-8") as output:
            json.dump(plan, output, indent=2)
            output.write("\n")
        if not args.dry_run:
            if os.name == "nt":
                project.rename(target)  # Windows refuses an existing destination.
            else:
                target.mkdir()  # Reserve the destination before replacing it.
                try:
                    project.replace(target)
                except BaseException:
                    target.rmdir()
                    raise
    print(json.dumps(plan))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New project directory")
    parser.add_argument("--ui", default="mantine", help="mantine, mui, or a supplied UI plugin name")
    parser.add_argument("--auth", choices=("auth0", "supabase", "workos"), default="auth0")
    parser.add_argument("--ci", choices=("github", "gitlab"), default="github",
                        help="Generate the selected delivery pipeline")
    parser.add_argument("--plugin", type=Path, action="append", default=[],
                        help="Local extension directory (repeatable)")
    parser.add_argument("--dry-run", action="store_true", help="Validate the full plan without publishing")
    try:
        generate(parser.parse_args())
    except (OSError, ValueError, KeyError, TypeError) as err:
        parser.exit(2, f"foundation: {err}\n")


if __name__ == "__main__":
    main()
