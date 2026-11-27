import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ScaffoldTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.target = Path(self.temp.name) / "my-app"

    def run_cli(self, *args):
        return subprocess.run([sys.executable, str(ROOT / "scaffold.py"), str(self.target), *map(str, args)],
                              capture_output=True, text=True)

    def test_selected_layers_and_local_extension(self):
        result = self.run_cli("--auth", "workos", "--ui", "mui", "--plugin", ROOT / "examples/catalog-smoke")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue((self.target / "tools/check_catalog.py").is_file())
        self.assertEqual(json.loads((self.target / "foundation.json").read_text()), json.loads(result.stdout))
        self.assertEqual((self.target / "api/provider.txt").read_text().strip(), "workos")
        web = self.target / "web"
        manifest = json.loads((web / "package.json").read_text())
        lock = json.loads((web / "package-lock.json").read_text())
        self.assertIn("@mui/material", manifest["dependencies"])
        self.assertNotIn("@mantine/core", manifest["dependencies"])
        self.assertEqual(manifest["dependencies"], lock["packages"][""]["dependencies"])
        self.assertEqual(lock["name"], self.target.name)

    def test_dry_run_and_existing_destination(self):
        result = self.run_cli("--dry-run")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse(self.target.exists())
        self.target.mkdir()
        marker = self.target / "README.md"
        marker.write_text("owned by the caller")
        self.assertNotEqual(self.run_cli().returncode, 0)
        self.assertEqual(marker.read_text(), "owned by the caller")

    def test_plugin_collision_leaves_no_partial_output(self):
        extension = self.target.parent / "plugin"
        files = extension / "files"
        files.mkdir(parents=True)
        (extension / "plugin.json").write_text('{"schemaVersion":1,"name":"test"}')
        (files / "README.md").write_text("collision")
        for flag in [[], ["--dry-run"]]:
            result = self.run_cli("--plugin", extension, *flag)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(self.target.exists())
            self.assertEqual([extension], list(self.target.parent.iterdir()))
