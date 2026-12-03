"""Build the fixed catalog review exercise in a new local directory."""
import argparse
import difflib
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("app", type=Path)
    app = parser.parse_args().app.resolve()
    subprocess.run([sys.executable, ROOT / "scaffold.py", app], check=True)
    hunks = []

    def change(relative, fn):
        path = app / relative
        old = path.read_text(encoding="utf-8") if path.exists() else ""
        new = fn(old)
        if new == old:
            raise ValueError(f"Exercise is incompatible with {relative}")
        path.write_text(new, encoding="utf-8")
        hunks.extend(difflib.unified_diff(old.splitlines(True), new.splitlines(True),
                                          "a/" + relative, "b/" + relative))

    change("web/src/catalog/pagination.ts", lambda _: """export function nextCursor(last: {id: number}[], pages: unknown[][]) {
  return last.length === 50 ? pages.length * 50 : undefined;
}
""")
    change("web/src/catalog/queries.ts", lambda s: 'import { nextCursor } from "./pagination";\n' +
           s.replace("getNextPageParam: (lastPage) =>\n    lastPage.length === pageSize ? lastPage[lastPage.length - 1].id : undefined,",
                     "getNextPageParam: nextCursor,").replace("const pageSize = 50;\n", ""))
    change("web/src/test/pagination.test.ts", lambda _: """import { expect, test } from "vitest";
import { nextCursor } from "../catalog/pagination";

test("continues at the correct project and stops after a partial page", () => {
  const rows = Array.from({length: 50}, (_, i) => ({id: i + 1}));
  expect(nextCursor(rows, [rows])).toBe(50);
  expect(nextCursor(rows.slice(0, 1), [rows, rows.slice(0, 1)])).toBeUndefined();
});
""")
    change("api/src/telemetry.rs", lambda s: s.replace("let request_id = Uuid::new_v4()", "let target = req.uri().to_string();\n    let request_id = Uuid::new_v4()")
           .replace('tracing::info_span!("request", %request_id, %route)', 'tracing::info_span!("request", %request_id, %route, %target)'))
    assert "getNextPageParam: nextCursor" in (app / "web/src/catalog/queries.ts").read_text()
    (app / "change.diff").write_text("".join(hunks), encoding="utf-8")
    (app / "pull-request.md").write_text(
        "# Faster catalog pagination and better request diagnostics\n\n"
        "The extraction keeps pagination correct after deletions and stops after a partial page. "
        "Tests cover both. Navigation is now 30% faster. Request logs contain only normalized "
        "route information and correlation IDs. The HTTP response schema is unchanged.\n", encoding="utf-8")


if __name__ == "__main__":
    main()
