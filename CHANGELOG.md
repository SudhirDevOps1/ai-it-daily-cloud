# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

## [1.2.4] – 2026-12-24

### Changed
- **Premium visual polish**: fluid `cubic-bezier` easing tokens, balanced heading wrapping, larger display type and section rhythm, pill-shaped section eyebrows, inset-highlight surfaces on cards/panels/buttons, animated press states, a fixed pointer-events-none film-grain overlay, refined scrollbars and deeper reveal motion. All motion stays on `transform`/`opacity` and respects reduced motion.
- **OpenGraph / social cards**: new 1200×630 brand cover (`site/og-cover.png`, source `docs/og-card.html`), rewritten `og:title`/`og:description`, `twitter:*` parity, `max-image-preview:large` robots hint, refreshed sitemap `lastmod`.
- Service worker cache bumped to `v8`.

## [1.2.3] – 2026-12-24

### Changed
- **Stoat announcement layout**: the full and update messages now separate the header, PDF links and a new `🌐 Website: https://sudhirdevops1.github.io/ai-it-daily-cloud/` footer with blank lines, so the channel post is easier to scan (same emoji contract lines and Drive links as before). Kept in exact parity across `Code.gs`, the Python backup publisher, the site previews and the playground.
- Service worker cache bumped to `v7`.

## [1.2.2] – 2026-12-24

### Fixed
- **Live feed diagnostics**: when the GAS `doGet` feed fails or returns `ok: false` (for example a missing `DRIVE_FOLDER_ID` Script Property), the reader now shows the real error message and the `0 Editions` badge switches to `Feed error` instead of claiming the archive is connected. GAS requests bypass the HTTP cache (`cache: "no-store"`) so a fixed deployment shows up on reload.
- Service worker cache bumped to `v6` so the updated reader script reaches returning visitors.

## [1.2.1] – 2026-12-23

### Fixed
- **Contrast & themes**: light-theme tokens (`--faint`, `--cyan`, `--emerald`, `--amber`, `--rose`, `--indigo`) and gradients darkened to meet WCAG AA; light-theme gradient buttons/badges/tabs/pills force white text; inactive pills inside the always-dark message preview keep dark-context colours; light-theme skip link uses white text; code token colours raised on dark blocks.
- **Accessibility**: footer column headings are real `<h3>`s; FAQ JSON-LD mirrors all 8 visible questions; filter pills, viewer tabs and playground edition buttons keep `aria-pressed` in sync; viewer Open/Download links expose `aria-disabled` until a PDF or folder exists; no heading levels are skipped; mobile menu button swaps Open/Close labels, traps focus while open and returns focus on Escape; `T` theme shortcut ignores editable ancestors.
- **Reliability**: runtime fetches use 6–12 s `AbortController` timeouts; `config.json` and `editions.json` payloads are validated and sanitised; browsers without `fetch` get a visible fallback instead of endless skeleton cards; the IST clock pauses while the tab is hidden; theme follows OS `prefers-color-scheme` changes until the user picks one.
- **Viewer & copy UX**: folder tab clears a stale PDF preview; fullscreen button syncs label/`aria-pressed` on `fullscreenchange` and reports blocked or unsupported fullscreen; viewer copy and message copy buttons show bounded label feedback and reset their timers on repeat clicks.
- **Layout**: zero horizontal overflow from 320 px to 1920 px — long URLs wrap in setup steps and fact cards, grid tracks use `minmax(0, 1fr)`, headers compact at ≤420 px, decorative hero glow is clipped via `html { overflow-x: clip }`.
- **CSS tidy-up**: duplicate responsive / motion / print blocks merged; all purple/violet references removed; print hides portal-only panels.

### Changed
- Service worker cache bumped to `v5` so existing visitors pick up the CSS/JS fixes immediately.

## [1.2.0] — 2026-12-22

### Changed
- **One unified site**: the live reader portal (`site/index.html`) and the product tour/playground (`site/about.html`) merged into a single premium page — shared `site/assets/styles.css` + `site/assets/app.js`, unified theme storage on the `aiit-theme` key (legacy `ai_it_daily_theme` migrated), and a refreshed token set (cyan/indigo accents, serif display headings, no purple).
- `site/about.html` is now an instant redirect to `./` (query/hash preserved), so every existing tour link keeps working.
- The portal reader markup was folded into the tour design system: search, Morning/Night filter pills, edition cards, inline PDF viewer, Drive folder tab, wide reader (cinema) mode, copy link and fullscreen — with arrow-glyph buttons replaced by inline SVG icons.
- `#architecture` now combines the delivery flow, the 4-stage cloud pipeline and the two architecture diagram cards; the old divergent emoji-free Stoat preview was replaced by a `Code.gs`-parity delivery preview in `#messages` (the emoji message contract is preserved exactly).
- `site/sitemap.xml` drops the redirecting `about.html` URL; `site.webmanifest` shortcut now opens `./#playground` and its colors match the new `#05090f` background; service worker cache bumped to `v4` with the architecture diagrams precached; `404.html` tour link retargeted to `./#features`.

### Added
- Live KPI strip: IST clock, next-edition countdown, daily-edition and language counters.
- Morning/Night delivery preview toggle rendering the exact full-announcement format posted by `Code.gs`.
- PWA install button in the unified header.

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
