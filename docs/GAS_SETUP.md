# Google Apps Script (GAS) Secrets & Automation Setup Guide

Google Apps Script (`Code.gs`) runs 100% serverless inside Google Cloud. It watches your designated Google Drive folder for newly generated **AI & IT DAILY** Hindi and English PDFs and posts formatted announcements to your Stoat channel — with **zero secrets stored in code**.

---

## How GAS Secrets Work (Mermaid)

```mermaid
sequenceDiagram
    autonumber
    participant Trigger as GAS Time Trigger (09:20 & 09:45 AM/PM IST)
    participant Script as Code.gs (Google Cloud)
    participant Props as PropertiesService (Encrypted Script Properties)
    participant Drive as Google Drive Folder
    participant Stoat as Stoat Webhook API

    Trigger->>Script: Wake up in Asia/Kolkata timezone
    Script->>Props: Read DRIVE_FOLDER_ID, STOAT_WEBHOOK_URL, POSTED_FILE_IDS
    Script->>Drive: List PDF files created today
    Drive-->>Script: Return Hindi & English PDF metadata + share links
    Script->>Script: Skip any file ID already in POSTED_FILE_IDS
    Script->>Stoat: HTTP POST JSON announcement (retry backoff on 5xx)
    Stoat-->>Script: HTTP 200 OK
    Script->>Props: Save newly posted File IDs into POSTED_FILE_IDS
```

---

## Step 1: Create the Apps Script Project

1. Open [script.google.com](https://script.google.com) signed into the Google account that owns your AI & IT DAILY Drive folder.
2. Click **New Project** and rename it to **`AI & IT DAILY Cloud Publisher`**.
3. Open raw [`Code.gs`](https://raw.githubusercontent.com/SudhirDevOps1/ai-it-daily-cloud/main/Code.gs) (`Ctrl+A` -> `Ctrl+C`) and paste it into `Code.gs` inside Apps Script (or view it on GitHub: [Code.gs on GitHub](https://github.com/SudhirDevOps1/ai-it-daily-cloud/blob/main/Code.gs)).
4. *(Optional)* Enable **Project Settings -> Show "appsscript.json" manifest file in editor** and paste raw [`appsscript.json`](https://raw.githubusercontent.com/SudhirDevOps1/ai-it-daily-cloud/main/appsscript.json) so the timezone is locked to `Asia/Kolkata`.
5. Click **Save** (`Ctrl+S`).

---

## Step 2: Add Secrets in Script Properties (NEVER in Code.gs)

1. In the left sidebar of Google Apps Script, click the **Gear icon (Project Settings)**.
2. Scroll down to **Script Properties** and click **Add script property**.
3. Add the following key-value pairs:

| Property Key | Required? | Example Value |
|---|---|---|
| `DRIVE_FOLDER_ID` | **Required** | Your Google Drive folder ID (string after `/folders/`) |
| `STOAT_WEBHOOK_URL` | **Required** | `https://stoat.chat/api/webhooks/<WEBHOOK_ID>/<WEBHOOK_TOKEN>` |
| `STOAT_BOT_TOKEN` | Optional | Only needed if you switch to bot-authenticated file uploads later |

4. Click **Save script properties**.

> **Why Script Properties?** Values saved in `PropertiesService.getScriptProperties()` are stored privately inside your Google account's cloud project. They never appear in `Code.gs`, GitHub commits, or public logs.

---

## Step 3: Authorize & Activate Cloud Triggers

1. Return to the **Editor (`<>`)** tab in Google Apps Script.
2. In the function dropdown at the top, select **`setupTriggers`** and click **Run**.
3. Complete the one-time Google OAuth consent screen (**Advanced -> Go to AI & IT DAILY Cloud Publisher -> Allow**) so the script can read your Drive folder and send outbound webhook HTTP requests.
4. Click **Triggers (Clock icon)** in the left sidebar to verify all 4 daily IST triggers are active:
   - Morning Primary (~09:20 AM IST)
   - Morning Catch-up (~09:45 AM IST)
   - Night Primary (~09:20 PM IST)
   - Night Catch-up (~09:45 PM IST)

---

## Step 4: Run a Live Test

1. Select **`testLatestRun`** (or **`checkAndPublishNewPdfs`**) from the function dropdown and click **Run**.
2. Open **Executions** in the left sidebar to confirm HTTP `200` delivery and verify that `POSTED_FILE_IDS` prevents duplicate posts if run a second time.

---

## Step 5: Enable Automatic Live PDF Filenames & Links on Your Website (`doGet` Web App)

`Code.gs` includes a built-in read-only `doGet(e)` JSON feed that automatically scans your Google Drive folder (using `DRIVE_FOLDER_ID` from Script Properties) and returns every PDF's **filename, size, date, edition (Morning/Night), language (Hindi/English), inline preview link, and download link**.

1. In Google Apps Script, click **Deploy -> New deployment**.
2. Click the gear icon next to *Select type* and choose **Web app**.
3. Set:
   - **Description**: `AI & IT DAILY Live PDF Feed`
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Click **Deploy** and copy the generated **Web App URL** (`https://script.google.com/macros/s/.../exec`).
5. Add that URL in **GitHub Settings -> Environments -> `github-pages`** as **`GAS_FEED_URL`** and re-run **Deploy GitHub Pages**.

From now on, whenever a new Hindi or English PDF is uploaded to Google Drive, your website automatically fetches its real filename and link with zero manual updates!
