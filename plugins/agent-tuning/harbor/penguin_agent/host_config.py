"""The host's Adelie model configuration, read without Harbor.

Shared by PenguinAgent (which copies one model entry into each task container) and
agent_host.py (which names the API host a no-network task must allow). Nothing here returns
or prints a credential except `read_model`, whose result the caller must keep private.

Lookup order, matching the Adelie CLI:
- data root: an explicit path, else $ADELIE_HOME, else $PENGUIN_HOME (the pre-rename
  spelling still read by core's resolveRoot), else ~/.adelie/data;
- Project: an explicit id, else $ADELIE_PROJECT_ID (set by the server in every Session's
  shell commands), else $PENGUIN_PROJECT_ID (pre-rename), else default_project;
- the model: the `[[models]]` entry of `<root>/<project>/.project_config.toml` whose
  provider and model_id equal `-m <provider>/<model_id>`. A data root written by upstream
  PenguinHarness keeps the file under `<root>/projects/<project>/`; that path is tried
  second, so an Adelie root always wins.
- its connection: Adelie stores api_key / base_url / client_type inline on the model row
  (packages/core/src/state/project-config.ts: "credentials are inlined on the model
  entry"), so the row itself is the effective connection. Upstream PenguinHarness split a
  connection into a `[providers.<name>]` group table; Adelie has no such table, so the
  group fallback is not reproduced here.
"""

from __future__ import annotations

import os
import re
import tomllib
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]+$")

# The endpoint a direct-vendor group's client uses when neither the model entry nor the
# builtin catalog sets a base_url. Sources: Adelie's catalog provider groups and the
# AgentHub clients they pin (packages/core/src/state/model-catalog.ts, e.g.
# DEEPSEEK_BASE_URL / MINIMAX_BASE_URL). Gateway groups (TokenDance, OpenRouter,
# SiliconFlow, Volcengine, …) inline their endpoint on every preset row, and vllm / custom
# entries must carry one.
PROVIDER_DEFAULT_HOSTS: dict[str, str] = {
    "deepseek": "api.deepseek.com",
    "openai": "api.openai.com",
    "anthropic": "api.anthropic.com",
    "google": "generativelanguage.googleapis.com",
    "zhipu": "api.z.ai",
    "moonshot": "api.moonshot.cn",
    "minimax": "api.minimax.io",
}


class HostConfigError(ValueError):
    """A lookup failure; the message never contains a credential."""


def split_model_name(name: str | None) -> tuple[str, str]:
    provider, _, model_id = (name or "").partition("/")
    if not provider or not model_id:
        raise HostConfigError(
            "Expected <provider>/<model_id>, e.g. deepseek/deepseek-flash (the provider "
            "group and model id of an entry in Adelie's model table)."
        )
    return provider, model_id


def data_root(explicit: str | None = None) -> Path:
    """ADELIE_HOME wins, then the pre-rename PENGUIN_HOME, then ~/.adelie/data."""
    configured = explicit or os.environ.get("ADELIE_HOME") or os.environ.get("PENGUIN_HOME") or ""
    if configured.strip():
        return Path(configured).expanduser()
    return Path.home() / ".adelie" / "data"


def project_id(explicit: str | None = None) -> str:
    project = (
        explicit
        or os.environ.get("ADELIE_PROJECT_ID", "").strip()
        or os.environ.get("PENGUIN_PROJECT_ID", "").strip()
        or "default_project"
    )
    if not ID_PATTERN.match(project):
        raise HostConfigError(f"Project id {project!r} must match {ID_PATTERN.pattern}")
    return project


def project_config_path(root: str | None, project_name: str) -> Path:
    """The Project's config file: Adelie's `<root>/<Project>/.project_config.toml` first
    (core's projectDir is `<root>/<projectId>`), then the upstream PenguinHarness
    `<root>/projects/<Project>/.project_config.toml`; the first existing file wins."""
    base = data_root(root)
    current = base / project_name / ".project_config.toml"
    if current.is_file():
        return current
    upstream = base / "projects" / project_name / ".project_config.toml"
    if upstream.is_file():
        return upstream
    return current


def _present(value: Any) -> str | None:
    """A non-blank string, else None: blank and absent mean the same for a connection field."""
    return value if isinstance(value, str) and value.strip() else None


def read_model(
    provider: str,
    model_id: str,
    root: str | None = None,
    project: str | None = None,
    *,
    require_key: bool = True,
) -> dict[str, Any]:
    """The model's effective entry. Keep the result private.

    The entry is the `[[models]]` row as stored, since Adelie keeps the credential and
    endpoint inline there; a row with no api_key cannot run in a container, whose fresh
    server has no provider environment variables to fall back to.
    """
    project_name = project_id(project)
    path = project_config_path(root, project_name)
    hint = (
        "Configure the model in this machine's Adelie first (the Web App's model settings, "
        f"or `penguin config model add --project-id {project_name} --provider {provider} "
        f"--model-id {model_id} --api-key <key>`), or point host_penguin_home / ADELIE_HOME "
        "and host_project_id at the data root and Project that have it."
    )
    try:
        data = tomllib.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise HostConfigError(f"No Adelie project config at {path}. {hint}") from None
    except tomllib.TOMLDecodeError as exc:
        raise HostConfigError(f"Cannot parse {path}: {exc}") from None
    models = data.get("models")
    for row in models if isinstance(models, list) else []:
        if isinstance(row, dict) and row.get("provider") == provider and row.get("model_id") == model_id:
            break
    else:
        raise HostConfigError(
            f"Model (provider={provider}, model_id={model_id}) is not configured in {path}. {hint}"
        )
    entry = dict(row)
    if require_key and _present(entry.get("api_key")) is None:
        raise HostConfigError(
            f"Model (provider={provider}, model_id={model_id}) in {path} has no stored "
            "api_key. Without one Adelie reads the provider's environment variable of its own "
            f"server process, which the task container does not have. {hint}"
        )
    return entry


def api_host(entry: dict[str, Any]) -> str:
    """The API host the entry's requests go to: its base_url's host, else the provider default."""
    base_url = entry.get("base_url")
    if isinstance(base_url, str) and base_url.strip():
        host = urlparse(base_url.strip()).hostname
        if not host:
            raise HostConfigError(f"Cannot read a host from the model's base_url {base_url!r}")
        return host
    provider = str(entry.get("provider", ""))
    if provider in PROVIDER_DEFAULT_HOSTS:
        return PROVIDER_DEFAULT_HOSTS[provider]
    raise HostConfigError(
        f"Model (provider={provider}, model_id={entry.get('model_id')}) has no base_url and "
        f"group {provider!r} has no known default endpoint; set the model's base URL."
    )
