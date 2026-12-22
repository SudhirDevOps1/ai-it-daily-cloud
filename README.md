<div align="center">

<img src="docs/assets/banner.svg" alt="AI & IT DAILY — cloud-native, dual-language technology newspaper automation" width="100%" />

# AI & IT DAILY

**A 100% cloud-native, zero-secret template that researches, fact-checks, writes, prints and delivers a twice-daily Hindi + English technology newspaper — while your PC stays off.**

[![Live Portal](https://img.shields.io/badge/GitHub%20Pages-live%20portal-3B82F6.svg)](https://sudhirdevops1.github.io/ai-it-daily-cloud/)
[![CI — Validate Scripts & Secret Hygiene](https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/ci-validate.yml/badge.svg)](https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/ci-validate.yml)
[![Deploy GitHub Pages](https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/deploy-pages.yml)
[![Release](https://img.shields.io/badge/release-v1.1.0-6366F1.svg)](./CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-22D3EE.svg)](./LICENSE)
[![100% Cloud](https://img.shields.io/badge/hosting-100%25%20cloud-34D399.svg)](#-architecture)
[![Zero Secrets](https://img.shields.io/badge/secrets-script%20properties%20%26%20env-FBBF24.svg)](./SECURITY.md)
[![Tests](https://img.shields.io/badge/tests-43%20passing-10B981.svg)](./docs/TESTING.md)
[![Python 3.12](https://img.shields.io/badge/python-3.12-3776AB.svg?logo=python&logoColor=white)](./scripts/publish_to_stoat.py)
[![Node 22](https://img.shields.io/badge/node-22-339933.svg?logo=node.js&logoColor=white)](./tests/code_gs.test.js)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-EC4899.svg)](./CONTRIBUTING.md)
[![Code of Conduct](https://img.shields.io/badge/contributor%20covenant-2.1-8B5CF6.svg)](./CODE_OF_CONDUCT.md)

[**Live Portal & Tour**](https://sudhirdevops1.github.io/ai-it-daily-cloud/) · [**PDF Reader**](https://sudhirdevops1.github.io/ai-it-daily-cloud/#reader) · [**Playground**](https://sudhirdevops1.github.io/ai-it-daily-cloud/#playground) · [**Quick Start**](#-quick-start) · [**Architecture**](#-architecture) · [**Docs**](#-documentation) · [**Operations**](./docs/OPERATIONS.md) · [**Testing**](./docs/TESTING.md) · [**Security**](./SECURITY.md)

</div>

---

**AI & IT DAILY** is a twice-daily (**09:00 AM** & **09:00 PM IST**), fact-checked **Hindi & English A4 PDF technology newspaper** published by **Sudhir Kumar** (`@SudhirDevOps1`) for Indian students, BCA learners, developers and job seekers — running **100% in the cloud** with zero local cron jobs and zero credentials in git.

---

## 📋 Table of contents

1. [Why this template](#-why-this-template)
2. [Architecture](#-architecture)
3. [Quick Start](#-quick-start)
4. [Configuration reference](#-configuration-reference)
5. [PDF naming contract](#-pdf-naming-contract)
6. [The 10-page newspaper](#-the-10-page-newspaper-both-pdfs)
7. [Verified Stoat API facts](#-verified-stoat-revolt-api-0166-facts)
8. [Testing & quality gates](#-testing--quality-gates)
9. [Live portal & product tour](#-live-portal--product-tour-one-page)
10. [Documentation](#-documentation)
11. [Security](#-security)
12. [Troubleshooting](#-troubleshooting)
13. [Project structure](#-project-structure)
14. [Contributing & license](#-contributing--license)

---

## ✨ Why this template

| | |
| :--- | :--- |
| ☁️ **100% cloud** | Gemini Cloud Schedules do the research and PDF generation; Google Apps Script does the delivery and JSON feed; GitHub Actions does CI and Pages. No local cron, no always-on machine, no server. |
| 💰 **Zero cost** | Runs entirely on free tiers: Gemini schedules, Google Drive, Apps Script triggers, GitHub Actions and GitHub Pages. |
| 🔐 **Zero secrets in code** | Webhook URL, folder ID, feed URL and alert email live only in Script Properties / GitHub Secrets & Environment variables. Every log and error is redacted. CI fails on leaked secrets or personal Drive IDs. |
| 🌐 **Bilingual by design** | Two A4 PDFs per edition (Hindi + English), with graceful legacy single-PDF support. |
| 🛡️ **Anti-spam delivery** | One full announcement per edition, compact `🔄 Update` for late PDFs, freshness gate, script lock, windowed Drive scan and safe catch-up triggers. |
| 🔔 **No silent failures** | `[ALERT]` logs, optional email (`ALERT_EMAIL`), and a best-effort Stoat alert when delivery fails or an edition is missing. |
| 🧪 **Actually tested** | 23 behaviour tests run the real `Code.gs` in a stubbed Apps Script sandbox; 20 Python tests cover retries, validation, redaction, multipart upload and the CLI. |
| 🧩 **Fork-friendly** | Copy-paste setup in 5 minutes. One `GEMINI_SCHEDULE_PROMPT.md`, one `Code.gs`, zero dependencies. |

> **New in v1.1.0** — edition-level dedupe, delivery alerts, freshness gate, script lock, windowed Drive scan, 43 automated tests, CI secret scanner, hardened docs, a live GitHub Pages portal (inline PDF reader, PWA, Drive auto-feed) and a premium product-tour page with an interactive playground. See [CHANGELOG.md](./CHANGELOG.md).

---

## 🏗 Architecture

```mermaid
flowchart LR
    A["Gemini Cloud Schedules<br/>09:00 AM & 09:00 PM IST"] --> B["Fresh live research<br/>+ fact-checking"]
    B --> C["Dual A4 PDFs<br/>Hindi + English"]
    C --> D["Google Drive folder<br/>GDRIVE_FOLDER_ID"]
    D --> E["Google Apps Script · Code.gs<br/>~09:20 AM & ~09:20 PM IST"]
    E --> F["Stoat channel<br/>STOAT_WEBHOOK_URL"]
    E -. "failure / missing edition" .-> G["Alert: log · email · Stoat"]
    D -. "doGet read-only JSON feed" .-> H["GitHub Pages portal<br/>inline PDF reader · PWA"]
    GH["GitHub Environment: github-pages<br/>DRIVE_FOLDER_ID · GAS_FEED_URL"] --> I["GitHub Actions<br/>deploy-pages.yml"]
    I --> H
```

![AI & IT DAILY 100% Cloud Ecosystem Architecture](./docs/images/ecosystem-architecture.png)

| Layer | Runtime | Schedule (IST) | Responsibility |
| :--- | :--- | :--- | :--- |
| **Research & Publishing** | Gemini Cloud Schedules | `09:00 AM` & `09:00 PM` | Live web research, fact-checking, writing, Hindi + English PDFs, Drive upload |
| **Delivery Engine** | Google Apps Script (`Code.gs`) | `~09:20 AM` & `~09:20 PM` (+ catch-up `~09:45`) | Detect new PDFs, apply anti-spam rules, post clickable links to Stoat |
| **Live Feed** | Apps Script Web App (`doGet`) | On page load | Read-only JSON feed of Drive PDFs for the portal (`GAS_FEED_URL`) |
| **Backup Publisher** | GitHub Actions | Manual (`workflow_dispatch`) | Catch-up / re-publish announcements via `scripts/publish_to_stoat.py` |
| **Quality Gates** | GitHub Actions | Push / PR | Syntax, 43 tests, dry-run formatting, secret & personal-ID scan |
| **Live Portal & Landing** | GitHub Pages | Push to `main` (`site/**`) | Deploys the portal + product tour in `site/` via `deploy-pages.yml` |

> Deep dive: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — data flow, state model, message contracts, failure matrix, security boundaries. End-to-end ecosystem: [docs/ECOSYSTEM_WORKFLOW.md](./docs/ECOSYSTEM_WORKFLOW.md).

### How it works (daily timeline)

| Time (IST) | Step | What happens |
| :--- | :--- | :--- |
| `09:00` | Research & write | Gemini Cloud Schedule researches, fact-checks, writes the 10-page paper and uploads Hindi + English PDFs to Drive. |
| `~09:20` | Announce Morning | Apps Script scans recent Drive PDFs, applies dedupe and freshness rules, posts one full announcement to Stoat. |
| `~09:45` | Catch-up Morning | Safety trigger retries; if the PDFs finished late, it still publishes once (dedupe keeps it spam-free). |
| `21:00` | Research & write | The evening schedule repeats the pipeline with evening focus and creates a new Night edition pair. |
| `~21:20` | Announce Night | The Night trigger delivers the second announcement, alerts if the edition is missing, and trims history. |
| `~21:45` | Catch-up Night | Safety trigger retries for late Night PDFs. |

### Delivery rules (anti-spam)

- **One full announcement per edition** — tracked by `POSTED_EDITION_KEYS`; every file ID is tracked too, so no link is ever posted twice.
- **Late PDF → short `🔄 Update`** — if the second language or a corrected PDF arrives after the announcement, only the new link is posted.
- **Stale editions skipped** — older than 1 day (IST) is never announced; downtime never causes week-old backfill spam.
- **Failures surfaced** — failed posts or a missing expected edition trigger `[ALERT]` logs, optional email and a Stoat alert (1-hour cooldown).
- **Overlap-safe** — `LockService` prevents two runs from double-posting.
- **Fast forever** — Drive is queried for PDFs modified in the last 4 days, with automatic full-scan fallback.

---

## 🚀 Quick Start

### Step 1 · Create a Google Drive folder
1. Create a folder in Google Drive (e.g. `AI_IT_DAILY`).
2. Copy its **Folder ID** from the URL:
   ```text
   https://drive.google.com/drive/folders/YOUR_GOOGLE_DRIVE_FOLDER_ID
   ```
3. **Sharing:** keep it **Restricted** for a private channel, or **Anyone with the link → Viewer** (never Editor) if others in Stoat should open the PDFs.

### Step 2 · Set up Gemini Cloud Schedules
1. Copy [GEMINI_SCHEDULE_PROMPT.md](./GEMINI_SCHEDULE_PROMPT.md).
2. Replace `YOUR_GOOGLE_DRIVE_FOLDER_ID`, `<EDITION>` (`Morning` / `Night`), and optionally localize the Regional News (default Bihar) and Career Focus box.
3. Create two daily schedules in Gemini web: **09:00 AM** and **09:00 PM** (`Asia/Kolkata`).

### Step 3 · Deploy the Apps Script delivery engine
1. Open [script.google.com](https://script.google.com) → **New project** → name it `AI & IT DAILY - Stoat Delivery`.
2. **Project Settings → Time zone** → `(GMT+05:30) India Standard Time - Kolkata`.
3. Paste [Code.gs](./Code.gs) into the editor and save (`Ctrl+S`).
4. **Project Settings → Script Properties:**

   | Property | Value | Required |
   | :--- | :--- | :--- |
   | `STOAT_WEBHOOK_URL` | Your Stoat webhook URL — must start with `https://` | ✅ |
   | `GDRIVE_FOLDER_ID` | Your Drive folder ID from Step 1 (`DRIVE_FOLDER_ID` is also accepted by `doGet`) | ✅ |
   | `ALERT_EMAIL` | Email address for failure alerts | Optional (recommended) |

5. Run **`testLatestPdf`** once → approve permissions (includes the optional `script.send_mail` scope) → confirm `HTTP 200` and check Stoat.
6. Run **`setupTriggers`** once → verify 4 daily triggers under **Triggers ⏰** (primary + catch-up for Morning & Night).
7. *(Optional, for the live portal feed)* **Deploy → New deployment → Web app** → Execute as **Me**, Who has access **Anyone** → copy the `/exec` URL as `GAS_FEED_URL` for Step 5.

📖 Step-by-step Hinglish + English walkthrough: [SETUP_GUIDE.md](./SETUP_GUIDE.md) · Quick links cheat sheet: [docs/QUICK_START_LINKS.md](./docs/QUICK_START_LINKS.md) · GAS deep dive: [docs/GAS_SETUP.md](./docs/GAS_SETUP.md)

### Step 4 · Optional GitHub Actions backup
1. Fork this repository (private or public — no secrets live in code).
2. Add **Settings → Secrets and variables → Actions**:
   - `STOAT_WEBHOOK_URL` *(for live backup sends)*
   - `STOAT_BOT_TOKEN` *(optional, for future direct Autumn CDN uploads)*
3. Run **Actions → Backup — Publish AI & IT DAILY to Stoat** with `dry_run: true` first. Inputs are validated by a dry-run step before any live send.

### Step 5 · Configure and deploy the GitHub Pages portal
1. Create **Settings → Environments → `github-pages`** (or add repository variables/secrets):
   - `DRIVE_FOLDER_ID` *(or `GDRIVE_FOLDER_ID`)* — builds the Drive archive link and `config.json`
   - `GAS_FEED_URL` *(optional but recommended)* — auto-syncs latest PDF links from Apps Script `doGet`
   - `LATEST_HINDI_PDF_ID` / `LATEST_ENGLISH_PDF_ID` *(optional fallback)*
2. **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Push to `main` or run **Actions → Deploy GitHub Pages**. See [docs/SECRETS_AND_ENV_SETUP.md](./docs/SECRETS_AND_ENV_SETUP.md) for the zero-secret explanation.

---

## ⚙️ Configuration reference

### Script Properties (Apps Script)

| Property | Required | Notes |
| :--- | :--- | :--- |
| `STOAT_WEBHOOK_URL` | Yes | `https://…` only; redacted from every log and error |
| `GDRIVE_FOLDER_ID` | Yes | Drive folder that receives the PDFs; `doGet` also accepts `DRIVE_FOLDER_ID` |
| `ALERT_EMAIL` | No | Failure alerts via `MailApp`; omit to keep alerts in logs + Stoat only |
| `POSTED_FILE_IDS`, `POSTED_EDITION_KEYS` | Auto | Managed history (newest 150 each); use `resetPostedHistory()` to clear |
| `LAST_ALERT_MS` | Auto | Alert cooldown timestamp |

### GitHub repository secrets (backup workflow only)

| Secret | Required | Purpose |
| :--- | :--- | :--- |
| `STOAT_WEBHOOK_URL` | For live sends | Stoat webhook for JSON message delivery |
| `STOAT_BOT_TOKEN` | Optional | Direct Autumn CDN PDF upload (helper included + tested) |

### GitHub Environment `github-pages` (portal deploy)

| Variable / Secret | Required | Purpose |
| :--- | :--- | :--- |
| `DRIVE_FOLDER_ID` (or `GDRIVE_FOLDER_ID`) | Recommended | Injected at build time into `_site/config.json`; enables the Drive archive link |
| `GAS_FEED_URL` | Recommended | Apps Script Web App `/exec` URL for the live JSON feed |
| `LATEST_HINDI_PDF_ID` / `LATEST_ENGLISH_PDF_ID` | Optional | Fallback PDF IDs when no live feed is configured |

### Tuning constants (`Code.gs` → `CONFIG`)

| Constant | Default | Meaning |
| :--- | :--- | :--- |
| `SCAN_WINDOW_DAYS` | `4` | Drive search window for candidate PDFs |
| `MAX_EDITION_AGE_DAYS` | `1` | Editions older than this are never announced |
| `CATCHUP_MINUTE` | `45` | Minute for safety catch-up triggers (`~09:45` & `~21:45` IST) |
| `MAX_RETRIES` / `RETRY_BASE_DELAY_MS` | `3` / `2000` | Webhook retry policy (429 / 5xx) |
| `ALERT_COOLDOWN_MS` | `3600000` | Minimum gap between alerts |
| `MAX_POSTED_IDS` / `MAX_POSTED_EDITIONS` | `150` | History cap (keeps properties under GAS 9 KB limit) |

---

## 📄 PDF naming contract

| Edition | Files |
| :--- | :--- |
| **Morning** (09:00 AM IST) | `AI_IT_DAILY_YYYY-MM-DD_Morning_Hindi.pdf` · `AI_IT_DAILY_YYYY-MM-DD_Morning_English.pdf` |
| **Night** (09:00 PM IST) | `AI_IT_DAILY_YYYY-MM-DD_Night_Hindi.pdf` · `AI_IT_DAILY_YYYY-MM-DD_Night_English.pdf` |
| **Legacy fallback** | `AI_IT_DAILY_YYYY-MM-DD_Morning.pdf` or `..._Night.pdf` (single PDF, no language suffix) |

- Matching is case-insensitive; dates must be real calendar dates.
- Duplicate files for the same edition + language → the newest wins.
- Trashed or unrelated PDFs are ignored.

---

## 📰 The 10-page newspaper (both PDFs)

1. **Front Page** — Masthead, date, top 5–10 headlines, breaking story, verified stats, overview
2. **Global Technology & Semiconductors** — USA, China, Europe, UK, Japan, South Korea
3. **AI Intelligence** — models (8 required fields), agents, MCP, tools, safety & regulation
4. **India Technology News** — IT giants, AI startups, Semicon India, Digital India, data centres
5. **Regional / Bihar Special Coverage** — strictly separated from national news (customizable for any state)
6. **Verified Jobs & Internships** — official links, eligibility, deadlines, verified date
7. **Developers, Open Source & Cloud/DevOps** — 3–5 license-checked repos + free-tier updates
8. **Cybersecurity & Free Learning** — CVEs with mitigations (no exploits), free courses, NPTEL, GSoC, hackathons
9. **Career Intelligence** — *"WHAT SHOULD I FOCUS ON?"* (1 skill, 1 exercise, 1 project, 1 resource, 1 career move)
10. **Daily Knowledge** — 1 concept explained, 1 code example, 1 dev tip, tomorrow's watchlist, deadlines

---

## 🔌 Verified Stoat (Revolt) API `0.16.6` facts

| Call | Result |
| :--- | :--- |
| JSON `POST` `{"content": "..."}` to a Stoat webhook | ✅ Works (`HTTP 200 OK`) |
| `multipart/form-data` PDF upload to a Stoat webhook | ❌ Fails (`HTTP 400 Bad Request`) |
| Unauthenticated upload to Autumn CDN `/attachments` | ❌ Fails (`HTTP 401 NotAuthenticated`) |

That is why clickable Google Drive links via JSON webhook are the primary, reliable delivery method. A tested `upload_pdf_to_autumn()` helper ships in [scripts/publish_to_stoat.py](./scripts/publish_to_stoat.py) if you later add `STOAT_BOT_TOKEN`.

---

## 🧪 Testing & quality gates

```bash
# Google Apps Script behaviour tests — 23 tests, Node built-ins only
node --test tests/code_gs.test.js

# Python unit + local-HTTP tests — 20 tests, stdlib only
python -m unittest discover -s tests -p "test_*.py" -v

# Secret & personal-ID scan of repository files
python scripts/scan_secrets.py
```

- `Code.gs` is executed **as-is** in a Node `vm` sandbox with stubbed Apps Script services (`DriveApp`, `UrlFetchApp`, `PropertiesService`, `LockService`, `MailApp`, `Utilities`, `ScriptApp`, `Logger`).
- Python tests spin up a local `ThreadingHTTPServer` on `127.0.0.1` — no real network calls.
- CI ([ci-validate.yml](./.github/workflows/ci-validate.yml)) runs on every push and pull request: `py_compile`, Python tests, `Code.gs` syntax check, `appsscript.json` validation, Node behaviour tests, dry-run formatter output, secret scanner and portal manifest checks.
- Full strategy, coverage list and how to add tests: [docs/TESTING.md](./docs/TESTING.md).

---

## 🌐 Live portal & product tour (one page)

`site/` is fully self-contained and deploys to GitHub Pages via [deploy-pages.yml](./.github/workflows/deploy-pages.yml). The live reader portal and the product tour/playground are a **single unified page** at `site/index.html`.

### Live reader portal (`#reader`)
- **Dark-first reader portal** with light theme toggle, `T` shortcut, IST clock and next-edition countdown.
- **Inline PDF reader + live Drive archive** — open Hindi/English PDFs inside the browser (fullscreen, Drive view, download), search editions, filter Morning/Night, or switch to the embedded Drive folder view and wide reader (cinema) mode.
- **Zero-secret runtime config** — private IDs never enter git; the deploy workflow injects `DRIVE_FOLDER_ID` / `GAS_FEED_URL` build-time into `_site/config.json`.
- **Auto-sync feed** — fetches live PDF links from Apps Script `doGet` (`GAS_FEED_URL`), with `site/editions.json` as a static fallback maintained by [update-edition.yml](./.github/workflows/update-edition.yml).
- **Installable PWA + SEO** — full icon suite, `site.webmanifest`, offline service worker, branded `404.html`, Open Graph/Twitter cards, `robots.txt`, `sitemap.xml` and `NewsMediaOrganization` JSON-LD.

### Product tour & playground (same page)
- **Premium editorial design** — aurora background, floating status chips, glass surfaces, cyan/indigo tokens with serif display headings, dark/light themes, wider `1200px` layout and responsive breakpoints.
- **Complete product story** — live hero with IST status, KPI strip, 8 features, 4-step daily timeline, architecture flow + 4-stage cloud pipeline + architecture diagrams, 9 delivery rules, accessible message-contract tabs, 10-page newspaper grid, setup steps, tuning constants, OAuth scope table, comparison table, audience cards, verified Stoat API facts, testing/CI terminal, what's-new highlights, docs cards, FAQ and CTA.
- **Interactive playground** — build the exact Stoat message (Morning/Night, full/update/legacy) in your browser; the preview mirrors `Code.gs` and `scripts/publish_to_stoat.py` and sends nothing anywhere.
- **Delivery preview** — Morning/Night toggle in `#messages` renders the real emoji-bearing announcement format posted by `Code.gs`.
- **Accessible** — skip link, semantic landmarks, ARIA tabs with keyboard support, focus-visible rings, reduced-motion support, print styles, `noscript` reveal fallback and JSON-LD FAQ metadata.

**Live URL:** `https://sudhirdevops1.github.io/ai-it-daily-cloud/` — old `/about.html` links redirect here (hash preserved).

---

## 📚 Documentation

| Document | What's inside |
| :--- | :--- |
| [README.md](./README.md) | Overview, quick start, configuration, delivery rules |
| [SETUP_GUIDE.md](./SETUP_GUIDE.md) | Hinglish + English step-by-step cloud setup walkthrough |
| [docs/QUICK_START_LINKS.md](./docs/QUICK_START_LINKS.md) | 1-click quick start & all important links in one place |
| [docs/ECOSYSTEM_WORKFLOW.md](./docs/ECOSYSTEM_WORKFLOW.md) | End-to-end flow of Gemini, Drive, GAS, Stoat and GitHub Pages |
| [docs/GAS_SETUP.md](./docs/GAS_SETUP.md) | Apps Script properties, triggers and Web App feed setup |
| [docs/SECRETS_AND_ENV_SETUP.md](./docs/SECRETS_AND_ENV_SETUP.md) | GitHub Environment/secret setup for zero-secret Pages builds |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Sequence diagrams, state model, message contracts, failure matrix, security model |
| [docs/OPERATIONS.md](./docs/OPERATIONS.md) | Daily health check, alerting, incident playbook, maintenance, rollback |
| [docs/TESTING.md](./docs/TESTING.md) | Test strategy, covered scenarios, CI pipeline, manual cloud verification |
| [GEMINI_SCHEDULE_PROMPT.md](./GEMINI_SCHEDULE_PROMPT.md) | Copy-paste master prompt for Gemini Cloud Schedules |
| [CHANGELOG.md](./CHANGELOG.md) | Version history (Keep a Changelog) |
| [SECURITY.md](./SECURITY.md) | Zero-secret rules, secret rotation, automated checks, reporting |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Ground rules, local checks, PR expectations |
| [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) | Contributor Covenant 2.1 |
| [.github/workflows/README.md](./.github/workflows/README.md) | GitHub Actions & secrets guide |

---

## 🔐 Security

- Never commit real webhook URLs, bot tokens, `.env` files, or personal Drive IDs.
- All secrets belong in **Apps Script Script Properties** or **GitHub Actions Secrets / Environment variables**.
- `python scripts/scan_secrets.py` and CI fail the build on leaked credentials or personal Drive folder/file IDs.
- Read [SECURITY.md](./SECURITY.md) before deploying or contributing; report vulnerabilities via a private GitHub advisory.

![Zero-Secret DevSecOps Security Flow](./docs/images/security-architecture.png)

---

## 🛠️ Troubleshooting

| Symptom | Fix |
| :--- | :--- |
| `Missing Script Property "STOAT_WEBHOOK_URL"` | Add it in **Project Settings → Script Properties** (must be `https://`) |
| `Missing Script Property "GDRIVE_FOLDER_ID"` | Add your Drive Folder ID in Script Properties (`DRIVE_FOLDER_ID` also works for the feed) |
| Permission prompt after updating | New optional `script.send_mail` scope (for `ALERT_EMAIL`); approve once |
| Duplicate full announcements | Run `setupTriggers()` once; overlapping runs are blocked by a lock and dedupe |
| `🔄 Update` message instead of full announcement | Expected when a PDF arrives after the edition was already announced |
| No message for an old edition | Editions older than 1 day are skipped by design (`MAX_EDITION_AGE_DAYS`) |
| `[ALERT]` in logs / Stoat alert | Webhook failed or today's expected edition is missing — see [docs/OPERATIONS.md](./docs/OPERATIONS.md) |
| PDF not detected | Run `listDrivePdfsStatus()`; verify filename matches the contract |
| Portal shows “not configured” | Set `DRIVE_FOLDER_ID` / `GAS_FEED_URL` in the `github-pages` environment, then re-run **Deploy GitHub Pages** |
| HTTP `429` / `5xx` from Stoat | Handled automatically: 3 attempts, exponential backoff, `Retry-After` honoured |
| Friends cannot open Drive links | Set folder to **Anyone with the link → Viewer** |

More detailed incident playbooks: [docs/OPERATIONS.md](./docs/OPERATIONS.md).

---

## 📂 Project structure

```text
.
├── Code.gs                          # Apps Script delivery engine + doGet JSON feed
├── appsscript.json                  # Manifest: Asia/Kolkata, least-privilege OAuth scopes
├── GEMINI_SCHEDULE_PROMPT.md        # Master prompt for Gemini Cloud Schedules
├── README.md · SETUP_GUIDE.md       # Overview + Hinglish/English setup guide
├── SECURITY.md · CONTRIBUTING.md    # Policies
├── CHANGELOG.md · CODE_OF_CONDUCT.md
├── docs/
│   ├── ARCHITECTURE.md · OPERATIONS.md · TESTING.md
│   ├── QUICK_START_LINKS.md · ECOSYSTEM_WORKFLOW.md
│   ├── GAS_SETUP.md · SECRETS_AND_ENV_SETUP.md
│   ├── assets/banner.svg            # README banner
│   └── images/                      # Ecosystem & security architecture visuals
├── scripts/
│   ├── publish_to_stoat.py          # Optional stdlib-only backup publisher
│   └── scan_secrets.py              # Secret + personal-ID scanner (CI)
├── tests/
│   ├── code_gs.test.js              # 23 behaviour tests for Code.gs
│   └── test_publish_to_stoat.py     # 20 unit + local-HTTP tests
├── site/                            # GitHub Pages site: portal + product tour (one page)
│   ├── index.html                   # Unified live portal: PDF reader, tour, playground, PWA
│   ├── about.html                   # Redirect → ./ (legacy tour URL kept alive)
│   ├── assets/                      # styles.css · app.js · banner.svg · favicon.svg
│   ├── 404.html · sw.js · site.webmanifest · browserconfig.xml
│   ├── editions.json · robots.txt · sitemap.xml
│   ├── brand icons, favicons, OG image and images/
├── .github/
│   ├── workflows/ci-validate.yml    # CI: tests, syntax, dry-run, secret scan
│   ├── workflows/deploy-pages.yml   # Builds _site with runtime config, deploys Pages
│   ├── workflows/update-edition.yml # Manual edition archive manifest updater
│   ├── workflows/publish-stoat-backup.yml
│   ├── ISSUE_TEMPLATE/ · CODEOWNERS · PULL_REQUEST_TEMPLATE.md · dependabot.yml
└── .env.example · .editorconfig · .gitignore · LICENSE
```

---

## 🤝 Contributing & license

Contributions are welcome! Read [CONTRIBUTING.md](./CONTRIBUTING.md), run the local checks, and open a PR using the template. This project follows the [Contributor Covenant 2.1](./CODE_OF_CONDUCT.md).

Released under the [MIT License](./LICENSE) — free to use, modify, fork, and customize for your own daily learning newspaper.

<div align="center">

**Built for learners who want their news researched, fact-checked and delivered — without lifting a finger or keeping a PC on.**

</div>
