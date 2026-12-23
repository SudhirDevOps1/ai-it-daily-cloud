#!/usr/bin/env python3
"""
Optional GitHub Actions / Cloud Backup Publisher for AI & IT DAILY -> Stoat.

Uses ONLY Python standard library (zero pip dependencies).
Secrets are read strictly from environment variables:
  - STOAT_WEBHOOK_URL (required for webhook delivery)
  - STOAT_BOT_TOKEN   (optional future secret for direct Autumn CDN PDF uploads)

NO local scheduling is performed by this script.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Optional

STOAT_AUTUMN_URL = "https://cdn.stoatusercontent.com/attachments"
WEBSITE_URL = "https://sudhirdevops1.github.io/ai-it-daily-cloud/"
MAX_RETRIES = 3
RETRY_BASE_DELAY_S = 2.0


def ensure_utf8_stdio() -> None:
    """Make emoji output safe on Windows (cp1252) consoles and pipes."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure is None:
            continue
        try:
            reconfigure(encoding="utf-8", errors="replace")
        except (ValueError, OSError):
            pass


def iso_date(value: str) -> str:
    """argparse type: accept only real YYYY-MM-DD dates."""
    try:
        dt.date.fromisoformat(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError(
            f"invalid date {value!r}; expected a real YYYY-MM-DD date (e.g. 2026-12-21)"
        ) from exc
    return value


def edition_name(value: str) -> str:
    """argparse type: accept Morning/Night in any capitalization."""
    cleaned = value.strip().capitalize()
    if cleaned not in ("Morning", "Night"):
        raise argparse.ArgumentTypeError(
            f"invalid edition {value!r}; expected Morning or Night"
        )
    return cleaned


def validate_url(value: str, label: str, require_https: bool = True) -> str:
    """Reject empty/non-http(s) URLs, and plain http when https is required."""
    url = (value or "").strip()
    if not url:
        raise ValueError(f"{label} is empty")
    lowered = url.lower()
    if not (lowered.startswith("https://") or lowered.startswith("http://")):
        raise ValueError(f"{label} must start with http:// or https://")
    if require_https and not lowered.startswith("https://"):
        raise ValueError(f"{label} must use https:// (refusing to send over plain HTTP)")
    return url


def redact_secrets(text: str, *secrets: Optional[str]) -> str:
    """Remove webhook URLs and token-like strings from logs/error output."""
    safe = str(text or "")
    for secret in secrets:
        if secret:
            safe = safe.replace(secret, "[REDACTED]")
    safe = re.sub(
        r"https?://[^\s\"'<>]*webhooks/[^\s\"'<>]*",
        "[REDACTED_WEBHOOK_URL]",
        safe,
        flags=re.IGNORECASE,
    )
    safe = re.sub(
        r"(x-bot-token|x-session-token|authorization)\s*[:=]\s*[^\s,;]+",
        r"\1: [REDACTED]",
        safe,
        flags=re.IGNORECASE,
    )
    return safe


def format_display_date(date_str: str) -> str:
    """Convert YYYY-MM-DD to '21 Dec 2026'."""
    try:
        parsed = dt.date.fromisoformat(date_str)
        return parsed.strftime("%d %b %Y")
    except ValueError:
        return date_str


def build_message(
    edition: str,
    date_str: str,
    hindi_url: Optional[str] = None,
    english_url: Optional[str] = None,
    legacy_url: Optional[str] = None,
) -> str:
    """Build the standardized AI & IT DAILY Stoat announcement."""
    display_date = format_display_date(date_str)
    is_morning = edition.lower() == "morning"
    lines = ["📰 AI & IT DAILY"]

    if is_morning:
        lines.append(f"Morning Edition | {display_date} | 09:00 AM IST")
        if hindi_url and english_url:
            lines.append("Today's technology newspaper is ready in Hindi & English!")
        else:
            lines.append("Today's technology newspaper is ready!")
        lines.append(
            "🌍 Global Tech | 🤖 AI | 🇮🇳 India | 📍 Bihar | 💻 Developer News | 🎯 Jobs"
        )
    else:
        lines.append(f"Night Edition | {display_date} | 09:00 PM IST")
        if hindi_url and english_url:
            lines.append(
                "Today's evening technology intelligence report is ready in Hindi & English!"
            )
        else:
            lines.append("Today's evening technology intelligence report is ready!")
        lines.append(
            "Fresh research, AI developments, Bihar updates, verified opportunities & developer news."
        )

    pdf_lines = []
    if hindi_url:
        pdf_lines.append(f"🇮🇳 Hindi PDF: {hindi_url}")
    if english_url:
        pdf_lines.append(f"🇬🇧 English PDF: {english_url}")
    if not hindi_url and not english_url and legacy_url:
        pdf_lines.append(f"📄 PDF: {legacy_url}")
    if pdf_lines:
        lines.append("")
        lines.extend(pdf_lines)

    lines.append("")
    lines.append(f"🌐 Website: {WEBSITE_URL}")

    return "\n".join(lines)


def post_webhook_json(webhook_url: str, content: str) -> int:
    """POST JSON payload to Stoat webhook with retry on 429/5xx."""
    payload = json.dumps({"content": content}).encode("utf-8")

    last_error = "Unknown error"
    for attempt in range(1, MAX_RETRIES + 1):
        req = urllib.request.Request(
            webhook_url,
            data=payload,
            headers={"Content-Type": "application/json", "User-Agent": "AI-IT-Daily-Cloud/1.0"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                status = resp.getcode()
                if 200 <= status < 300:
                    return status
                last_error = f"HTTP {status}"
        except urllib.error.HTTPError as err:
            status = err.code
            body = redact_secrets(err.read().decode("utf-8", errors="replace")[:300], webhook_url)
            last_error = f"HTTP {status}: {body}"
            is_transient = status == 429 or 500 <= status < 600
            if not is_transient or attempt == MAX_RETRIES:
                raise RuntimeError(last_error) from None

            retry_after = err.headers.get("Retry-After")
            if retry_after and retry_after.isdigit() and 0 < int(retry_after) <= 30:
                delay = float(retry_after)
            else:
                delay = RETRY_BASE_DELAY_S * (2 ** (attempt - 1))
            print(
                f"Transient {last_error} (attempt {attempt}/{MAX_RETRIES}). Retrying in {delay:.1f}s...",
                file=sys.stderr,
            )
            time.sleep(delay)
        except urllib.error.URLError as err:
            last_error = redact_secrets(str(err.reason), webhook_url)
            if attempt == MAX_RETRIES:
                raise RuntimeError(f"Network error: {last_error}") from None
            delay = RETRY_BASE_DELAY_S * (2 ** (attempt - 1))
            print(
                f"Network error (attempt {attempt}/{MAX_RETRIES}): {last_error}. Retrying in {delay:.1f}s...",
                file=sys.stderr,
            )
            time.sleep(delay)

    raise RuntimeError(last_error)


def upload_pdf_to_autumn(
    pdf_path: Path, bot_token: str, url: str = STOAT_AUTUMN_URL
) -> str:
    """
    Optional future helper: upload a PDF to Stoat's Autumn CDN (`/attachments`)
    using STOAT_BOT_TOKEN (X-Bot-Token header). Returns the attachment ID.

    NOTE: Unauthenticated uploads fail with HTTP 401. Do not use without a valid
    STOAT_BOT_TOKEN stored in GitHub Secrets. `url` is injectable for tests.
    """
    if not pdf_path.is_file():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")

    boundary = f"----AIITDailyBoundary{int(time.time() * 1000)}"
    file_bytes = pdf_path.read_bytes()
    filename = pdf_path.name

    parts = [
        f"--{boundary}\r\n".encode("utf-8"),
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'.encode("utf-8"),
        b"Content-Type: application/pdf\r\n\r\n",
        file_bytes,
        f"\r\n--{boundary}--\r\n".encode("utf-8"),
    ]
    body = b"".join(parts)

    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "X-Bot-Token": bot_token,
            "User-Agent": "AI-IT-Daily-Cloud/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            attachment_id = data.get("id")
            if not attachment_id:
                raise RuntimeError("Autumn response did not include an attachment 'id'.")
            return str(attachment_id)
    except urllib.error.HTTPError as err:
        err_body = redact_secrets(err.read().decode("utf-8", errors="replace")[:300], bot_token)
        raise RuntimeError(f"Autumn upload failed (HTTP {err.code}): {err_body}") from None


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Publish an AI & IT DAILY edition announcement to Stoat."
    )
    parser.add_argument(
        "--edition",
        required=True,
        type=edition_name,
        choices=["Morning", "Night"],
        help="Edition to announce (case-insensitive)",
    )
    parser.add_argument(
        "--date",
        required=True,
        type=iso_date,
        help="Edition date in YYYY-MM-DD format (validated as a real date)",
    )
    parser.add_argument("--hindi-url", default=None, help="Google Drive URL for Hindi PDF")
    parser.add_argument("--english-url", default=None, help="Google Drive URL for English PDF")
    parser.add_argument("--legacy-url", default=None, help="Fallback single PDF Drive URL")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print the formatted message without sending it to Stoat.",
    )
    return parser.parse_args()


def main() -> int:
    ensure_utf8_stdio()
    args = parse_args()
    if not (args.hindi_url or args.english_url or args.legacy_url):
        print("Error: Provide at least one of --hindi-url, --english-url, or --legacy-url.", file=sys.stderr)
        return 2

    try:
        hindi_url = validate_url(args.hindi_url, "--hindi-url", require_https=False) if args.hindi_url else None
        english_url = validate_url(args.english_url, "--english-url", require_https=False) if args.english_url else None
        legacy_url = validate_url(args.legacy_url, "--legacy-url", require_https=False) if args.legacy_url else None
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    message = build_message(
        edition=args.edition,
        date_str=args.date,
        hindi_url=hindi_url,
        english_url=english_url,
        legacy_url=legacy_url,
    )

    if args.dry_run:
        print("=== DRY RUN (not sent) ===")
        print(message)
        return 0

    webhook_url = os.environ.get("STOAT_WEBHOOK_URL", "").strip()
    if not webhook_url:
        print("Error: STOAT_WEBHOOK_URL environment variable is not set.", file=sys.stderr)
        return 2
    try:
        webhook_url = validate_url(webhook_url, "STOAT_WEBHOOK_URL", require_https=True)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    try:
        status = post_webhook_json(webhook_url, message)
        print(f"Published {args.date} {args.edition} to Stoat (HTTP {status}).")
        return 0
    except Exception as exc:  # noqa: BLE001
        bot_token = os.environ.get("STOAT_BOT_TOKEN", "").strip() or None
        print(f"Error: {redact_secrets(str(exc), webhook_url, bot_token)}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
