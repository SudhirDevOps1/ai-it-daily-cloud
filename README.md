# AI & IT DAILY — 100% Cloud-Automated Newspaper Ecosystem

[![Live Portal](https://img.shields.io/badge/GitHub%20Pages-Live%20Dark%20Mode%20Portal-3b82f6?style=for-the-badge)](https://sudhirdevops1.github.io/ai-it-daily-cloud/)
[![Zero Secrets](https://img.shields.io/badge/Security-Zero%20Hardcoded%20Secrets-10b981?style=for-the-badge)](./docs/SECRETS_AND_ENV_SETUP.md)
[![Schedule](https://img.shields.io/badge/IST%20Editions-09%3A00%20AM%20%26%2009%3A00%20PM-f59e0b?style=for-the-badge)](./docs/ECOSYSTEM_WORKFLOW.md)

**AI & IT DAILY** is a twice-daily (**09:00 AM** & **09:00 PM IST**), fact-checked **Hindi & English A4 PDF technology newspaper** published by **Sudhir Kumar** (`@SudhirDevOps1`) for Indian students, BCA learners, developers, and job seekers — running **100% in the cloud** with zero local cron jobs and zero credentials in git.

![AI & IT DAILY 100% Cloud Ecosystem Architecture](./docs/images/ecosystem-architecture.png)

---

## Live Portal Features (`site/`)

- **Dark Mode Default + Light Toggle**: Editorial midnight navy theme (`data-theme="dark"`) with `localStorage` persistence, `T` keyboard shortcut, and synced browser `theme-color`.
- **Zero-Secret Runtime Config**: `DRIVE_FOLDER_ID` is never committed to git; `.github/workflows/deploy-pages.yml` injects it at build time from **GitHub Environment (`github-pages`)** into `_site/config.json`.
- **Inline PDF Reader + Live Drive Archive**: Read Hindi & English PDFs directly inside the browser (with Fullscreen mode, Open in Drive, and Download actions) or browse the embedded live Google Drive folder.
- **Real Multi-Platform Brand Icons & PWA**: Full icon suite (`favicon.ico`, `favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `brand-icon.png`), `site.webmanifest`, `browserconfig.xml`, offline-ready `sw.js`, and branded `404.html` — with **zero emojis** in UI controls.
- **Open Graph, Twitter Card & SEO**: Custom 1200×630 `og-image.png`, `og:*` + `twitter:card` tags, `robots.txt`, `sitemap.xml`, and `NewsMediaOrganization` JSON-LD schema.

---

## Zero-Secret Security Architecture

![Zero-Secret DevSecOps Security Flow](./docs/images/security-architecture.png)

```mermaid
flowchart LR
    G["Gemini Cloud Schedules<br/>09:00 AM & 09:00 PM IST"] --> D["Google Drive Vault<br/>Hindi & English PDFs"]
    D --> GAS["Google Apps Script (Code.gs)<br/>Secrets in PropertiesService"]
    GAS --> ST["Stoat Channel Alerts<br/>JSON Webhook POST"]
    GHENV["GitHub Env: github-pages<br/>DRIVE_FOLDER_ID"] --> ACT["GitHub Actions<br/>CI Scan + Pages Deploy"]
    ACT --> WEB["GitHub Pages<br/>Dark-Mode Reader & PWA"]
    D -.-> WEB
```

---

## Complete Documentation

| Guide | What It Covers |
|---|---|
| **[1-Click Quick Start & All Links](./docs/QUICK_START_LINKS.md)** | Kahan se kya milega (`Code.gs` raw link, `DRIVE_FOLDER_ID`, `STOAT_WEBHOOK_URL`, `GAS_FEED_URL`, GitHub Env) |
| **[Ecosystem Workflow Guide](./docs/ECOSYSTEM_WORKFLOW.md)** | Full end-to-end flow of Gemini Cloud Schedules, Google Drive, GAS, Stoat, and GitHub Pages |
| **[GitHub Env & Secrets Setup](./docs/SECRETS_AND_ENV_SETUP.md)** | How to set `DRIVE_FOLDER_ID` in GitHub Environments/Secrets so zero IDs ever touch git |
| **[Google Apps Script Setup](./docs/GAS_SETUP.md)** | How to store `STOAT_WEBHOOK_URL` & `DRIVE_FOLDER_ID` in GAS `PropertiesService` + activate IST triggers |
| **[GitHub Workflows Reference](./.github/workflows/README.md)** | Details on `ci-validate.yml`, `deploy-pages.yml`, `update-edition.yml`, and `publish-stoat-backup.yml` |
| **[Security Policy](./SECURITY.md)** | Secret hygiene rules and token revocation steps |

---

## License

MIT License — see [LICENSE](./LICENSE).
