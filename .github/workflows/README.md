# GitHub Actions Workflows

> **Primary Active Pipeline:** Google Apps Script ([Code.gs](../../Code.gs)) handles automated daily cloud delivery (~09:20 AM & ~09:20 PM IST).  
> The backup publish workflow here is **manual-only (`workflow_dispatch`)** so there is **no duplicate schedule** spamming your Stoat channel.

## Active Workflows

| File | Trigger | Purpose |
| :--- | :--- | :--- |
| [ci-validate.yml](./ci-validate.yml) | Push / PR / Manual | Checks `Code.gs` syntax, `appsscript.json` validity, `publish_to_stoat.py` compile + dry-run, and scans tracked files for leaked secrets |
| [publish-stoat-backup.yml](./publish-stoat-backup.yml) | Manual (`workflow_dispatch`) | Backup Stoat publisher (`dry_run` defaults to `true` for safety) |
| [dependabot.yml](../dependabot.yml) | Monthly | Keeps GitHub Actions versions up to date |

## Secrets to Configure (Private Repo Only)

Go to: **Repository Settings → Secrets and variables → Actions → New repository secret**

| Secret Name | Required? | Purpose |
| :--- | :--- | :--- |
| `STOAT_WEBHOOK_URL` | For live backup sends | Stoat webhook URL for JSON message delivery |
| `STOAT_BOT_TOKEN` | Optional (future) | Enables direct PDF upload to Autumn CDN (`https://cdn.stoatusercontent.com/attachments`) |
| `GDRIVE_FOLDER_ID` | Optional | Drive folder ID (`1FGn0AeYMg0xcTT1Q-nDNk8CzgON5pdcC`) |

> Never hardcode any webhook URL, token, or credential in workflow files or scripts.

## How to Run the Backup Publisher Safely

1. Open the **Actions** tab in your private repo.
2. Select **Backup — Publish AI & IT DAILY to Stoat**.
3. Click **Run workflow**.
4. First test with **`dry_run: true`** to preview the formatted message in logs.
5. Once satisfied (and `STOAT_WEBHOOK_URL` secret is set), run again with **`dry_run: false`**.

## Note on Direct PDF Upload (`STOAT_BOT_TOKEN`)

Verified Stoat API (`0.16.6`) behavior:
- JSON POST (`{"content": "..."}`) to a webhook URL works (`HTTP 200 OK`).
- Direct `multipart/form-data` upload to a webhook URL fails (`HTTP 400 Bad Request`).
- Unauthenticated upload to Autumn (`/attachments`) fails (`HTTP 401 NotAuthenticated`).
