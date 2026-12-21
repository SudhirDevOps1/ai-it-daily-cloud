# 📰 AI & IT DAILY — Cloud Newspaper Automation Template

[![CI — Validate Scripts & Secret Hygiene](https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/ci-validate.yml/badge.svg)](https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/ci-validate.yml)
[![Live Site](https://img.shields.io/badge/Live%20Portal-GitHub%20Pages-0f2342.svg)](https://sudhirdevops1.github.io/ai-it-daily-cloud/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![100% Cloud](https://img.shields.io/badge/Hosting-100%25%20Cloud-0a7d58.svg)](#-architecture-100-cloud)
[![Zero Secrets](https://img.shields.io/badge/Secrets-Env%20%26%20Script%20Properties-orange.svg)](./SECURITY.md)

A **100% cloud-only, zero-secret, copy-paste template** to run your own twice-daily, fact-checked **AI & IT DAILY** technology newspaper in **Hindi & English** using:

- **Gemini Cloud Schedules** → live web research, fact-checking, dual PDF generation, & Google Drive upload
- **Google Apps Script (`Code.gs`)** → lightweight cloud postman that detects new PDFs and posts clickable links to **Stoat**
- **GitHub Actions (optional backup)** → automated CI validation, secret-leak scanning, and manual backup publishing

> **Zero Local Cron:** Your PC or phone does **not** need to stay on. Everything runs in the cloud.  
> **Anyone Can Use This:** Fork or copy this repo, plug in your **own** Google Drive folder ID, **own** Stoat webhook URL, and **own** Gemini prompt!

---

## 🏗️ Architecture (100% Cloud)

```mermaid
flowchart LR
    A["Gemini Cloud Schedules<br/>09:00 AM & 09:00 PM IST"] --> B["Fresh Live Research<br/>+ Fact-Checking"]
    B --> C["Dual A4 PDFs<br/>Hindi + English"]
    C --> D["Your Google Drive Folder<br/>(GDRIVE_FOLDER_ID)"]
    D --> E["Google Apps Script (Code.gs)<br/>~09:20 AM & ~09:20 PM IST"]
    E --> F["Your Stoat Channel<br/>(STOAT_WEBHOOK_URL)"]
```

| Layer | Who Handles It | Schedule (IST) |
| :--- | :--- | :--- |
| Research, writing, PDFs & Drive upload | **Gemini Cloud Schedules** | `09:00 AM` & `09:00 PM` |
| Detect new PDFs & send Stoat links | **Google Apps Script (`Code.gs`)** | `~09:20 AM` & `~09:20 PM` |
| CI check, secret scan & backup publish | **GitHub Actions** | On push / PR / manual |

---

## 🚀 Quick Start — Set Up Your Own in 5 Minutes

### Step 1: Create a Google Drive Folder
1. Create a folder in Google Drive (e.g. `AI_IT_DAILY`).
2. Open the folder and copy its **Folder ID** from the browser URL:
   ```text
   https://drive.google.com/drive/folders/YOUR_GOOGLE_DRIVE_FOLDER_ID
   ```
3. **Sharing permission:**
   - **Only you reading?** Keep it **Restricted**.
   - **Other people in Stoat channel?** Set **General access → Anyone with the link → Viewer** (never Editor).

### Step 2: Set Up Gemini Cloud Schedules (Morning & Night)
1. Open [GEMINI_SCHEDULE_PROMPT.md](./GEMINI_SCHEDULE_PROMPT.md) and copy the prompt.
2. Replace:
   - `YOUR_GOOGLE_DRIVE_FOLDER_ID` → your Drive Folder ID from Step 1.
   - `<EDITION>` → `Morning` (for 09:00 AM) and `Night` (for 09:00 PM).
   - *(Optional)* Customize the **Regional News** (e.g. Bihar) and **Career Focus Box** (e.g. your degree, stack, city).
3. Create two daily schedules in Gemini web:
   - **Morning Edition:** `09:00 AM` (your timezone, default `Asia/Kolkata`)
   - **Night Edition:** `09:00 PM` (your timezone, default `Asia/Kolkata`)

### Step 3: Set Up Google Apps Script (Stoat Delivery Postman)
1. Open [script.google.com](https://script.google.com) → **New project** → name it `AI & IT DAILY - Stoat Delivery`.
2. **Project Settings (⚙️) → Time zone** → select `(GMT+05:30) India Standard Time - Kolkata` (or your timezone).
3. Open **Editor (`< >`)**, paste the full contents of [Code.gs](./Code.gs), and press `Ctrl+S`.
4. **Project Settings (⚙️) → Script Properties → Add these 2 properties:**
   | Property | Value |
   | :--- | :--- |
   | `STOAT_WEBHOOK_URL` | Your Stoat channel webhook URL *(never paste in code!)* |
   | `GDRIVE_FOLDER_ID` | Your Google Drive Folder ID from Step 1 |
5. Back in **Editor**:
   - Select **`testLatestPdf`** → click **Run** → approve Google permissions → confirm `HTTP 200` and check Stoat.
   - Select **`setupTriggers`** → click **Run once** → verify 2 daily triggers under **Triggers (⏰)**.

📖 Detailed Hinglish + English guide: [SETUP_GUIDE.md](./SETUP_GUIDE.md)

### Step 4: Fork / Use Optional GitHub Actions Backup
1. Fork this repository (keep your fork **private** if you want, or **public** — no secrets are stored in code).
2. Add your secrets in **Settings → Secrets and variables → Actions**:
   - `STOAT_WEBHOOK_URL` *(required for live backup sends)*
   - `GDRIVE_FOLDER_ID` *(optional)*
   - `STOAT_BOT_TOKEN` *(optional future secret for direct Autumn CDN PDF uploads)*
3. Open **Actions → Backup — Publish AI & IT DAILY to Stoat** → run with `dry_run: true` first to preview safely.

---

## 📄 PDF Naming Convention (Dual Language)

Every edition produces two A4 portrait PDFs:

- **Morning (`09:00 AM IST`):**
  - `AI_IT_DAILY_YYYY-MM-DD_Morning_Hindi.pdf`
  - `AI_IT_DAILY_YYYY-MM-DD_Morning_English.pdf`
- **Night (`09:00 PM IST`):**
  - `AI_IT_DAILY_YYYY-MM-DD_Night_Hindi.pdf`
  - `AI_IT_DAILY_YYYY-MM-DD_Night_English.pdf`

`Code.gs` also gracefully supports legacy single PDFs without a language suffix (`AI_IT_DAILY_YYYY-MM-DD_Morning.pdf`).

---

## 📰 Mandatory 10-Section Newspaper Structure

1. **Front Page** — Masthead, date, top headlines, breaking story, verified stats
2. **Global Technology & Semiconductors** — USA, China, Europe, UK, Japan, South Korea
3. **AI Intelligence** — Models (with all 8 required fields), agents, MCP, tools, safety
4. **India Technology News** — IT giants, AI startups, Semicon, Digital India, data centres
5. **Regional / Bihar Special Coverage** — Strictly separated from national news (customizable for any state!)
6. **Verified Jobs & Internships** — Official links, eligibility, deadlines, verified date
7. **Developers, Open Source & Cloud/DevOps** — 3–5 license-checked GitHub repos + cloud free-tier updates
8. **Cybersecurity & Free Learning** — CVEs with mitigations (no exploits), free courses, NPTEL, GSoC, hackathons
9. **Career Intelligence** — *"WHAT SHOULD I FOCUS ON?"* (1 skill, 1 exercise, 1 project, 1 free resource, 1 career move)
10. **Daily Knowledge** — 1 concept simply explained, 1 code example, 1 dev tip, tomorrow's watchlist, deadlines

---

## 🔌 Verified Stoat (Revolt) API `0.16.6` Facts

- ✅ JSON `POST` (`{"content": "..."}`) to a Stoat webhook works (`HTTP 200 OK`).
- ❌ Direct `multipart/form-data` PDF upload to a Stoat webhook fails (`HTTP 400 Bad Request`).
- ❌ Unauthenticated upload to Autumn CDN (`https://cdn.stoatusercontent.com/attachments`) fails (`HTTP 401 NotAuthenticated` — requires `X-Bot-Token` or `X-Session-Token`).

That is why posting clickable Google Drive PDF links via JSON webhook is the primary, reliable delivery method. A ready-to-use `upload_pdf_to_autumn()` helper is included in [scripts/publish_to_stoat.py](./scripts/publish_to_stoat.py) if you ever add `STOAT_BOT_TOKEN` later.

---

## 📂 Repository Structure

| Path | Description |
| :--- | :--- |
| [site/index.html](./site/index.html) | Live GitHub Pages portal ([View Live](https://sudhirdevops1.github.io/ai-it-daily-cloud/)) |
| [.github/workflows/deploy-pages.yml](./.github/workflows/deploy-pages.yml) | Automatic GitHub Pages deployment workflow |
| [Code.gs](./Code.gs) | Primary Google Apps Script cloud delivery engine |
| [appsscript.json](./appsscript.json) | Google Apps Script manifest (`Asia/Kolkata`, minimal OAuth scopes) |
| [GEMINI_SCHEDULE_PROMPT.md](./GEMINI_SCHEDULE_PROMPT.md) | Copy-paste master prompt for Gemini Cloud Schedules |
| [SETUP_GUIDE.md](./SETUP_GUIDE.md) | Detailed Hinglish + English setup guide |
| [scripts/publish_to_stoat.py](./scripts/publish_to_stoat.py) | Optional stdlib-only Python backup publisher |
| [.github/workflows/ci-validate.yml](./.github/workflows/ci-validate.yml) | Automatic syntax, dry-run & secret-leak scanner |
| [.github/workflows/publish-stoat-backup.yml](./.github/workflows/publish-stoat-backup.yml) | Manual backup Stoat publisher (`dry_run: true` by default) |
| [.github/workflows/README.md](./.github/workflows/README.md) | GitHub Actions & Secrets guide |
| [.github/dependabot.yml](./.github/dependabot.yml) | Monthly GitHub Actions updates |
| [.env.example](./.env.example) | Placeholder-only env template (`.env` is gitignored) |
| [SECURITY.md](./SECURITY.md) | Security rules & secret rotation checklist |
| [LICENSE](./LICENSE) | MIT License |

---

## 🛠️ Troubleshooting

| Issue | Fix |
| :--- | :--- |
| `Missing Script Property "STOAT_WEBHOOK_URL"` | Add it in GAS **Project Settings → Script Properties** |
| `Missing Script Property "GDRIVE_FOLDER_ID"` | Add your Drive Folder ID in GAS **Project Settings → Script Properties** |
| Duplicate messages in Stoat | Run `setupTriggers()` once — it deletes old duplicate triggers first |
| PDF not detected | Run `listDrivePdfsStatus()` and verify filename matches `AI_IT_DAILY_YYYY-MM-DD_Morning_Hindi.pdf` |
| HTTP `429` or `5xx` from Stoat | Handled automatically with 3 retries + exponential backoff |
| Friends cannot open Drive link | Change Drive folder access to **Anyone with the link → Viewer** |

---

## 🔐 Security

Never commit real webhook URLs, bot tokens, or `.env` files. Read [SECURITY.md](./SECURITY.md) before contributing or deploying.

## 📜 License

Released under the [MIT License](./LICENSE) — free to use, modify, and customize for your own daily learning newspaper!
