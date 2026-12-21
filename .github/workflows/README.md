# GitHub Actions Workflows

> **Primary Active Pipeline:** Google Apps Script ([Code.gs](../../Code.gs)) handles automated daily cloud delivery (~09:20 AM & ~09:20 PM IST).  
> The backup publish workflow here is **manual-only (`workflow_dispatch`)** so there is **no duplicate schedule** spamming your Stoat channel.

## Active Workflows

| File | Trigger | Purpose |
| :--- | :--- | :--- |
| [ci-validate.yml](./ci-validate.yml) | Push / PR / Manual | Py compile, Python unit tests, Node behaviour tests (`tests/`), `Code.gs` syntax, `appsscript.json` validity, dry-run formatter, and secret/personal-ID scan ([scan_secrets.py](../../scripts/scan_secrets.py)) |
| [publish-stoat-backup.yml](./publish-stoat-backup.yml) | Manual (`workflow_dispatch`) | Backup Stoat publisher (`dry_run` defaults to `true`; inputs are validated with a dry-run before any live send; runs in the `stoat-publish` environment) |
| [deploy-pages.yml](./deploy-pages.yml) | Push to `main` (`site/**`) / Manual | Builds `_site/` with runtime `config.json` from the `github-pages` environment (`DRIVE_FOLDER_ID`, `GAS_FEED_URL`) and deploys the portal + product tour in [`site/`](../../site/index.html) to GitHub Pages (SHA-pinned actions, `pages: write` + `id-token: write`) |
| [update-edition.yml](./update-edition.yml) | Manual (`workflow_dispatch`) | Appends a new edition entry to [`site/editions.json`](../../site/editions.json) as a static fallback for the portal archive |
| [dependabot.yml](../dependabot.yml) | Monthly | Keeps GitHub Actions versions up to date (SHA-pinned actions included) |

## Secrets to Configure (Private Repo Only)

Go to: **Repository Settings → Secrets and variables → Actions → New repository secret**

| Secret Name | Required? | Purpose |
| :--- | :--- | :--- |
| `STOAT_WEBHOOK_URL` | For live backup sends | Stoat webhook URL for JSON message delivery |
| `STOAT_BOT_TOKEN` | Optional (future) | Enables direct PDF upload to Autumn CDN (`https://cdn.stoatusercontent.com/attachments`) |
| `GDRIVE_FOLDER_ID` | Optional | Your own Drive folder ID (from its URL — never commit a real ID; not read by the backup workflow) |

> Never hardcode any webhook URL, token, Drive folder ID, or credential in workflow files or scripts.
> `python scripts/scan_secrets.py` fails CI if a real-looking webhook URL, API key, private key, or personal Drive folder ID lands in a tracked file.

## How to Run the Backup Publisher Safely

1. Open the **Actions** tab in your private repo.
2. Select **Backup — Publish AI & IT DAILY to Stoat**.
3. Click **Run workflow**.
4. First test with **`dry_run: true`** to preview the formatted message in logs (inputs are validated by a dry-run step automatically).
5. Once satisfied (and `STOAT_WEBHOOK_URL` secret is set), run again with **`dry_run: false`**. The job uses the `stoat-publish` environment — add required reviewers there if you want an approval gate.

## Note on Direct PDF Upload (`STOAT_BOT_TOKEN`)

Verified Stoat API (`0.16.6`) behavior:
- JSON POST (`{"content": "..."}`) to a webhook URL works (`HTTP 200 OK`).
- Direct `multipart/form-data` upload to a webhook URL fails (`HTTP 400 Bad Request`).
- Unauthenticated upload to Autumn (`/attachments`) fails (`HTTP 401 NotAuthenticated`).
