# GitHub Actions Backup Delivery (Optional)

> **Primary Active Pipeline:** Google Apps Script (`Code.gs`) handles cloud delivery at ~09:20 AM IST and ~09:20 PM IST.  
> Keep this directory as a **backup template only** — do **not** activate a duplicate cron schedule unless you turn off the Apps Script triggers first.

## Secrets to Configure (If You Switch to GitHub Actions)

Go to your **private** GitHub repository:

**Settings → Secrets and variables → Actions → New repository secret**

| Secret Name | Required? | Purpose |
| :--- | :--- | :--- |
| `STOAT_WEBHOOK_URL` | Yes | Stoat webhook URL for JSON message delivery |
| `STOAT_BOT_TOKEN` | Optional (future) | Enables direct PDF upload to Autumn CDN (`https://cdn.stoatusercontent.com/attachments`) |
| `GDRIVE_FOLDER_ID` | Optional | Drive folder ID (`1FGn0AeYMg0xcTT1Q-nDNk8CzgON5pdcC`) |

> Never commit any webhook URL, token, or Google service account key to git.

## Example Manual Workflow (`workflow_dispatch`)

When you are ready, you can create `.github/workflows/publish-stoat.yml` with a **manual** trigger first to test safely:

```yaml
name: Publish AI & IT DAILY to Stoat (Manual Backup)

on:
  workflow_dispatch:
    inputs:
      edition:
        description: "Edition (Morning or Night)"
        required: true
        type: choice
        options:
          - Morning
          - Night
      date:
        description: "Edition date (YYYY-MM-DD)"
        required: true
        type: string
      hindi_url:
        description: "Hindi PDF Google Drive URL"
        required: true
        type: string
      english_url:
        description: "English PDF Google Drive URL"
        required: true
        type: string

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - name: Send announcement to Stoat
        env:
          STOAT_WEBHOOK_URL: ${{ secrets.STOAT_WEBHOOK_URL }}
          STOAT_BOT_TOKEN: ${{ secrets.STOAT_BOT_TOKEN }}
        run: |
          python scripts/publish_to_stoat.py \
            --edition "${{ inputs.edition }}" \
            --date "${{ inputs.date }}" \
            --hindi-url "${{ inputs.hindi_url }}" \
            --english-url "${{ inputs.english_url }}"
```

## Note on Direct PDF Upload (`STOAT_BOT_TOKEN`)

Verified Stoat API (`0.16.6`) behavior:
- JSON POST (`{"content": "..."}`) to a webhook URL works (`HTTP 200 OK`).
- Direct `multipart/form-data` upload to a webhook URL fails (`HTTP 400 Bad Request`).
- Unauthenticated upload to Autumn (`/attachments`) fails (`HTTP 401 NotAuthenticated`).

`scripts/publish_to_stoat.py` includes an `upload_pdf_to_autumn()` helper ready for future use if you later add `STOAT_BOT_TOKEN` to GitHub Secrets.
