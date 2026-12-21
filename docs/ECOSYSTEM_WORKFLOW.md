# AI & IT DAILY — Complete 100% Cloud Ecosystem Guide

**AI & IT DAILY** is a fully automated, twice-daily (**09:00 AM IST** & **09:00 PM IST**), fact-checked A4 PDF technology newspaper published in **two separate language versions (Hindi & English)** by **Sudhir Kumar**.

Zero local laptops, zero local cron jobs, and zero hardcoded secrets are required.

![AI & IT DAILY 100% Cloud Ecosystem Architecture](./images/ecosystem-architecture.png)

---

## End-to-End Daily Execution Timeline (Mermaid)

```mermaid
flowchart TD
    subgraph S1["Stage 1: Automated Research & PDF Generation (~09:00 AM & 09:00 PM IST)"]
        G1["Gemini Cloud Schedule<br/>Morning 09:00 AM IST / Night 09:00 PM IST"] --> G2["Live Web Research & Primary Source Verification<br/>10 Mandatory Sections (Global, AI, India, Bihar, Jobs, Dev, Security)"]
        G2 --> G3["Compile Dual A4 PDFs<br/>AI_IT_DAILY_YYYY-MM-DD_Edition_Hindi.pdf<br/>AI_IT_DAILY_YYYY-MM-DD_Edition_English.pdf"]
    end

    subgraph S2["Stage 2: Central Cloud Vault"]
        G3 --> D1["Google Drive Folder<br/>Anyone with Link = Viewer"]
    end

    subgraph S3["Stage 3A: Community Alerts (Google Cloud)"]
        D1 --> GAS["Google Apps Script (Code.gs)<br/>Triggers at 09:20 & 09:45 AM/PM IST"]
        GAS -->|Reads Script Properties| PROPS["PropertiesService Secrets<br/>DRIVE_FOLDER_ID + STOAT_WEBHOOK_URL"]
        GAS -->|JSON POST + Deduplication| STOAT["Stoat Channel Announcement<br/>Hindi & English PDF Links"]
    end

    subgraph S4["Stage 3B: Public Web Portal (GitHub Cloud)"]
        D1 --> WEB["GitHub Pages Dark-Mode Reader & PWA<br/>Inline PDF Viewer + Live Drive Folder Tab"]
        GHENV["GitHub Environment: github-pages<br/>DRIVE_FOLDER_ID"] -->|Build-Time config.json| ACTIONS["GitHub Actions<br/>deploy-pages.yml + ci-validate.yml"]
        ACTIONS --> WEB
    end
```

---

## Role of Every Component in the Ecosystem

| Layer | Service | Responsibility | Where Credentials Live |
|---|---|---|---|
| **1. Research & PDF Engine** | Gemini Cloud Schedules | Runs at 09:00 AM & 09:00 PM IST, performs live web verification, builds separate Hindi & English A4 PDFs with charts and clickable links, and uploads directly to Google Drive. | Managed inside your Google account |
| **2. Cloud Storage** | Google Drive | Stores every daily Hindi & English PDF permanently and serves clean embeddable previews + direct downloads. | Folder ID stored ONLY in GitHub Env & GAS Properties |
| **3. Alert Publisher** | Google Apps Script (`Code.gs`) | Checks Drive at ~09:20 & ~09:45 AM/PM IST, tracks `POSTED_FILE_IDS` to avoid duplicates, and posts formatted alerts to Stoat. | GAS **Script Properties** (`PropertiesService`) |
| **4. Community Feed** | Stoat Webhook | Receives verified JSON webhook posts (`HTTP 200`) with direct links to both Hindi & English PDFs. | Webhook URL stored ONLY in GAS Script Properties |
| **5. Web Portal & PWA** | GitHub Pages + Actions | Hosts the dark-mode default newspaper reader, inline PDF viewer, Open Graph/Twitter cards, real brand icon suite, and offline-ready PWA shell. | `DRIVE_FOLDER_ID` injected at build time from **GitHub Environment (`github-pages`)** |

---

## Related Documentation

- **[GitHub Environments & Secrets Setup](./SECRETS_AND_ENV_SETUP.md)** — How to configure `DRIVE_FOLDER_ID` safely without committing it to git.
- **[Google Apps Script Secrets & Triggers Setup](./GAS_SETUP.md)** — How to configure `PropertiesService` and activate twice-daily IST triggers.
- **[Security Policy](../SECURITY.md)** — Secret hygiene and incident response checklist.
