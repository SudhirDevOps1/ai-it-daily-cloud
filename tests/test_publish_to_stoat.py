"""Unit + local-HTTP tests for scripts/publish_to_stoat.py (stdlib only).

Run: python -m unittest discover -s tests -p "test_*.py" -v
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "publish_to_stoat.py"
sys.path.insert(0, str(ROOT / "scripts"))

import publish_to_stoat as pub  # noqa: E402


class _Handler(BaseHTTPRequestHandler):
    def do_POST(self):  # noqa: N802
        length = int(self.headers.get("Content-Length", 0) or 0)
        body = self.rfile.read(length)
        self.server.requests.append(
            {
                "path": self.path,
                "headers": {k.lower(): v for k, v in self.headers.items()},
                "body": body,
            }
        )
        if self.server.responses:
            status, payload, headers = self.server.responses.pop(0)
        else:
            status, payload, headers = (200, b"{}", {})
        self.send_response(status)
        for key, value in headers.items():
            self.send_header(key, value)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, fmt, *args):  # silence test output
        return


class StubServer:
    """Tiny local HTTP server that records POSTs and replays queued responses."""

    def __enter__(self) -> "StubServer":
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        self.httpd.responses = []
        self.httpd.requests = []
        self.thread = threading.Thread(
            target=self.httpd.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True
        )
        self.thread.start()
        return self

    @property
    def base_url(self) -> str:
        host, port = self.httpd.server_address[:2]
        return f"http://{host}:{port}"

    def queue(self, status: int, payload: bytes = b"", headers: dict | None = None) -> None:
        self.httpd.responses.append((status, payload, headers or {}))

    @property
    def requests(self) -> list:
        return self.httpd.requests

    def __exit__(self, *exc) -> None:
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=5)


def run_cli(*args: str, env: dict | None = None) -> subprocess.CompletedProcess:
    full_env = dict(os.environ)
    full_env.pop("STOAT_WEBHOOK_URL", None)
    if env:
        full_env.update(env)
    return subprocess.run(
        [sys.executable, str(SCRIPT), *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        env=full_env,
        timeout=30,
    )


class MessageTests(unittest.TestCase):
    def test_morning_both_languages(self):
        message = pub.build_message(
            "Morning", "2026-12-21", "https://drive.google.com/file/d/H/view", "https://drive.google.com/file/d/E/view"
        )
        self.assertIn("📰 AI & IT DAILY", message)
        self.assertIn("Morning Edition | 21 Dec 2026 | 09:00 AM IST", message)
        self.assertIn("Hindi & English", message)
        self.assertIn("Hindi PDF: https://drive.google.com/file/d/H/view", message)
        self.assertIn("English PDF: https://drive.google.com/file/d/E/view", message)
        self.assertIn("🌐 Website: https://sudhirdevops1.github.io/ai-it-daily-cloud/", message)

    def test_night_single_language(self):
        message = pub.build_message("Night", "2026-12-21", hindi_url="https://drive.google.com/file/d/H/view")
        self.assertIn("Night Edition | 21 Dec 2026", message)
        self.assertNotIn("Hindi & English", message)
        self.assertIn("Hindi PDF", message)

    def test_legacy_only(self):
        message = pub.build_message("Morning", "2026-12-21", legacy_url="https://drive.google.com/file/d/L/view")
        self.assertIn("📄 PDF: https://drive.google.com/file/d/L/view", message)
        self.assertNotIn("Hindi PDF", message)

    def test_format_display_date(self):
        self.assertEqual(pub.format_display_date("2026-12-21"), "21 Dec 2026")
        self.assertEqual(pub.format_display_date("not-a-date"), "not-a-date")


class InputValidationTests(unittest.TestCase):
    def test_iso_date_accepts_real_date(self):
        self.assertEqual(pub.iso_date("2026-12-21"), "2026-12-21")

    def test_iso_date_rejects_garbage_and_impossible_dates(self):
        for bad in ("not-a-date", "2026-02-31", "2026-13-01", "21-12-2026", ""):
            with self.assertRaises(argparse.ArgumentTypeError):
                pub.iso_date(bad)

    def test_edition_name_is_case_insensitive(self):
        self.assertEqual(pub.edition_name(" morning "), "Morning")
        self.assertEqual(pub.edition_name("NIGHT"), "Night")
        with self.assertRaises(argparse.ArgumentTypeError):
            pub.edition_name("evening")

    def test_validate_url(self):
        self.assertEqual(pub.validate_url(" https://x.test/a ", "u"), "https://x.test/a")
        with self.assertRaises(ValueError):
            pub.validate_url("ftp://x.test", "u")
        with self.assertRaises(ValueError):
            pub.validate_url("http://x.test", "u", require_https=True)
        with self.assertRaises(ValueError):
            pub.validate_url("", "u")


class RedactionTests(unittest.TestCase):
    def test_redact_known_secret_and_webhook_pattern(self):
        text = "failed https://stoat.chat/api/webhooks/ABC/TOKEN123 and X-Bot-Token: supersecrettoken"
        redacted = pub.redact_secrets(text, "supersecrettoken")
        self.assertNotIn("TOKEN123", redacted)
        self.assertNotIn("supersecrettoken", redacted)
        self.assertIn("[REDACTED_WEBHOOK_URL]", redacted)


class WebhookTests(unittest.TestCase):
    def test_retries_on_5xx_then_succeeds(self):
        with StubServer() as server:
            server.queue(500, b"boom")
            server.queue(200, b"{}")
            with mock.patch.object(pub.time, "sleep") as sleep:
                status = pub.post_webhook_json(server.base_url + "/hook", "hello")
            self.assertEqual(status, 200)
            self.assertEqual(len(server.requests), 2)
            sleep.assert_called_once_with(2.0)
            self.assertEqual(json.loads(server.requests[0]["body"]), {"content": "hello"})

    def test_honours_retry_after_header(self):
        with StubServer() as server:
            server.queue(429, b"slow", {"Retry-After": "3"})
            server.queue(200, b"{}")
            with mock.patch.object(pub.time, "sleep") as sleep:
                status = pub.post_webhook_json(server.base_url + "/hook", "hello")
            self.assertEqual(status, 200)
            sleep.assert_called_once_with(3.0)

    def test_non_transient_error_fails_fast(self):
        with StubServer() as server:
            server.queue(400, b"bad request")
            with mock.patch.object(pub.time, "sleep") as sleep:
                with self.assertRaises(RuntimeError) as ctx:
                    pub.post_webhook_json(server.base_url + "/hook", "hello")
            self.assertEqual(len(server.requests), 1)
            sleep.assert_not_called()
            self.assertIn("HTTP 400", str(ctx.exception))

    def test_network_error_retries_then_raises(self):
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        unused_port = sock.getsockname()[1]
        sock.close()
        url = f"http://127.0.0.1:{unused_port}/hook"
        with mock.patch.object(pub.time, "sleep") as sleep:
            with self.assertRaises(RuntimeError) as ctx:
                pub.post_webhook_json(url, "hello")
        self.assertEqual(sleep.call_count, 2)
        self.assertIn("Network error", str(ctx.exception))


class AutumnUploadTests(unittest.TestCase):
    def test_missing_file_raises(self):
        with self.assertRaises(FileNotFoundError):
            pub.upload_pdf_to_autumn(Path("/definitely/not/here.pdf"), "token")

    def test_multipart_upload_success(self):
        with StubServer() as server, tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "AI_IT_DAILY_2026-12-21_Morning_Hindi.pdf"
            pdf.write_bytes(b"%PDF-1.4 hello")
            server.queue(200, b'{"id": "att_123"}')
            attachment_id = pub.upload_pdf_to_autumn(pdf, "bot-secret", url=server.base_url + "/attachments")

            self.assertEqual(attachment_id, "att_123")
            request = server.requests[0]
            self.assertEqual(request["headers"]["x-bot-token"], "bot-secret")
            self.assertIn("multipart/form-data; boundary=", request["headers"]["content-type"])
            self.assertIn(b'filename="AI_IT_DAILY_2026-12-21_Morning_Hindi.pdf"', request["body"])
            self.assertIn(b"%PDF-1.4 hello", request["body"])

    def test_upload_error_redacts_token(self):
        with StubServer() as server, tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "a.pdf"
            pdf.write_bytes(b"%PDF")
            server.queue(401, b"bad token bot-secret")
            with self.assertRaises(RuntimeError) as ctx:
                pub.upload_pdf_to_autumn(pdf, "bot-secret", url=server.base_url + "/attachments")
            self.assertNotIn("bot-secret", str(ctx.exception))


class CliTests(unittest.TestCase):
    def test_dry_run_outputs_emoji_without_crashing(self):
        # Regression test: this used to raise UnicodeEncodeError on Windows cp1252.
        result = run_cli(
            "--edition", "Morning",
            "--date", "2026-12-21",
            "--hindi-url", "https://drive.google.com/file/d/H/view",
            "--english-url", "https://drive.google.com/file/d/E/view",
            "--dry-run",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("📰 AI & IT DAILY", result.stdout)
        self.assertIn("Hindi PDF", result.stdout)

    def test_invalid_date_rejected(self):
        result = run_cli(
            "--edition", "Morning",
            "--date", "2026-02-31",
            "--hindi-url", "https://drive.google.com/file/d/H/view",
            "--dry-run",
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("invalid date", result.stderr)

    def test_invalid_url_rejected(self):
        result = run_cli(
            "--edition", "Morning",
            "--date", "2026-12-21",
            "--hindi-url", "javascript:alert(1)",
            "--dry-run",
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("must start with http", result.stderr)

    def test_non_https_webhook_rejected(self):
        result = run_cli(
            "--edition", "Morning",
            "--date", "2026-12-21",
            "--hindi-url", "https://drive.google.com/file/d/H/view",
            env={"STOAT_WEBHOOK_URL": "http://stoat.chat/api/webhooks/a/b"},
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("https://", result.stderr)


if __name__ == "__main__":
    unittest.main()
