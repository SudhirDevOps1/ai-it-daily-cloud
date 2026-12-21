# AI & IT DAILY — Cloud Delivery Layer

Cloud-only Stoat delivery automation for **Sudhir Kumar's** twice-daily technology newspaper **AI & IT DAILY** (`Asia/Kolkata` IST).

> **Strict Rule:** Zero local scheduling. No local cron, Windows Task Scheduler, Termux cron, or background daemon is used or included.

## Cloud Pipeline Overview

```mermaid
flowchart LR
    A["Gemini Cloud Schedules<br/>09:00 AM & 09:00 PM IST"] --> B["Research + Dual PDFs<br/>Hindi & English (A4)"]
    B --> C["Google Drive Folder<br/>1FGn0AeYMg0xcTT1Q-nDNk8CzgON5pdcC"]
    C --> D["Google Apps Script (Code.gs)<br/>~09:20 AM & ~09:20 PM IST"]
    D --> E["Stoat Webhook (JSON)<br/>Both Clickable Drive Links"]
```

## Two PDFs Per Edition

- **Morning (~09:00 AM IST):**
  - `AI_IT_DAILY_YYYY-MM-DD_Morning_Hindi.pdf`
  - `AI_IT_DAILY_YYYY-MM-DD_Morning_English.pdf`
- **Night (~09:00 PM IST):**
  - `AI_IT_DAILY_YYYY-MM-DD_Night_Hindi.pdf`
  - `AI_IT_DAILY_YYYY-MM-DD_Night_English.pdf`
- Also falls back gracefully for older single PDFs without a language suffix (e.g., `AI_IT_DAILY_2026-12-21_Morning.pdf`).

## Repository Contents

| File | Purpose |
| :--- | :--- |
| [Code.gs](./Code.gs) | Primary Google Apps Script cloud delivery engine |
| [appsscript.json](./appsscript.json) | Google Apps Script manifest (`Asia/Kolkata`, minimal OAuth scopes) |
| [SETUP_GUIDE.md](./SETUP_GUIDE.md) | Step-by-step setup guide (Hinglish + English) |
| [GEMINI_SCHEDULE_PROMPT.md](./GEMINI_SCHEDULE_PROMPT.md) | Master copy-paste prompt for Gemini Cloud Schedules (Morning & Night) |
| [.env.example](./.env.example) | Placeholder-only secret template (never commit `.env`) |
| [scripts/publish_to_stoat.py](./scripts/publish_to_stoat.py) | Optional backup Python publisher (stdlib only) |
| [.github/workflows/ci-validate.yml](./.github/workflows/ci-validate.yml) | Automatic CI validation & secret-hygiene scanner |
| [.github/workflows/publish-stoat-backup.yml](./.github/workflows/publish-stoat-backup.yml) | Manual backup Stoat publisher workflow (`dry_run` enabled by default) |
| [.github/workflows/README.md](./.github/workflows/README.md) | Workflow usage & GitHub Secrets guide |
| [.github/dependabot.yml](./.github/dependabot.yml) | Monthly dependency updates for GitHub Actions |
| [.gitignore](./.gitignore) | Prevents secrets and PDFs from being committed |

## Security Rules

- **Zero hardcoded secrets** anywhere in code, logs, docs, or commits.
- Store `STOAT_WEBHOOK_URL` **only** in:
  - **Google Apps Script:** `Project Settings -> Script Properties`
  - **GitHub (optional backup):** `Settings -> Secrets and variables -> Actions`
- Both `Code.gs` and `scripts/publish_to_stoat.py` redact webhook URLs and tokens from error messages and logs.

## Verified Stoat API (`0.16.6`) Notes

- JSON POST (`{"content": "..."}`) to a Stoat webhook works (`HTTP 200 OK`).
- Direct `multipart/form-data` PDF upload to a Stoat webhook fails (`HTTP 400 Bad Request`).
- Unauthenticated upload to Autumn (`https://cdn.stoatusercontent.com/attachments`) fails (`HTTP 401 NotAuthenticated` — needs `X-Bot-Token` or `X-Session-Token`).

## Google Drive Sharing Note

- **Private (Restricted):** Only your Google account can open the PDF links posted in Stoat.
- **Anyone with the link → Viewer:** Choose this on the Drive folder only if other people in the Stoat channel also need to open the PDFs.
