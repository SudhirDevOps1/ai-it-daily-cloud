# GitHub Environments, Secrets & Variables Setup Guide

This repository follows a **Zero-Secret Public Repo** policy: no Google Drive Folder IDs, PDF File IDs, Stoat Webhook URLs, or Bot Tokens are ever hardcoded in `site/` or git history.

Instead, GitHub Actions injects your `DRIVE_FOLDER_ID` at build time into `_site/config.json` (which is never committed to git) when deploying GitHub Pages.

![Zero-Secret DevSecOps Security Flow](./images/security-architecture.png)

---

## Architecture Flow (Mermaid)

```mermaid
flowchart LR
    Repo["Public GitHub Repo<br/>Zero Secrets / Clean HTML & JS"] -->|Push / Dispatch| Actions["GitHub Actions Runner<br/>deploy-pages.yml"]
    Env["GitHub Environment: github-pages<br/>DRIVE_FOLDER_ID (Secret or Variable)"] -.->|Build-Time Injection| Actions
    Actions -->|Generates _site/config.json| Pages["GitHub Pages Live Site<br/>Dark Mode Reader & PWA"]
    Pages -->|Loads Embedded Folder / PDFs| Drive["Google Drive Vault<br/>Anyone with Link = Viewer"]
```

---

## Step 1: Add `DRIVE_FOLDER_ID` in GitHub Environment (`github-pages`)

1. Open your repository on GitHub: `https://github.com/SudhirDevOps1/ai-it-daily-cloud`
2. Open [GitHub Environments Settings](https://github.com/SudhirDevOps1/ai-it-daily-cloud/settings/environments) -> click **`github-pages`** (or create it if not listed).
3. Under **Environment secrets** (or **Environment variables**), click **Add environment secret** (or **Add variable**):
   - **Name**: `GAS_FEED_URL` -> Your deployed GAS Web App URL (`https://script.google.com/macros/s/.../exec`) for automatic live PDF filenames & links
   - **Name**: `DRIVE_FOLDER_ID`
   - **Value**: Paste your Google Drive folder ID (the string after `/folders/` in your Drive URL).
4. *(Optional)* To pin a specific latest Hindi or English PDF directly from GitHub Env without editing `editions.json`:
   - `LATEST_HINDI_PDF_ID` -> Google Drive File ID of the latest Hindi PDF
   - `LATEST_ENGLISH_PDF_ID` -> Google Drive File ID of the latest English PDF

> **Note:** `deploy-pages.yml` automatically checks both `vars.DRIVE_FOLDER_ID` and `secrets.DRIVE_FOLDER_ID` (and also falls back to `GDRIVE_FOLDER_ID`), so whether you store it as an Environment Variable or Environment Secret, it works seamlessly.

---

## Step 2: Optional Backup Workflow Secrets (Repository Level)

If you also want to use the manual backup publisher (`.github/workflows/publish-stoat-backup.yml`), add this under **Settings** -> **Secrets and variables** -> **Actions** -> **Repository secrets**:

| Secret Name | Required? | Purpose |
|---|---|---|
| `STOAT_WEBHOOK_URL` | Optional (Backup only) | Your full Stoat channel webhook URL (`https://stoat.chat/api/webhooks/<ID>/<TOKEN>`) |

---

## Step 3: Trigger Live Deployment

1. Open [Deploy GitHub Pages Workflow](https://github.com/SudhirDevOps1/ai-it-daily-cloud/actions/workflows/deploy-pages.yml).
2. Click **Run workflow** -> **Run workflow** (on `main`).
3. Wait ~20 seconds. The build step generates `_site/config.json` with `"configured": true` and deploys it live to GitHub Pages.
4. Refresh your live site — the **Live Drive Folder** tab and **Open Full Drive Archive** button will now automatically connect to your Drive folder.

---

## Security Rules Enforced by CI

Every push and pull request runs `.github/workflows/ci-validate.yml`, which automatically fails the build if it detects:
- Any GitHub Personal Access Token (`ghp_*`, `github_pat_*`)
- Any live Stoat or Discord webhook URL
- Any Bot/Session token headers
- Any hardcoded Google Drive folder URL (`drive.google.com/drive/folders/...`)
