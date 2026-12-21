#!/usr/bin/env python3
"""Secret + personal-identifier hygiene scanner for tracked files.

Fails (exit 1) when a tracked file contains something that looks like a real
credential or a personal Google Drive ID. Placeholders such as YOUR_..., EXAMPLE_...
and REDACTED are allowed.

Run: python scripts/scan_secrets.py
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

ALLOWLIST_MARKERS = ("YOUR_", "EXAMPLE_", "PLACEHOLDER", "REDACTED")
SKIP_SUFFIXES = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf", ".zip",
    ".gz", ".whl", ".pyc", ".exe", ".dll", ".so", ".dylib",
}

# (rule name, compiled regex)
RULES = [
    (
        "webhook_url",
        re.compile(
            r"https?://[^\s\"'<>]*/api/webhooks/[A-Za-z0-9_-]{6,}/[A-Za-z0-9_-]{10,}",
            re.IGNORECASE,
        ),
    ),
    ("discord_webhook", re.compile(r"https?://discord(?:app)?\.com/api/webhooks/\d+/[A-Za-z0-9_-]+", re.I)),
    ("github_token", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b")),
    ("github_fine_grained_pat", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b")),
    ("google_api_key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("aws_access_key_id", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("slack_token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}")),
    ("private_key_block", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    (
        "auth_header_literal",
        re.compile(r"(?:X-Bot-Token|X-Session-Token|Authorization)\s*[:=]\s*['\"][A-Za-z0-9._-]{16,}['\"]", re.I),
    ),
    (
        "bot_token_env_value",
        re.compile(r"\bSTOAT_BOT_TOKEN\s*=\s*[A-Za-z0-9._-]{16,}"),
    ),
    (
        "drive_folder_url",
        re.compile(r"drive\.google\.com/drive/(?:u/\d+/)?folders/([A-Za-z0-9_-]{20,})"),
    ),
    (
        "drive_file_url",
        re.compile(r"drive\.google\.com/file/d/([A-Za-z0-9_-]{20,})"),
    ),
    # Bare Google Drive folder IDs are ~33 chars and almost always start with "1".
    ("drive_folder_id_literal", re.compile(r"\b1[A-Za-z0-9_-]{32}\b")),
]


def is_placeholder(text: str) -> bool:
    return any(marker in text for marker in ALLOWLIST_MARKERS)


def tracked_files() -> list[str]:
    """Tracked files plus untracked-but-not-ignored files (same list in CI)."""
    try:
        output = subprocess.check_output(
            ["git", "ls-files", "--cached", "--others", "--exclude-standard"], text=True
        )
    except (OSError, subprocess.CalledProcessError) as exc:
        print(f"Could not list files: {exc}", file=sys.stderr)
        return []
    seen = set()
    files = []
    for line in output.splitlines():
        if line and line not in seen and Path(line).exists():
            seen.add(line)
            files.append(line)
    return files


def is_binary(path: Path) -> bool:
    try:
        with path.open("rb") as handle:
            chunk = handle.read(8000)
    except OSError:
        return True
    return b"\x00" in chunk


def scan_file(path: Path) -> list[tuple[int, str, str]]:
    findings: list[tuple[int, str, str]] = []
    if path.suffix.lower() in SKIP_SUFFIXES or is_binary(path):
        return findings

    name = path.name.lower()
    if (name == ".env" or (name.startswith(".env.") and name != ".env.example")):
        findings.append((0, "env_file_tracked", str(path)))
        return findings

    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return findings

    for line_no, line in enumerate(text.splitlines(), start=1):
        for rule_name, pattern in RULES:
            for match in pattern.finditer(line):
                matched = match.group(0)
                if is_placeholder(matched):
                    continue
                findings.append((line_no, rule_name, matched[:120]))
    return findings


def main() -> int:
    files = tracked_files()
    if not files:
        print("No tracked files found (is this a git repository?).", file=sys.stderr)
        return 1

    total = 0
    for relative in files:
        path = Path(relative)
        for line_no, rule, snippet in scan_file(path):
            total += 1
            location = f"{relative}:{line_no}" if line_no else relative
            print(f"SECRET MATCH [{rule}] {location}: {snippet}")

    if total:
        print(f"\nFAILED: {total} potential secret/personal-ID leak(s) found.")
        print("Move real values to Script Properties / GitHub Secrets and replace them with placeholders.")
        return 1

    print(f"Secret hygiene check passed: scanned {len(files)} tracked file(s), 0 leaks found.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
