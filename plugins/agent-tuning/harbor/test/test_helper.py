"""Run the in-container helper against a stub of Adelie's local HTTP API.

The route shapes are Adelie's (packages/server/src/http/routes): GET …/usage,
GET|PUT …/agents/<agent>/config with a `config.maxTurns` field, POST
/api/sessions/<id>/abort answering 202, and GET /api/sessions/<id> answering
`{ session: { status } }`.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HELPER = Path(__file__).resolve().parent.parent / "penguin_agent" / "helper.mjs"
TOKEN = "test-bearer-token"


class _Api(BaseHTTPRequestHandler):
    max_turns = 0

    def log_message(self, *args):  # keep the test output quiet
        pass

    def _json(self, status: int, body) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _authorized(self) -> bool:
        return self.headers.get("authorization") == f"Bearer {TOKEN}"

    def do_GET(self) -> None:
        if not self._authorized():
            self._json(401, {"error": "unauthorized"})
            return
        if self.path.endswith("/usage"):
            self._json(200, {"groups": []})
        elif self.path.endswith("/config"):
            self._json(200, {"config": {"maxTurns": type(self).max_turns}})
        elif self.path.endswith("/sessions/s1"):
            self._json(200, {"session": {"status": "idle"}})
        else:
            self._json(404, {"error": "not_found"})

    def do_PUT(self) -> None:
        if not self._authorized():
            self._json(401, {"error": "unauthorized"})
            return
        length = int(self.headers.get("content-length", "0"))
        body = json.loads(self.rfile.read(length) or b"{}")
        type(self).max_turns = body["config"]["maxTurns"]
        self._json(200, {"config": {"maxTurns": type(self).max_turns}})

    def do_POST(self) -> None:
        if not self._authorized():
            self._json(401, {"error": "unauthorized"})
            return
        if self.path.endswith("/abort"):
            self.send_response(202)
            self.end_headers()
        else:
            self._json(404, {"error": "not_found"})


def _run(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [shutil.which("node"), str(HELPER), *args], capture_output=True, text=True, timeout=20
    )


@unittest.skipUnless(shutil.which("node"), "Node required for helper tests")
class HelperTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), _Api)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / "server.lock").write_text(
            json.dumps({"pid": os.getpid(), "port": self.server.server_address[1], "startedAt": "now"})
        )
        (self.root / "api-token").write_text(f"{TOKEN}\n")

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_wait_project_set_max_turns_and_abort(self) -> None:
        r = _run("wait-project", str(self.root), "p", "5")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue(json.loads(r.stdout)["ok"])

        r = _run("set-max-turns", str(self.root), "p", "a", "7")
        self.assertEqual(r.returncode, 0, r.stderr)
        result = json.loads(r.stdout)
        self.assertEqual(result["requested"], 7)
        self.assertEqual(result["max_turns"], 7)
        self.assertEqual(result["put_status"], 200)

        r = _run("abort", str(self.root), "s1", "3")
        self.assertEqual(r.returncode, 0, r.stderr)
        abort = json.loads(r.stdout)
        self.assertTrue(abort["aborted"])
        self.assertEqual(abort["status"], "idle")

    def test_redact_and_outcome(self) -> None:
        config = self.root / ".project_config.toml"
        config.write_text('[[models]]\napi_key = "sk-secret-123456"\n')
        logs = self.root / "logs"
        logs.mkdir()
        (logs / "stderr.txt").write_text("key sk-secret-123456 leaked")

        r = _run("redact", str(config), str(logs))
        self.assertEqual(r.returncode, 0, r.stderr)
        result = json.loads(r.stdout)
        self.assertEqual(result["keys"], 1)
        self.assertEqual(result["files_redacted"], 1)
        self.assertNotIn("sk-secret-123456", (logs / "stderr.txt").read_text())
        self.assertIn("[REDACTED]", (logs / "stderr.txt").read_text())

        outcome = logs / "outcome.json"
        r = _run("outcome", str(outcome), '{"status":"completed"}')
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(json.loads(outcome.read_text())["status"], "completed")


if __name__ == "__main__":
    unittest.main()
