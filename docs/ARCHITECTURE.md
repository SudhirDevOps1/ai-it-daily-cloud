# Architecture

> Deep dive into how **AI & IT DAILY** works end-to-end: components, state, message contracts, failure handling and security boundaries.

## 1. Component map

| Layer | Runtime | Responsibility | Cost |
| :--- | :--- | :--- | :--- |
| **Research & Publishing** | Gemini Cloud Schedules (09:00 AM & 09:00 PM IST) | Live web research, fact-checking, writing, Hindi + English PDF generation, upload to Google Drive | Free tier |
| **Delivery Engine** | Google Apps Script — `Code.gs` (~09:20 AM & ~09:20 PM IST) | Detects new PDFs, applies anti-spam rules, announces to Stoat with clickable Drive links | Free |
| **Backup Publisher** | GitHub Actions — `publish-stoat-backup.yml` (manual) | Manual re-publish / catch-up announcement via `scripts/publish_to_stoat.py` | Free |
| **Quality Gates** | GitHub Actions — `ci-validate.yml` | Syntax, unit/behaviour tests, dry-run formatting, secret & personal-ID scan | Free |

```mermaid
flowchart LR
    A["Gemini Cloud Schedules<br/>09:00 AM & 09:00 PM IST"] --> B["Fresh live research<br/>+ fact-checking"]
    B --> C["Dual A4 PDFs<br/>Hindi + English"]
    C --> D["Google Drive folder<br/>GDRIVE_FOLDER_ID"]
    D --> E["Apps Script · Code.gs<br/>~09:20 AM & ~09:20 PM IST"]
    E --> F["Stoat channel<br/>STOAT_WEBHOOK_URL"]
    E -. "failure / missing edition" .-> G["Alert: log · email · Stoat"]
```

## 2. Delivery sequence

```mermaid
sequenceDiagram
    autonumber
    participant T as Time trigger (09:20 / 21:20 IST)
    participant GAS as Code.gs
    participant Drive as Google Drive
    participant Props as Script Properties
    participant Stoat as Stoat webhook

    T->>GAS: checkAndPublishMorning() / checkAndPublishNight()
    GAS->>GAS: LockService.tryLock(30s)
    GAS->>Props: Read POSTED_FILE_IDS, POSTED_EDITION_KEYS
    GAS->>Drive: searchFiles(mimeType=pdf, modifiedDate > today-4d)
    Drive-->>GAS: Candidate files (fallback: full folder scan)
    GAS->>GAS: Group by date + Morning/Night, keep newest duplicate
    loop Each edition (chronological)
        GAS->>GAS: Skip if stale (> 1 day old)
        GAS->>GAS: Skip if no pending file IDs
        GAS->>Stoat: POST full announcement OR short Update
        alt 2xx
            GAS->>Props: Save posted file IDs + edition key
        else 429 / 5xx
            GAS->>Stoat: Retry up to 3x (exponential backoff, Retry-After)
            GAS->>GAS: On final failure → sendAlert_()
        end
    end
    GAS->>GAS: Alert if today's expected edition is missing
    GAS->>GAS: releaseLock()
```

## 3. File naming contract

| Pattern | Meaning |
| :--- | :--- |
| `AI_IT_DAILY_YYYY-MM-DD_Morning_Hindi.pdf` | Morning edition, Hindi |
| `AI_IT_DAILY_YYYY-MM-DD_Morning_English.pdf` | Morning edition, English |
| `AI_IT_DAILY_YYYY-MM-DD_Night_Hindi.pdf` | Night edition, Hindi |
| `AI_IT_DAILY_YYYY-MM-DD_Night_English.pdf` | Night edition, English |
| `AI_IT_DAILY_YYYY-MM-DD_Morning.pdf` | Legacy single-PDF fallback (used when no language-suffixed files exist) |

Rules enforced by `Code.gs`:

- Matching is case-insensitive; filenames are trimmed.
- Dates must be **real calendar dates** (`2026-02-31` is rejected and logged).
- If duplicate files exist for the same edition + language, the **newest** (`getLastUpdated`) wins.
- Trashed files and unrelated PDFs are ignored.

## 4. State model (Script Properties)

| Property | Contents | Bound | Purpose |
| :--- | :--- | :--- | :--- |
| `GDRIVE_FOLDER_ID` | Drive folder ID | — | Source folder (config) |
| `STOAT_WEBHOOK_URL` | `https://…` webhook URL | — | Delivery target (config, redacted from logs) |
| `ALERT_EMAIL` | Email address | — | Optional failure alerts (config) |
| `POSTED_FILE_IDS` | JSON array of Drive file IDs | newest 150 | Per-file idempotency |
| `POSTED_EDITION_KEYS` | JSON array of `YYYY-MM-DD\|Morning/Night` | newest 150 | Full-announcement-once guard |
| `LAST_ALERT_MS` | Epoch ms | — | Alert cooldown (1 hour) |
| `<KEY>_CORRUPT` | Raw corrupt value | 8 KB | Forensics backup if JSON ever breaks |

**Why two tracking lists?** File IDs guarantee no PDF link is posted twice. Edition keys guarantee a full announcement is sent **once per edition**, so a late-arriving language becomes a compact `🔄 Update` instead of a duplicate full announcement.

All lists are capped so the JSON value stays far below the Apps Script 9 KB property limit.

## 5. Message contracts

**Full announcement (first time an edition is seen):**

```text
📰 AI & IT DAILY
Morning Edition | 21 Dec 2026 | 09:00 AM IST
Today's technology newspaper is ready in Hindi & English!
🌍 Global Tech | 🤖 AI | 🇮🇳 India | 📍 Bihar | 💻 Developer News | 🎯 Jobs

🇮🇳 Hindi PDF: https://drive.google.com/file/d/<ID>/view?usp=sharing
🇬🇧 English PDF: https://drive.google.com/file/d/<ID>/view?usp=sharing

🌐 Website: https://sudhirdevops1.github.io/ai-it-daily-cloud/
```

**Update (PDF added after the edition was already announced):**

```text
🔄 AI & IT DAILY — Update
Morning Edition | 21 Dec 2026
New PDF(s) added to this edition:

🇬🇧 English PDF: https://drive.google.com/file/d/<ID>/view?usp=sharing

🌐 Website: https://sudhirdevops1.github.io/ai-it-daily-cloud/
```

**Alert (delivery failure or missing edition):** starts with `⚠️ AI & IT DAILY delivery alert`, is logged with `[ALERT]`, emailed when `ALERT_EMAIL` is set, and posted to Stoat best-effort (1-hour cooldown).

## 6. Failure handling

| Condition | Behaviour |
| :--- | :--- |
| HTTP 429 or 5xx from Stoat | Up to 3 attempts; exponential backoff 2s → 4s; `Retry-After` honoured (1–30s) |
| Network error | Same retry policy, error redacted |
| HTTP 4xx (non-429) | Fail fast, no retry, alert raised |
| Permanent failure | History untouched → the next run retries automatically |
| Missing expected edition for today | Alert (trigger runs pass `'Morning'` / `'Night'` as expected edition) |
| Overlapping runs | `LockService` script lock (30s timeout); the second run exits with `locked: true` |
| Drive search fails or returns nothing | Fallback to full `getFilesByType(PDF)` scan — never silently skips files |
| Corrupt history JSON | Raw value copied to `<KEY>_CORRUPT`, logged, empty list used (bounded by freshness gate) |
| Webhook URL not `https://` | Configuration error thrown before any request |

## 7. Anti-spam rules

1. **One full announcement per edition** — tracked by `POSTED_EDITION_KEYS`.
2. **No duplicate file links** — tracked by `POSTED_FILE_IDS`.
3. **Freshness window** — editions older than `MAX_EDITION_AGE_DAYS` (1 day, IST) are never announced.
4. **Windowed Drive scan** — only PDFs modified in the last `SCAN_WINDOW_DAYS` (4 days) are queried.
5. **Ordering** — editions are processed chronologically; Morning before Night.

## 8. Security model

- **Zero secrets in code.** Webhook URL, folder ID and optional alert email live only in Script Properties / GitHub Secrets.
- **Least-privilege OAuth scopes** (`appsscript.json`):
  - `drive.readonly` — read PDF metadata only
  - `script.external_request` — call the Stoat webhook
  - `script.scriptapp` — manage its own triggers
  - `script.send_mail` — optional alert email
- **Redaction** — `redactSecrets_()` (GAS) and `redact_secrets()` (Python) strip webhook URLs and token-like headers from every log/error.
- **CI enforcement** — `scripts/scan_secrets.py` fails the build on webhook URLs, API keys, private keys, tokens, tracked `.env` files, and personal Drive folder/file IDs.
- **Plain-HTTP refusal** — both runtimes refuse non-`https://` webhook URLs.
- **Supply chain** — GitHub Actions are pinned to commit SHAs; Dependabot keeps them fresh.

## 9. Design trade-offs

| Decision | Why | Cost |
| :--- | :--- | :--- |
| Drive links instead of PDF upload to Stoat | Verified: webhook JSON works, multipart upload fails (400), Autumn upload requires a bot token (401) | Readers need Drive view access |
| Script Properties instead of a database | Zero setup, free, well within size limits at 2 editions/day | History bounded to 150 entries |
| Two tracking lists | Clean separation of per-file and per-edition semantics | Slightly more state |
| GAS triggers with `nearMinute(20)` | Native cloud scheduling, no external scheduler | Google jitter — delivery can be later than 09:20 |
| Freshness gate (1 day) | Prevents backfill spam after downtime | A missed edition is not auto-announced days later |

## 10. Extending the system

- **Add a language:** extend `EDITION_LANG_REGEX` and `buildStoatMessage_` / `buildStoatUpdateMessage_`, update the Gemini prompt filenames, add a test in `tests/code_gs.test.js`.
- **Direct PDF upload (future):** `upload_pdf_to_autumn()` in `scripts/publish_to_stoat.py` is ready and tested against a local HTTP server; wire it to `STOAT_BOT_TOKEN` when you want Stoat-hosted attachments.
- **Another channel:** add a delivery helper next to `sendToStoatWithRetry_()` and call it from `runDeliveryCycle_()`.
