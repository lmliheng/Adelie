"""Literal adapter contracts: the package it installs, its version, its bin entry, Adelie's layout."""
from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

HARBOR_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = HARBOR_DIR.parents[2]
CLI_PACKAGE = REPO_ROOT / "packages" / "cli" / "package.json"
AGENT_PY = (HARBOR_DIR / "penguin_agent" / "agent.py").read_text(encoding="utf-8")
BUNDLE_SH = (HARBOR_DIR / "make_install_bundle.sh").read_text(encoding="utf-8")
RUN_SH = (HARBOR_DIR / "penguin_agent" / "run.sh").read_text(encoding="utf-8")


class PackageContractTests(unittest.TestCase):
    def test_installs_the_adelie_cli(self) -> None:
        self.assertIn('PACKAGE = "@adelie/cli"', AGENT_PY)
        self.assertIn('"@adelie/cli@$PENGUIN_VERSION"', BUNDLE_SH)

    @unittest.skipUnless(CLI_PACKAGE.is_file(), "run inside the Adelie repository")
    def test_default_version_matches_the_repository(self) -> None:
        version = json.loads(CLI_PACKAGE.read_text(encoding="utf-8"))["version"]
        match = re.search(r'^DEFAULT_PENGUIN_VERSION = "([^"]+)"', AGENT_PY, re.MULTILINE)
        self.assertIsNotNone(match)
        self.assertEqual(match.group(1), version)
        self.assertIn(f'PENGUIN_VERSION="${{2:-{version}}}"', BUNDLE_SH)

    @unittest.skipUnless(CLI_PACKAGE.is_file(), "run inside the Adelie repository")
    def test_shims_point_at_the_cli_bin_entry(self) -> None:
        bin_entry = json.loads(CLI_PACKAGE.read_text(encoding="utf-8"))["bin"]["penguin"]
        relative = bin_entry.removeprefix("./")
        self.assertIn(f'CLI_BIN = "{relative}"', AGENT_PY)
        self.assertIn(f"@adelie/cli/{relative}", BUNDLE_SH)


class LayoutContractTests(unittest.TestCase):
    def test_container_data_root_uses_the_adelie_layout(self) -> None:
        # Adelie: <root>/<projectId>/, no `projects/` level (packages/core/src/state/paths.ts).
        self.assertIn("project_dir = DATA_ROOT / opts.project_id", AGENT_PY)
        self.assertIn('state_dir = DATA_ROOT / opts.project_id / "agents"', AGENT_PY)
        self.assertIn('PROJECT_DIR="$ADELIE_HOME/$PB_PROJECT"', RUN_SH)
        self.assertNotIn('"$ADELIE_HOME/projects/', RUN_SH)

    def test_data_root_env_order(self) -> None:
        self.assertIn(
            'ROOT="${ADELIE_HOME:-${PENGUIN_HOME:-$HOME/.adelie/data}}"', RUN_SH
        )


if __name__ == "__main__":
    unittest.main()
