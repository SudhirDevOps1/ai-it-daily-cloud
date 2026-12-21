# Operations Runbook

> Day-2 operations guide: what "healthy" looks like, how alerts work, and what to do for each failure mode.

## Daily timeline (IST)

| Time | What happens | Where to look |
| :--- | :--- | :--- |
| ~09:00 AM | Gemini Cloud Schedule researches and uploads Morning PDFs | Gemini schedules, Drive folder |
| ~09:20 AM | `checkAndPublishMorning` announces Morning edition | Stoat channel, Apps Script **Executions** |
| ~09:00 PM | Gemini Cloud Schedule researches and uploads Night PDFs | Gemini schedules, Drive folder |
| ~09:20 PM | `checkAndPublishNight` announces Night edition | Stoat channel, Apps Script **Executions** |

> Apps Script time triggers are approximate — a run may fire later than 09:20. That is normal.

## Health check (30 seconds)

1. Stoat channel shows one `📰 AI & IT DAILY` message per edition, with clickable Hindi + English links.
2. Apps Script → **Executions** shows the latest trigger run finished with `Done. Published: …`.
3. No `⚠️ AI & IT DAILY delivery alert` message and no `[ALERT]` lines in the execution log.

Optional read-only diagnostic from the Apps Script editor: run **`listDrivePdfsStatus`** — it logs each edition with `[POSTED]`/`[NEW]`, `[ANNOUNCED]`/`[NOT ANNOUNCED]`, and `[STALE]`.

## Alerting

| Channel | When | Configuration |
| :--- | :--- | :--- |
| Execution log `[ALERT]` | Always | none |
| Email | Delivery failure or missing edition | Set `ALERT_EMAIL` Script Property |
| Stoat message `⚠️ …` | Same, best-effort | Uses `STOAT_WEBHOOK_URL` |

Alerts have a **1-hour cooldown** (`LAST_ALERT_MS`) to avoid channel/email spam during an outage.

## Incident playbook

### 1. No message in Stoat at the usual time
1. Check Apps Script → **Executions** for the latest `checkAndPublishMorning` / `checkAndPublishNight` run.
2. If no run: open **Triggers** and verify two daily triggers exist. If missing, run `setupTriggers()` once.
3. If run shows `No matching AI_IT_DAILY PDF files found`: check the Gemini Cloud Schedule ran and the filenames match the contract (see [ARCHITECTURE.md §3](./ARCHITECTURE.md#3-file-naming-contract)).
4. If run shows `locked: true` repeatedly: another execution is stuck — wait for the 6-minute GAS limit to end it, then re-run.
5. If run shows `Missing … edition` alert: Gemini did not upload. Re-run the Gemini schedule or upload the PDFs manually, then run `checkAndPublishNewEditions()`.

### 2. `⚠️ … Delivery failed` alert
1. Read the HTTP status in the alert / log:
   - `400/401/403/404` → webhook URL is wrong or revoked. Regenerate the webhook in Stoat, update `STOAT_WEBHOOK_URL`, then re-run `checkAndPublishNewEditions()`.
   - `429` or `5xx` after 3 retries → Stoat outage or rate limit. Wait a few minutes and re-run `checkAndPublishNewEditions()`; history was not updated, so it will retry cleanly.
2. Re-running is always safe — already-posted files and editions are skipped.

### 3. Duplicate-looking message
- A short `🔄 AI & IT DAILY — Update` is **expected** when a second language or corrected PDF is uploaded after the first announcement. It contains only the new link(s).
- A genuinely duplicated **full** announcement means two runs raced or history was cleared. Check **Triggers** for duplicates (`setupTriggers()` fixes this — it removes managed triggers first) and check `POSTED_FILE_IDS` / `POSTED_EDITION_KEYS` in Script Properties.

### 4. Old edition never announced
- Editions older than **1 day (IST)** are intentionally skipped (`MAX_EDITION_AGE_DAYS`). To announce something older manually, use the **Backup — Publish AI & IT DAILY to Stoat** workflow with the Drive links.

### 5. `Missing Script Property …`
- Add the property under **Project Settings → Script Properties**. `STOAT_WEBHOOK_URL` must start with `https://`.

### 6. Permission prompt after an update
- The manifest added `script.send_mail` for optional `ALERT_EMAIL`. Open the editor, run `testLatestPdf` once, and approve the new permission.

### 7. Friends/readers can't open the Drive links
- Set the Drive folder to **Anyone with the link → Viewer** (never Editor). For a private channel, keep it Restricted and use the same Google account.

### 8. `POSTED_FILE_IDS_CORRUPT` appeared
- A stored JSON property was unreadable; the raw value was copied to `POSTED_FILE_IDS_CORRUPT` for inspection and the run continued with an empty list. Because of the freshness gate, at most today's/yesterday's editions can be re-announced. Inspect the backup value if you need to reconstruct history.

## Maintenance tasks

| Task | How |
| :--- | :--- |
| Rotate the Stoat webhook | Regenerate in Stoat → update `STOAT_WEBHOOK_URL` in Script Properties and GitHub Secrets |
| Re-announce existing PDFs | Run `resetPostedHistory()` in Apps Script (or the backup workflow with links) |
| Re-create triggers | Run `setupTriggers()` once (idempotent — removes managed triggers first) |
| Disable automation temporarily | Run `removeTriggers()` |
| Pause alerts | Remove `ALERT_EMAIL`; alerts still log and post best-effort |
| Test delivery without history changes | Run `testLatestPdf()` in Apps Script, or the backup workflow with `dry_run: true` |
| Manual catch-up publish | Actions → **Backup — Publish AI & IT DAILY to Stoat** → fill links → `dry_run: true` preview → `dry_run: false` |
| Upgrade dependencies | Dependabot PRs (actions are SHA-pinned); run the test suite locally before merging |

## Backup workflow reference

Manual-only (`workflow_dispatch`) so it never duplicates the automatic GAS delivery.

| Input | Notes |
| :--- | :--- |
| `edition` | `Morning` or `Night` |
| `date` | Real `YYYY-MM-DD` date (validated) |
| `hindi_url`, `english_url`, `legacy_url` | At least one required; must be `http(s)://` |
| `dry_run` | Default `true`; inputs are always validated with a dry-run step first |

The job runs in the `stoat-publish` environment. Add required reviewers there if you want a manual approval gate before live posts.

## Rollback

- **Config change broke delivery?** Restore the previous Script Properties values and re-run `checkAndPublishNewEditions()`.
- **Code change broke delivery?** Apps Script keeps **Project History** — restore the previous `Code.gs` version and re-run `setupTriggers()` if needed. GitHub backups are in git history.
- **Bad message posted?** Stoat messages sent via webhook cannot be edited by this project; delete the message in Stoat manually and fix the source PDF/URL before re-running.
