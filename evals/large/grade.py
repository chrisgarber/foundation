"""Run baseline and both saved changes using Grafana's native Jest configuration."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

from prepare import check_base, git

HERE = Path(__file__).resolve().parent
INSPECTOR = Path("public/app/features/inspector")
HELDOUT = INSPECTOR / "foundation-heldout.test.tsx"
NATIVE = [INSPECTOR / "InspectDataTab.test.tsx", INSPECTOR / "utils/download.test.ts",
          Path("packages/grafana-data/src/utils/csv.test.ts")]
LEGACY = {"existing locale CSV", "existing Excel export"}
NEW = {"named control and explicit separator", "independent Excel and delimiter settings",
       "selected second frame", "fresh inspector starts with locale"}


def run_arm(app, output, arm):
    result = output / f"{arm}.json"
    with tempfile.TemporaryDirectory() as temp:
        raw = Path(temp) / "jest.json"
        run = subprocess.run(["node", "node_modules/jest/bin/jest.js", "--ci", "--runInBand",
                              "--json", f"--outputFile={raw}", "--runTestsByPath",
                              *map(str, NATIVE), str(HELDOUT)], cwd=app)
        if not raw.is_file():
            raise RuntimeError(f"Jest did not produce a report for {arm}")
        suites = json.loads(raw.read_text(encoding="utf-8"))["testResults"]
    checks = {}
    passed = failed = 0
    for suite in suites:
        if Path(suite["name"]).name == HELDOUT.name:
            checks = {test["title"]: test["status"] for test in suite["assertionResults"]}
        else:
            passed += sum(test["status"] == "passed" for test in suite["assertionResults"])
            failed += int(suite["status"] != "passed")
    expected = {name: "failed" if arm == "baseline" and name in NEW else "passed" for name in LEGACY | NEW}
    ok = (len(suites) == len(NATIVE) + 1 and passed > 0 and failed == 0 and checks == expected
          and run.returncode == (1 if arm == "baseline" else 0))
    result.write_text(json.dumps({"arm": arm, "heldout": checks, "native_tests_passed": passed,
                                  "native_suites_failed": failed, "expected_outcome": ok}, indent=2) + "\n",
                      encoding="utf-8")
    return ok


def grade(app, output):
    check_base(app)
    if git("status", "--porcelain", cwd=app):
        raise ValueError("Use a clean, dedicated checkout with its locked dependencies installed")
    output.mkdir(exist_ok=True, parents=True)
    if (app / HELDOUT).exists():
        raise FileExistsError(app / HELDOUT)
    shutil.copyfile(HERE / "heldout.test.tsx", app / HELDOUT)
    try:
        outcomes = []
        for arm in ("baseline", "a", "b"):
            patch = HERE / "patches" / f"{arm}.diff"
            if arm != "baseline":
                git("apply", "--check", str(patch), cwd=app)
                git("apply", str(patch), cwd=app)
            try:
                outcomes.append(run_arm(app, output, arm))
            finally:
                if arm != "baseline":
                    git("apply", "--reverse", str(patch), cwd=app)
        return all(outcomes)
    finally:
        (app / HELDOUT).unlink()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    raise SystemExit(0 if grade(args.checkout.resolve(), args.output.resolve()) else 1)
