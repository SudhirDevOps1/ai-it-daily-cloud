# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

## [1.1.0] — 2026-12-22

### Added
- **Edition-level dedupe**: `POSTED_EDITION_KEYS` tracks announced editions; every edition gets one full announcement.
- **Short `🔄 Update` message** when a language or corrected PDF arrives after the edition was announced.
- **Freshness gate** (`MAX_EDITION_AGE_DAYS = 1`): stale editions are skipped instead of backfilled days later.
- **Delivery alerts** (`sendAlert_`): `[ALERT]` logs, optional email via new `ALERT_EMAIL` Script Property (`script.send_mail` scope), best-effort Stoat alert, 1-hour cooldown.
- **Missing-edition alert** when the expected Morning/Night edition is absent from Drive.
- **Script lock** (`LockService`) preventing overlapping runs from double-posting.
- **Windowed Drive scan** (`searchFiles` on last 4 days) with automatic full-scan fallback.
- **Test suites**: `tests/code_gs.test.js` (Node built-ins, stub Apps Script services) and `tests/test_publish_to_stoat.py` (stdlib `unittest` + local HTTP server).
- **Secret scanner** `scripts/scan_secrets.py` with expanded rules (self-hosted webhooks, GitHub/Google/AWS/Slack tokens, private keys, Drive folder/file IDs, tracked `.env`).
- **Docs**: `docs/ARCHITECTURE.md`, `docs/OPERATIONS.md`, `docs/TESTING.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, issue templates, `CODEOWNERS`, SVG banner, GitHub Pages landing site.
- **Live portal** (`site/index.html`): dark/light PDF reader portal with inline reader, live Drive archive (`Code.gs` `doGet` JSON feed), zero-secret runtime `config.json`, PWA icons/manifest/service worker, SEO/OG tags, `404.html`, sitemap and `editions.json` archive workflow.
- **Product tour & playground** (`site/about.html`): premium 19-section landing page with aurora background, accessible message-contract tabs, animated counters, interactive Stoat message playground and FAQ.
- **Pages pipeline**: [`deploy-pages.yml`](./.github/workflows/deploy-pages.yml) builds `_site/` with GitHub Environment config and deploys with SHA-pinned Pages actions; `update-edition.yml` maintains the static edition fallback.
- **Apps Script feed**: read-only `doGet` JSON endpoint for live Drive PDF listings plus `CATCHUP_MINUTE` safety triggers (~09:45 AM/PM IST).
- **Code polish**: Python `--edition` is case-insensitive; retry loop rebuilds each request; `.editorconfig` added.

### Changed
- Plain-HTTP webhook URLs are rejected in both Apps Script and Python; URL scheme validation added for PDF links.
- Python CLI validates `--date` as a real `YYYY-MM-DD` date and accepts `--edition` case-insensitively.
- Python retry loop rebuilds the HTTP request per attempt.
- Backup workflow validates inputs with a dry-run step, drops the unused `GDRIVE_FOLDER_ID` env, and runs in the `stoat-publish` environment.
- GitHub Actions are pinned to commit SHAs (Dependabot still updates them).
- Corrupt history JSON is preserved in `<KEY>_CORRUPT` instead of being discarded.
- `.gitignore` narrowed to explicit secret/file patterns.
- README and all `.md` docs rewritten for clarity and consistency.

### Fixed
- Personal Google Drive folder ID removed from `SETUP_GUIDE.md` and `.github/workflows/README.md`.
- Windows `UnicodeEncodeError` crash in `publish_to_stoat.py --dry-run` (cp1252 consoles).
- Impossible calendar dates in filenames were accepted.
- Legacy helper `upload_pdf_to_autumn()` is now covered by tests and accepts an injectable URL.

## [1.0.0] — 2026-12-21

### Added
- Initial public template: Google Apps Script delivery engine (`Code.gs`), Apps Script manifest, Gemini Cloud Schedule prompt, stdlib-only Python backup publisher, GitHub Actions CI + manual backup workflow, Dependabot, README, Hinglish setup guide, security policy, MIT license.
