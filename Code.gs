/**
 * ============================================================================
 * AI & IT DAILY — Cloud Delivery Layer (Google Apps Script)
 * Author: Sudhir Kumar (Asia/Kolkata IST)
 * ============================================================================
 *
 * PURPOSE:
 *   Scans the Google Drive folder where Gemini Cloud Schedules upload
 *   the twice-daily Hindi & English PDF editions of "AI & IT DAILY",
 *   and posts ONE clean announcement message per edition to Stoat via
 *   JSON webhook (`{"content": "..."}`).
 *
 * DIVISION OF WORK (100% CLOUD — NO LOCAL CRON):
 *   - Part A (Gemini Cloud Schedules): Research, PDF generation, Drive upload
 *       ~09:00 AM IST (Morning) & ~09:00 PM IST (Night).
 *   - Part B (This Script): Checks Drive at ~09:20 AM IST & ~09:20 PM IST
 *       and announces new PDFs to Stoat with clickable Google Drive links.
 *
 * SECURITY RULES:
 *   - NEVER hardcode any webhook URL, bot token, or personal Drive folder ID.
 *   - Store configuration ONLY in:
 *       Project Settings -> Script Properties:
 *         - STOAT_WEBHOOK_URL = your Stoat webhook URL
 *         - GDRIVE_FOLDER_ID  = your Google Drive folder ID (from folder URL)
 *   - This script automatically redacts webhook URLs/tokens from logs/errors.
 *
 * DRIVE SHARING NOTE:
 *   - Private to me (Restricted): Only YOUR logged-in Google account can open
 *     the PDF links posted in Stoat. Best if the Stoat channel is just for you.
 *   - Anyone with the link (Viewer): Required if other readers/friends in the
 *     Stoat channel should be able to open the Hindi & English PDFs directly.
 *
 * VERIFIED STOAT (REVOLT) API FACTS:
 *   - JSON POST (`{"content": "..."}`) to a Stoat webhook works (HTTP 200).
 *   - Direct multipart PDF upload to a Stoat webhook fails (HTTP 400).
 *   - Unauthenticated Autumn (`/attachments`) upload fails (HTTP 401).
 *   - Therefore, posting Drive PDF links via JSON webhook is the primary,
 *     most reliable delivery method.
 * ============================================================================
 */

const CONFIG = Object.freeze({
  TIMEZONE: 'Asia/Kolkata',
  FOLDER_PROPERTY_KEY: 'GDRIVE_FOLDER_ID',
  WEBHOOK_PROPERTY_KEY: 'STOAT_WEBHOOK_URL',
  POSTED_IDS_PROPERTY_KEY: 'POSTED_FILE_IDS',
  MAX_POSTED_IDS: 150, // Keeps Script Property safely under GAS 9 KB value limit
  MAX_RETRIES: 3,
  RETRY_BASE_DELAY_MS: 2000,
  MORNING_TRIGGER_HOUR: 9,
  NIGHT_TRIGGER_HOUR: 21,
  TRIGGER_MINUTE: 20,
  CATCHUP_MINUTE: 45, // Safety catch-up if dual PDFs finish slightly after :20
});

// Matches: AI_IT_DAILY_2026-12-21_Morning_Hindi.pdf
const EDITION_LANG_REGEX = /^AI_IT_DAILY_(\d{4}-\d{2}-\d{2})_(Morning|Night)_(Hindi|English)\.pdf$/i;

// Legacy single-PDF fallback: AI_IT_DAILY_2026-12-21_Morning.pdf
const EDITION_LEGACY_REGEX = /^AI_IT_DAILY_(\d{4}-\d{2}-\d{2})_(Morning|Night)\.pdf$/i;

/**
 * Trigger handler for the ~09:20 AM IST Morning run.
 */
function checkAndPublishMorning() {
  Logger.log('[Morning Trigger] Starting check in %s...', CONFIG.TIMEZONE);
  checkAndPublishNewEditions();
}

/**
 * Trigger handler for the ~09:20 PM IST Night run.
 */
function checkAndPublishNight() {
  Logger.log('[Night Trigger] Starting check in %s...', CONFIG.TIMEZONE);
  checkAndPublishNewEditions();
}

/**
 * Main entry point: scans the Drive folder, groups PDFs by Date + Edition,
 * skips already-posted Drive File IDs, and announces each pending edition
 * once to Stoat.
 */
function checkAndPublishNewEditions() {
  const folderId = getFolderId_();
  const webhookUrl = getWebhookUrl_();
  const postedIds = loadPostedFileIds_();
  const postedSet = new Set(postedIds);

  const grouped = scanAndGroupEditions_(folderId);
  const keys = Object.keys(grouped).sort(); // Chronological: YYYY-MM-DD|Morning before Night

  if (keys.length === 0) {
    Logger.log('No matching AI_IT_DAILY PDF files found in Drive folder.');
    return { publishedCount: 0, skippedCount: 0 };
  }

  let publishedCount = 0;
  let skippedCount = 0;

  keys.forEach((key) => {
    const edition = grouped[key];
    const pending = getPendingFilesForEdition_(edition, postedSet);

    if (pending.filesToMark.length === 0) {
      skippedCount += 1;
      return;
    }

    const message = buildStoatMessage_(edition, pending);
    const result = sendToStoatWithRetry_(webhookUrl, message);

    if (result.ok) {
      pending.filesToMark.forEach((fileId) => {
        if (!postedSet.has(fileId)) {
          postedIds.push(fileId);
          postedSet.add(fileId);
        }
      });
      savePostedFileIds_(postedIds);
      publishedCount += 1;
      Logger.log(
        'Published %s %s (HTTP %s, files marked: %s).',
        edition.dateStr,
        edition.editionName,
        result.statusCode,
        pending.filesToMark.length
      );
    } else {
      Logger.log(
        'Failed to publish %s %s (HTTP %s): %s',
        edition.dateStr,
        edition.editionName,
        result.statusCode,
        result.error
      );
    }
  });

  Logger.log(
    'Done. Published editions: %s | Already posted/skipped: %s',
    publishedCount,
    skippedCount
  );
  return { publishedCount, skippedCount };
}

/**
 * Manual test function: finds the MOST RECENT edition in the Drive folder
 * and sends a test announcement to Stoat WITHOUT marking it as posted
 * in Script Properties (so scheduled tracking stays untouched).
 */
function testLatestPdf() {
  const folderId = getFolderId_();
  const webhookUrl = getWebhookUrl_();
  const grouped = scanAndGroupEditions_(folderId);
  const keys = Object.keys(grouped).sort();

  if (keys.length === 0) {
    throw new Error(
      'No matching AI_IT_DAILY PDF files found in folder: ' + folderId
    );
  }

  const latestKey = keys[keys.length - 1];
  const latestEdition = grouped[latestKey];

  const payloadFiles = {
    hindi: latestEdition.hindi || null,
    english: latestEdition.english || null,
    legacy: latestEdition.legacy || null,
    filesToMark: [],
  };

  const message = buildStoatMessage_(latestEdition, payloadFiles);
  Logger.log(
    'Sending test announcement for %s %s (does NOT update POSTED_FILE_IDS)...',
    latestEdition.dateStr,
    latestEdition.editionName
  );

  const result = sendToStoatWithRetry_(webhookUrl, message);
  if (!result.ok) {
    throw new Error(
      'Stoat test failed (HTTP ' + result.statusCode + '): ' + result.error
    );
  }

  Logger.log('Test delivery succeeded (HTTP %s)! Check your Stoat channel.', result.statusCode);
}

/**
 * Read-only diagnostic helper: logs all detected PDFs and whether each
 * Drive File ID is already recorded as posted.
 */
function listDrivePdfsStatus() {
  const folderId = getFolderId_();
  const postedSet = new Set(loadPostedFileIds_());
  const grouped = scanAndGroupEditions_(folderId);
  const keys = Object.keys(grouped).sort();

  if (keys.length === 0) {
    Logger.log('No matching AI_IT_DAILY PDF files found.');
    return;
  }

  keys.forEach((key) => {
    const ed = grouped[key];
    const parts = [];
    if (ed.hindi) {
      parts.push('Hindi=' + ed.hindi.name + (postedSet.has(ed.hindi.id) ? ' [POSTED]' : ' [NEW]'));
    }
    if (ed.english) {
      parts.push('English=' + ed.english.name + (postedSet.has(ed.english.id) ? ' [POSTED]' : ' [NEW]'));
    }
    if (ed.legacy) {
      parts.push('Legacy=' + ed.legacy.name + (postedSet.has(ed.legacy.id) ? ' [POSTED]' : ' [NEW]'));
    }
    Logger.log('%s | %s -> %s', ed.dateStr, ed.editionName, parts.join(' ; '));
  });
}

/**
 * Registers cloud-only daily IST triggers for:
 *   - ~09:20 AM IST (Morning Edition check)
 *   - ~09:20 PM IST (Night Edition check)
 *
 * Safely removes existing triggers for these handlers first to prevent duplicates.
 * Run this function ONCE from the Apps Script editor.
 */
function setupTriggers() {
  removeTriggers();

  ScriptApp.newTrigger('checkAndPublishMorning')
    .timeBased()
    .everyDays(1)
    .atHour(CONFIG.MORNING_TRIGGER_HOUR)
    .nearMinute(CONFIG.TRIGGER_MINUTE)
    .inTimezone(CONFIG.TIMEZONE)
    .create();

  ScriptApp.newTrigger('checkAndPublishNight')
    .timeBased()
    .everyDays(1)
    .atHour(CONFIG.NIGHT_TRIGGER_HOUR)
    .nearMinute(CONFIG.TRIGGER_MINUTE)
    .inTimezone(CONFIG.TIMEZONE)
    .create();

  // Safety catch-up triggers (~09:45 AM & ~09:45 PM IST) — safe due to POSTED_FILE_IDS dedup
  ScriptApp.newTrigger('checkAndPublishMorning')
    .timeBased()
    .everyDays(1)
    .atHour(CONFIG.MORNING_TRIGGER_HOUR)
    .nearMinute(CONFIG.CATCHUP_MINUTE)
    .inTimezone(CONFIG.TIMEZONE)
    .create();

  ScriptApp.newTrigger('checkAndPublishNight')
    .timeBased()
    .everyDays(1)
    .atHour(CONFIG.NIGHT_TRIGGER_HOUR)
    .nearMinute(CONFIG.CATCHUP_MINUTE)
    .inTimezone(CONFIG.TIMEZONE)
    .create();

  Logger.log(
    'Triggers created in %s: Morning (~0%s:%s AM IST) & Night (~%s:%s IST).',
    CONFIG.TIMEZONE,
    CONFIG.MORNING_TRIGGER_HOUR,
    CONFIG.TRIGGER_MINUTE,
    CONFIG.NIGHT_TRIGGER_HOUR,
    CONFIG.TRIGGER_MINUTE
  );
}

/**
 * Removes all triggers created by setupTriggers().
 */
function removeTriggers() {
  const managedHandlers = new Set([
    'checkAndPublishMorning',
    'checkAndPublishNight',
    'checkAndPublishNewEditions',
  ]);

  let removed = 0;
  ScriptApp.getProjectTriggers().forEach((trigger) => {
    if (managedHandlers.has(trigger.getHandlerFunction())) {
      ScriptApp.deleteTrigger(trigger);
      removed += 1;
    }
  });

  if (removed > 0) {
    Logger.log('Removed %s existing trigger(s).', removed);
  }
}

/**
 * Optional manual utility: clears stored POSTED_FILE_IDS history.
 * Use ONLY if you intentionally want existing PDFs to be treated as unposted.
 */
function resetPostedHistory() {
  PropertiesService.getScriptProperties().deleteProperty(CONFIG.POSTED_IDS_PROPERTY_KEY);
  Logger.log('Cleared %s from Script Properties.', CONFIG.POSTED_IDS_PROPERTY_KEY);
}

/* ============================================================================
 * INTERNAL HELPERS (private by GAS trailing-underscore convention)
 * ========================================================================== */

/**
 * Reads GDRIVE_FOLDER_ID from Script Properties.
 */
function getFolderId_() {
  const folderId = (
    PropertiesService.getScriptProperties().getProperty(CONFIG.FOLDER_PROPERTY_KEY) || ''
  ).trim();

  if (!folderId) {
    throw new Error(
      'Missing Script Property "' +
        CONFIG.FOLDER_PROPERTY_KEY +
        '". Add your Google Drive folder ID in Project Settings -> Script Properties.'
    );
  }
  return folderId;
}

/**
 * Reads STOAT_WEBHOOK_URL from Script Properties without exposing it.
 */
function getWebhookUrl_() {
  const url = (
    PropertiesService.getScriptProperties().getProperty(CONFIG.WEBHOOK_PROPERTY_KEY) || ''
  ).trim();

  if (!url) {
    throw new Error(
      'Missing Script Property "' +
        CONFIG.WEBHOOK_PROPERTY_KEY +
        '". Add it in Project Settings -> Script Properties.'
    );
  }
  return url;
}

/**
 * Loads previously posted Drive File IDs from Script Properties.
 */
function loadPostedFileIds_() {
  const raw = PropertiesService.getScriptProperties().getProperty(
    CONFIG.POSTED_IDS_PROPERTY_KEY
  );
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch (err) {
    Logger.log('Warning: Could not parse %s; resetting to empty list.', CONFIG.POSTED_IDS_PROPERTY_KEY);
    return [];
  }
}

/**
 * Persists posted Drive File IDs (trimmed to the most recent MAX_POSTED_IDS).
 */
function savePostedFileIds_(ids) {
  const trimmed =
    ids.length > CONFIG.MAX_POSTED_IDS
      ? ids.slice(ids.length - CONFIG.MAX_POSTED_IDS)
      : ids;

  PropertiesService.getScriptProperties().setProperty(
    CONFIG.POSTED_IDS_PROPERTY_KEY,
    JSON.stringify(trimmed)
  );
}

/**
 * Scans the Drive folder for PDFs and groups them by `YYYY-MM-DD|Edition`.
 * If duplicate files exist for the same edition+language, keeps the newest.
 */
function scanAndGroupEditions_(folderId) {
  const folder = DriveApp.getFolderById(folderId);
  const files = folder.getFilesByType(MimeType.PDF);
  const grouped = {};

  while (files.hasNext()) {
    const file = files.next();
    if (file.isTrashed()) continue;

    const name = file.getName().trim();
    const langMatch = name.match(EDITION_LANG_REGEX);
    const legacyMatch = !langMatch ? name.match(EDITION_LEGACY_REGEX) : null;

    if (!langMatch && !legacyMatch) continue;

    const match = langMatch || legacyMatch;
    const dateStr = match[1];
    const editionName = normalizeEdition_(match[2]);
    const language = langMatch ? match[3].toLowerCase() : 'legacy';

    const sortSlot = editionName === 'Morning' ? '1' : '2';
    const key = dateStr + '|' + sortSlot + '|' + editionName;

    if (!grouped[key]) {
      grouped[key] = {
        dateStr,
        editionName,
        hindi: null,
        english: null,
        legacy: null,
      };
    }

    const fileMeta = {
      id: file.getId(),
      name,
      url: 'https://drive.google.com/file/d/' + file.getId() + '/view?usp=sharing',
      updatedMs: file.getLastUpdated().getTime(),
    };

    const existing = grouped[key][language];
    if (!existing || fileMeta.updatedMs >= existing.updatedMs) {
      grouped[key][language] = fileMeta;
    }
  }

  return grouped;
}

/**
 * Determines which files in an edition group have not yet been posted.
 */
function getPendingFilesForEdition_(edition, postedSet) {
  const hindi = edition.hindi && !postedSet.has(edition.hindi.id) ? edition.hindi : null;
  const english = edition.english && !postedSet.has(edition.english.id) ? edition.english : null;
  const legacy =
    !edition.hindi && !edition.english && edition.legacy && !postedSet.has(edition.legacy.id)
      ? edition.legacy
      : null;

  const filesToMark = [];
  if (hindi) filesToMark.push(hindi.id);
  if (english) filesToMark.push(english.id);
  if (legacy) filesToMark.push(legacy.id);

  return { hindi, english, legacy, filesToMark };
}

/**
 * Formats the Stoat announcement message for Morning or Night editions.
 */
function buildStoatMessage_(edition, pending) {
  const formattedDate = formatDisplayDate_(edition.dateStr);
  const isMorning = edition.editionName === 'Morning';
  const lines = [];

  lines.push('📰 AI & IT DAILY');
  if (isMorning) {
    lines.push('Morning Edition | ' + formattedDate + ' | 09:00 AM IST');
    if (pending.hindi && pending.english) {
      lines.push("Today's technology newspaper is ready in Hindi & English!");
    } else if (pending.hindi || pending.english) {
      lines.push("Today's technology newspaper is ready!");
    } else {
      lines.push("Today's technology newspaper is ready!");
    }
    lines.push('🌍 Global Tech | 🤖 AI | 🇮🇳 India | 📍 Bihar | 💻 Developer News | 🎯 Jobs');
  } else {
    lines.push('Night Edition | ' + formattedDate + ' | 09:00 PM IST');
    if (pending.hindi && pending.english) {
      lines.push("Today's evening technology intelligence report is ready in Hindi & English!");
    } else {
      lines.push("Today's evening technology intelligence report is ready!");
    }
    lines.push(
      'Fresh research, AI developments, Bihar updates, verified opportunities & developer news.'
    );
  }

  if (pending.hindi) {
    lines.push('🇮🇳 Hindi PDF: ' + pending.hindi.url);
  }
  if (pending.english) {
    lines.push('🇬🇧 English PDF: ' + pending.english.url);
  }
  if (!pending.hindi && !pending.english && pending.legacy) {
    lines.push('📄 PDF: ' + pending.legacy.url);
  }

  return lines.join('\n');
}

/**
 * Normalizes edition capitalization ("Morning" or "Night").
 */
function normalizeEdition_(raw) {
  return raw.toLowerCase() === 'night' ? 'Night' : 'Morning';
}

/**
 * Converts "YYYY-MM-DD" into "21 Dec 2026" safely without timezone day shift.
 */
function formatDisplayDate_(dateStr) {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;

  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const utcNoon = new Date(Date.UTC(year, month, day, 12, 0, 0));
  return Utilities.formatDate(utcNoon, CONFIG.TIMEZONE, 'dd MMM yyyy');
}

/**
 * Sends a JSON message to the Stoat webhook with retry on transient 429 / 5xx
 * errors and strict secret redaction on all logs/errors.
 */
function sendToStoatWithRetry_(webhookUrl, content) {
  const payload = JSON.stringify({ content: content });
  const options = {
    method: 'post',
    contentType: 'application/json',
    payload: payload,
    muteHttpExceptions: true,
  };

  let lastStatus = 0;
  let lastError = 'Unknown error';

  for (let attempt = 1; attempt <= CONFIG.MAX_RETRIES; attempt += 1) {
    try {
      const response = UrlFetchApp.fetch(webhookUrl, options);
      const status = response.getResponseCode();
      lastStatus = status;

      if (status >= 200 && status < 300) {
        return { ok: true, statusCode: status };
      }

      const safeBody = redactSecrets_(
        (response.getContentText() || '').slice(0, 300),
        webhookUrl
      );
      lastError = safeBody || ('HTTP ' + status);

      const isTransient = status === 429 || (status >= 500 && status < 600);
      if (!isTransient || attempt === CONFIG.MAX_RETRIES) {
        return { ok: false, statusCode: status, error: lastError };
      }

      const waitMs = getRetryDelayMs_(response, attempt);
      Logger.log(
        'Transient HTTP %s from Stoat (attempt %s/%s). Retrying in %s ms...',
        status,
        attempt,
        CONFIG.MAX_RETRIES,
        waitMs
      );
      Utilities.sleep(waitMs);
    } catch (err) {
      lastError = redactSecrets_(String(err && err.message ? err.message : err), webhookUrl);
      if (attempt === CONFIG.MAX_RETRIES) {
        return { ok: false, statusCode: lastStatus, error: lastError };
      }

      const waitMs = CONFIG.RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
      Logger.log(
        'Network error posting to Stoat (attempt %s/%s): %s. Retrying in %s ms...',
        attempt,
        CONFIG.MAX_RETRIES,
        lastError,
        waitMs
      );
      Utilities.sleep(waitMs);
    }
  }

  return { ok: false, statusCode: lastStatus, error: lastError };
}

/**
 * Computes exponential backoff delay (respecting Retry-After header when valid).
 */
function getRetryDelayMs_(response, attempt) {
  try {
    const headers = response.getHeaders() || {};
    const retryAfterKey = Object.keys(headers).find(
      (k) => k.toLowerCase() === 'retry-after'
    );
    if (retryAfterKey) {
      const secs = Number(headers[retryAfterKey]);
      if (!isNaN(secs) && secs > 0 && secs <= 30) {
        return Math.ceil(secs * 1000);
      }
    }
  } catch (_) {
    // Ignore header parsing errors and fall back to exponential backoff.
  }
  return CONFIG.RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
}

/**
 * Redacts webhook URLs and token-like strings from error messages/logs.
 */
function redactSecrets_(text, webhookUrl) {
  let safe = String(text || '');
  if (webhookUrl) {
    safe = safe.split(webhookUrl).join('[REDACTED_WEBHOOK_URL]');
  }
  safe = safe.replace(/https?:\/\/[^\s"'<>]*webhooks\/[^\s"'<>]*/gi, '[REDACTED_WEBHOOK_URL]');
  safe = safe.replace(/(x-bot-token|x-session-token|authorization)\s*[:=]\s*[^\s,;]+/gi, '$1: [REDACTED]');
  return safe;
}

/**
 * ============================================================================
 * LIVE READ-ONLY JSON FEED FOR GITHUB PAGES WEBSITE (ZERO-SECRET AUTO SYNC)
 * Deploy as Web App: Execute as "Me", Who has access: "Anyone".
 * Put the Web App URL in GitHub Environment (github-pages) as GAS_FEED_URL.
 * ============================================================================
 */
function doGet(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const folderId = (props.getProperty(CONFIG.FOLDER_PROPERTY_KEY) || props.getProperty('GDRIVE_FOLDER_ID') || props.getProperty('DRIVE_FOLDER_ID') || '').trim();
    if (!folderId) {
      return jsonOut_({
        ok: false,
        error: 'GDRIVE_FOLDER_ID (or DRIVE_FOLDER_ID) is not configured in GAS Script Properties.',
        editions: [],
      });
    }

    const limitParam = e && e.parameter && Number(e.parameter.limit);
    const maxFiles = (!isNaN(limitParam) && limitParam > 0 && limitParam <= 100) ? limitParam : 50;

    const folder = DriveApp.getFolderById(folderId);
    const filesIter = folder.getFilesByType(MimeType.PDF);
    const rawFiles = [];

    while (filesIter.hasNext()) {
      const f = filesIter.next();
      rawFiles.push({
        id: f.getId(),
        name: f.getName(),
        sizeBytes: f.getSize(),
        created: f.getDateCreated(),
      });
    }

    rawFiles.sort(function (a, b) {
      return b.created.getTime() - a.created.getTime();
    });

    const grouped = {};
    const orderedKeys = [];

    rawFiles.slice(0, maxFiles).forEach(function (item) {
      const meta = parsePdfMetadata_(item.name, item.created);
      const groupKey = meta.date + '-' + meta.edition.toLowerCase();

      if (!grouped[groupKey]) {
        grouped[groupKey] = {
          id: groupKey,
          date: meta.date,
          display_date: meta.displayDate,
          edition: meta.edition,
          time_ist: meta.edition === 'Morning' ? '09:00 AM IST' : '09:00 PM IST',
          lead_headline: 'AI & IT DAILY — ' + meta.edition + ' Edition (' + meta.displayDate + ')',
          highlights: [
            'Auto-synced live from Google Drive cloud archive',
            'Fact-checked Global Tech, AI, India, Bihar Special & Verified Jobs',
          ],
          pdfs: {},
        };
        orderedKeys.push(groupKey);
      }

      const langKey = meta.langKey;
      if (!grouped[groupKey].pdfs[langKey]) {
        grouped[groupKey].pdfs[langKey] = {
          label: meta.langLabel,
          filename: item.name,
          size_kb: Math.max(1, Math.round(item.sizeBytes / 1024)),
          drive_id: item.id,
          view_url: 'https://drive.google.com/file/d/' + item.id + '/view?usp=sharing',
          preview_url: 'https://drive.google.com/file/d/' + item.id + '/preview',
          download_url: 'https://drive.google.com/uc?export=download&id=' + item.id,
        };
      }
    });

    const editions = orderedKeys.map(function (k) {
      return grouped[k];
    });

    return jsonOut_({
      ok: true,
      source: 'google-apps-script-live-drive',
      total_pdfs: rawFiles.length,
      updated_at_ist: Utilities.formatDate(new Date(), 'Asia/Kolkata', "yyyy-MM-dd'T'HH:mm:ss'+05:30'"),
      editions: editions,
    });
  } catch (err) {
    return jsonOut_({
      ok: false,
      error: String(err && err.message ? err.message : err),
      editions: [],
    });
  }
}

/**
 * Extracts date, edition (Morning/Night), and language from PDF filename or timestamp.
 */
function parsePdfMetadata_(filename, createdDate) {
  const name = String(filename || '');
  const dateMatch = name.match(/(20\d{2}-\d{2}-\d{2})/);
  const dateStr = dateMatch
    ? dateMatch[1]
    : Utilities.formatDate(createdDate, 'Asia/Kolkata', 'yyyy-MM-dd');

  let displayDate = dateStr;
  try {
    const parts = dateStr.split('-');
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    displayDate = Utilities.formatDate(dt, 'Asia/Kolkata', 'dd MMM yyyy');
  } catch (_) {}

  let edition = 'Morning';
  if (/night|evening|pm/i.test(name)) {
    edition = 'Night';
  } else if (/morning|am/i.test(name)) {
    edition = 'Morning';
  } else {
    const hourIst = Number(Utilities.formatDate(createdDate, 'Asia/Kolkata', 'H'));
    edition = hourIst >= 15 ? 'Night' : 'Morning';
  }

  let langKey = 'edition';
  let langLabel = 'Full PDF';
  if (/hindi|hinglish/i.test(name)) {
    langKey = 'hindi';
    langLabel = 'Hindi PDF';
  } else if (/english|eng/i.test(name)) {
    langKey = 'english';
    langLabel = 'English PDF';
  }

  return {
    date: dateStr,
    displayDate: displayDate,
    edition: edition,
    langKey: langKey,
    langLabel: langLabel,
  };
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
