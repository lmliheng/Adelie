"""The host config reader's Adelie rules: paths, data root, Project id."""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "penguin_agent"))

import host_config

CONFIG = """\
[[models]]
provider = "deepseek"
model_id = "deepseek-flash"
api_key = "test-key"
"""

CONFIG_WITH_ENDPOINT = """\
[[models]]
provider = "custom"
model_id = "qwen-local"
api_key = "test-key"
base_url = "http://10.0.0.5:8000/v1"
client_type = "openai-chat"

[[models]]
provider = "deepseek"
model_id = "deepseek-flash"
api_key = "test-key-2"

[[models.pricing]]
unit = "usd_per_mtok"
cache_read = 0.01
cache_write = 0.02
output = 0.03
"""


def _write(path: Path, text: str = CONFIG) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def _env(**values: str | None) -> dict[str, str]:
    """The process environment with the data-root variables replaced (None removes one)."""
    cleared = {
        key: value
        for key, value in os.environ.items()
        if key not in ("ADELIE_HOME", "PENGUIN_HOME", "ADELIE_PROJECT_ID", "PENGUIN_PROJECT_ID")
    }
    cleared.update({key: value for key, value in values.items() if value is not None})
    return cleared


class ProjectConfigPathTests(unittest.TestCase):
    def test_prefers_adelie_layout(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            adelie = root / "default_project" / ".project_config.toml"
            legacy = root / "projects" / "default_project" / ".project_config.toml"
            _write(adelie)
            _write(legacy)
            self.assertEqual(
                host_config.project_config_path(str(root), "default_project"), adelie
            )

    def test_falls_back_to_upstream_projects_level(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            legacy = root / "projects" / "default_project" / ".project_config.toml"
            _write(legacy)
            self.assertEqual(
                host_config.project_config_path(str(root), "default_project"), legacy
            )

    def test_names_the_adelie_path_when_neither_exists(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            self.assertEqual(
                host_config.project_config_path(str(root), "default_project"),
                root / "default_project" / ".project_config.toml",
            )


class DataRootTests(unittest.TestCase):
    def test_adelie_home_wins_over_penguin_home(self) -> None:
        with tempfile.TemporaryDirectory() as adelie, tempfile.TemporaryDirectory() as legacy:
            with mock.patch.dict(
                os.environ, _env(ADELIE_HOME=adelie, PENGUIN_HOME=legacy), clear=True
            ):
                self.assertEqual(host_config.data_root(), Path(adelie))

    def test_penguin_home_still_read(self) -> None:
        with tempfile.TemporaryDirectory() as legacy:
            with mock.patch.dict(os.environ, _env(PENGUIN_HOME=legacy), clear=True):
                self.assertEqual(host_config.data_root(), Path(legacy))

    def test_default_is_adelie_home_dir(self) -> None:
        with mock.patch.dict(os.environ, _env(), clear=True):
            self.assertEqual(host_config.data_root(), Path.home() / ".adelie" / "data")

    def test_explicit_path_wins(self) -> None:
        with mock.patch.dict(os.environ, _env(ADELIE_HOME="/elsewhere"), clear=True):
            self.assertEqual(host_config.data_root("/explicit"), Path("/explicit"))


class ProjectIdTests(unittest.TestCase):
    def test_adelie_project_id_wins_over_penguin_project_id(self) -> None:
        with mock.patch.dict(
            os.environ, _env(ADELIE_PROJECT_ID="adelie_proj", PENGUIN_PROJECT_ID="legacy_proj"), clear=True
        ):
            self.assertEqual(host_config.project_id(), "adelie_proj")

    def test_falls_back_to_penguin_project_id_then_default(self) -> None:
        with mock.patch.dict(os.environ, _env(PENGUIN_PROJECT_ID="legacy_proj"), clear=True):
            self.assertEqual(host_config.project_id(), "legacy_proj")
        with mock.patch.dict(os.environ, _env(), clear=True):
            self.assertEqual(host_config.project_id(), "default_project")

    def test_rejects_bad_id(self) -> None:
        with self.assertRaises(host_config.HostConfigError):
            host_config.project_id("../escape")


class ReadModelTests(unittest.TestCase):
    def test_reads_the_model_row_from_adelie_layout(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            _write(root / "default_project" / ".project_config.toml", CONFIG_WITH_ENDPOINT)
            entry = host_config.read_model(
                "deepseek", "deepseek-flash", root=str(root), project="default_project"
            )
            self.assertEqual(entry["api_key"], "test-key-2")
            self.assertNotIn("base_url", entry)

    def test_reads_the_model_row_from_upstream_layout(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            _write(root / "projects" / "default_project" / ".project_config.toml")
            entry = host_config.read_model(
                "deepseek", "deepseek-flash", root=str(root), project="default_project"
            )
            self.assertEqual(entry["api_key"], "test-key")

    def test_missing_key_is_refused(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            _write(
                root / "default_project" / ".project_config.toml",
                CONFIG.replace('api_key = "test-key"\n', ""),
            )
            with self.assertRaises(host_config.HostConfigError):
                host_config.read_model(
                    "deepseek", "deepseek-flash", root=str(root), project="default_project"
                )
            entry = host_config.read_model(
                "deepseek",
                "deepseek-flash",
                root=str(root),
                project="default_project",
                require_key=False,
            )
            self.assertNotIn("api_key", entry)

    def test_unknown_model_is_refused(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            _write(root / "default_project" / ".project_config.toml")
            with self.assertRaises(host_config.HostConfigError):
                host_config.read_model(
                    "openai", "gpt-6", root=str(root), project="default_project"
                )


class ApiHostTests(unittest.TestCase):
    def test_base_url_host_wins(self) -> None:
        self.assertEqual(
            host_config.api_host({"provider": "custom", "base_url": "https://example.test:8443/v1"}),
            "example.test",
        )

    def test_provider_default_when_no_base_url(self) -> None:
        self.assertEqual(
            host_config.api_host({"provider": "deepseek", "model_id": "deepseek-flash"}),
            "api.deepseek.com",
        )

    def test_unknown_provider_without_base_url_is_refused(self) -> None:
        with self.assertRaises(host_config.HostConfigError):
            host_config.api_host({"provider": "custom", "model_id": "local"})


if __name__ == "__main__":
    unittest.main()
