# Testing Guide

> Zero-dependency test suite for both runtimes: Node built-ins for `Code.gs`, Python stdlib `unittest` for the publisher, plus a tracked-file secret scanner. CI runs everything on every push and pull request.

## Quick run

```bash
# 1) Google Apps Script behaviour tests (23 tests)
node --test tests/code_gs.test.js

# 2) Python unit + local-HTTP tests
python -m unittest discover -s tests -p "test_*.py" -v

# 3) Leaked secret / personal-ID scan
python scripts/scan_secrets.py

# 4) Syntax checks
python -m py_compile scripts/publish_to_stoat.py scripts/scan_secrets.py
node -e "const fs=require('fs'),vm=require('vm');new vm.Script(fs.readFileSync('Code.gs','utf8'));console.log('Code.gs syntax OK')"
node -e "JSON.parse(require('fs').readFileSync('appsscript.json','utf8'));console.log('appsscript.json valid JSON')"
```

Requirements: **Node 18+** (CI uses 22) and **Python 3.12** (3.10+ works). No `pip install`, no `npm install`.

## How `Code.gs` is tested without Google

`tests/code_gs.test.js` loads the real `Code.gs` into a Node `vm` sandbox and stubs the Apps Script services:

| Apps Script service | Stub behaviour |
| :--- | :--- |
| `DriveApp` | In-memory files; `searchFiles()` and `getFilesByType()` iterators; can simulate search failure / empty result |
| `PropertiesService` | `Map`-backed script properties |
| `UrlFetchApp` | Queued HTTP responses (status, body, headers) and a request log |
| `Utilities` | `sleep()` recorder and timezone-aware `formatDate()` (via `Intl`) |
| `LockService` | Configurable lock availability |
| `MailApp` | Email recorder |
| `ScriptApp` | No-op trigger builder |
| `Logger` | Log line recorder with `%s` formatting |

Because `Code.gs` is executed as-is, the tests exercise the real grouping, state, alerting and retry code — not a copy.

### Covered scenarios

- Happy path: Hindi + English announced once, both IDs and edition key stored
- Idempotent re-run (no duplicates)
- Late English upload → short `🔄 Update` message, not a second full announcement
- Stale edition skipped; yesterday's edition still allowed
- Retry on 5xx with backoff; `Retry-After` honoured on 429
- Permanent 4xx failure: history untouched, alert raised; alert cooldown; email alert
- Webhook redaction in logs
- Legacy single PDF once-only
- Trashed files ignored; newest duplicate wins
- Morning announced before Night
- Impossible dates (`2026-02-31`) skipped
- Busy lock skips the run
- Missing expected edition alert
- Drive search failure / empty result → full-scan fallback
- Non-https webhook rejected
- Corrupt history JSON backed up to `_CORRUPT`
- History lists trimmed to the configured maximum
- `testLatestPdf()` leaves history untouched

## Python tests

`tests/test_publish_to_stoat.py` uses `unittest` plus a local `ThreadingHTTPServer` stub (`127.0.0.1`, random port) — no real network calls.

Covered:

- Message formatting (Morning/Night, both languages, single language, legacy)
- Date validation (`iso_date`), case-insensitive edition, URL validation
- Secret redaction
- Webhook retries: 500 → 200 with 2s backoff; `Retry-After: 3`; 4xx fail-fast; network-error retries
- Autumn upload helper: missing file, multipart structure + `X-Bot-Token` header, error redaction
- CLI: UTF-8 emoji dry-run (Windows cp1252 regression), invalid date, invalid URL, non-https webhook

Total: **23 Node behaviour tests + 20 Python tests = 43 automated tests**.

## CI pipeline (`.github/workflows/ci-validate.yml`)

| Step | What it proves |
| :--- | :--- |
| `py_compile` | Python syntax for publisher + scanner |
| Python unit tests | Publisher logic and retry/validation behaviour |
| `Code.gs` syntax + manifest JSON | Apps Script parses; manifest is valid JSON |
| `node --test tests/code_gs.test.js` | Delivery engine behaviour |
| Dry-run formatter | Morning + Night messages render correctly |
| `scan_secrets.py` | No real webhook URL, API key, private key, token, tracked `.env`, or personal Drive folder/file ID |

## Adding tests

- **Delivery behaviour change →** add a case in `tests/code_gs.test.js` using `makeEnv({ files: [...], fetchQueue: [...] })` and the `pdf()` helper.
- **Publisher change →** add a `unittest.TestCase` in `tests/test_publish_to_stoat.py`; use `StubServer` for any HTTP behaviour.
- **New secret pattern →** add a `(name, regex)` rule in `scripts/scan_secrets.py`; placeholders containing `YOUR_`, `EXAMPLE_`, `PLACEHOLDER` or `REDACTED` are allowlisted.

## Manual verification (real cloud)

Automated tests use stubs; do this once after setup or a manifest change:

1. Apps Script editor → run **`testLatestPdf`** → approve permissions → confirm the message arrives in Stoat and the log shows `HTTP 200`.
2. Run **`listDrivePdfsStatus`** → confirm expected `[NEW]` / `[POSTED]` / `[ANNOUNCED]` markers.
3. Run **`setupTriggers`** → verify two daily triggers exist.
4. Backup workflow: run with `dry_run: true` (preview only), then once with `dry_run: false` after setting `STOAT_WEBHOOK_URL`.
