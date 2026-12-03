import json
import shutil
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
        self.assertEqual((self.target / "LICENSE").read_bytes(), (ROOT / "LICENSE").read_bytes())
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
        self.assertEqual(self.run_cli("--ui", "missing").returncode, 2)
        result = self.run_cli("--dry-run")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse(self.target.exists())
        self.target.mkdir()
        marker = self.target / "README.md"
        marker.write_text("owned by the caller")
        self.assertNotEqual(self.run_cli().returncode, 0)
        self.assertEqual(marker.read_text(), "owned by the caller")

    def test_delivery_provider_selection_and_generated_gates(self):
        for provider, present, absent in [
            ("github", ".github/workflows/verify.yml", ".gitlab-ci.yml"),
            ("gitlab", ".gitlab-ci.yml", ".github/workflows/verify.yml"),
        ]:
            with self.subTest(provider=provider):
                result = self.run_cli("--ci", provider)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(json.loads(result.stdout)["ci"], provider)
                self.assertTrue((self.target / present).is_file())
                self.assertFalse((self.target / absent).exists())
                checks = subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", "deploy/tests"],
                                        cwd=self.target, capture_output=True, text=True)
                self.assertEqual(checks.returncode, 0, checks.stderr)
                self.assertNotIn("Ran 0 tests", checks.stderr)
                shutil.rmtree(self.target)

    def test_external_ui_choice_owns_its_adapter_and_dependency_lock(self):
        kit = self.target.parent / "acme"
        shutil.copytree(ROOT / "templates/ui/mui", kit)
        (kit / "plugin.json").write_text('{"schemaVersion":1,"name":"acme","kind":"ui"}')
        (kit / "locks").mkdir()
        shutil.copyfile(ROOT / "templates/locks/mui-auth0.json", kit / "locks/auth0.json")
        result = self.run_cli("--plugin", kit, "--ui", "acme")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.target / "web/src/ui.tsx").read_bytes(), (kit / "files/web/src/ui.tsx").read_bytes())
        self.assertEqual(json.loads(result.stdout)["ui"], "acme")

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
