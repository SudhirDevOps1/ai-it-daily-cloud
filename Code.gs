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
 * DELIVERY RULES (why this script behaves the way it does):
 *   1. Each edition (date + Morning/Night) is announced ONCE with a full
 *      message. Every Drive file ID is tracked, so a file is never posted twice.
 *   2. If a second language (or a corrected PDF) arrives AFTER the edition was
 *      announced, a short "Update" message is posted instead of a second
 *      full announcement — the new link still reaches readers, but the channel
 *      never gets duplicate-looking announcements.
 *   3. Editions older than MAX_EDITION_AGE_DAYS are skipped (no week-old
 *      backfill spam after downtime).
 *   4. Failures are surfaced through sendAlert_() (email if ALERT_EMAIL is set,
 *      plus a best-effort Stoat alert) instead of dying silently in logs.
 *   5. A script lock prevents overlapping runs from double-posting.
 *
 * SECURITY RULES:
 *   - NEVER hardcode any webhook URL, bot token, or personal Drive folder ID.
 *   - Store configuration ONLY in:
 *       Project Settings -> Script Properties:
 *         - STOAT_WEBHOOK_URL = your Stoat webhook URL        (required)
 *         - GDRIVE_FOLDER_ID  = your Google Drive folder ID   (required)
 *         - ALERT_EMAIL       = where failure alerts go       (optional)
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
  WEBSITE_URL: 'https://sudhirdevops1.github.io/ai-it-daily-cloud/',
  FOLDER_PROPERTY_KEY: 'GDRIVE_FOLDER_ID',
  WEBHOOK_PROPERTY_KEY: 'STOAT_WEBHOOK_URL',
  ALERT_EMAIL_PROPERTY_KEY: 'ALERT_EMAIL',
  POSTED_IDS_PROPERTY_KEY: 'POSTED_FILE_IDS',
  POSTED_EDITIONS_PROPERTY_KEY: 'POSTED_EDITION_KEYS',
  LAST_ALERT_PROPERTY_KEY: 'LAST_ALERT_MS',
  MAX_POSTED_IDS: 150, // Keeps Script Property safely under GAS 9 KB value limit
  MAX_POSTED_EDITIONS: 150,
  MAX_RETRIES: 3,
  RETRY_BASE_DELAY_MS: 2000,
  MORNING_TRIGGER_HOUR: 9,
  NIGHT_TRIGGER_HOUR: 21,
  TRIGGER_MINUTE: 20,
  CATCHUP_MINUTE: 45, // Safety catch-up if dual PDFs finish slightly after :20
  // Only files modified inside this window are listed by the Drive query.
  // Keeps the scan fast forever instead of walking the whole folder history.
  SCAN_WINDOW_DAYS: 4,
  // Editions older than this many days are never announced (backfill guard).
  MAX_EDITION_AGE_DAYS: 1,
  ALERT_COOLDOWN_MS: 60 * 60 * 1000,
  LOCK_TIMEOUT_MS: 30000,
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
  return checkAndPublishNewEditions('Morning');
}

/**
 * Trigger handler for the ~09:20 PM IST Night run.
 */
function checkAndPublishNight() {
  Logger.log('[Night Trigger] Starting check in %s...', CONFIG.TIMEZONE);
  return checkAndPublishNewEditions('Night');
}

/**
 * Main entry point: scans the Drive folder, groups PDFs by Date + Edition,
 * skips already-announced editions/files, and announces each pending edition
 * once to Stoat. Safe to run manually at any time.
 *
 * @param {string=} expectedEdition Optional "Morning" or "Night". When given,
 *     a missing edition for today raises an alert (used by the triggers).
 * @return {Object} Summary counters.
 */
function checkAndPublishNewEditions(expectedEdition) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.LOCK_TIMEOUT_MS)) {
    Logger.log('Another delivery run is still active; skipping this run.');
    return {
      publishedCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      staleCount: 0,
      failedCount: 0,
      locked: true,
    };
  }

  try {
    return runDeliveryCycle_(expectedEdition);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Runs one delivery cycle. Assumes the script lock is already held.
 *
 * @param {string=} expectedEdition Optional "Morning" or "Night".
 * @return {Object} Summary counters.
 */
function runDeliveryCycle_(expectedEdition) {
  const folderId = getFolderId_();
  const webhookUrl = getWebhookUrl_();
  const postedIds = loadList_(CONFIG.POSTED_IDS_PROPERTY_KEY);
  const postedSet = new Set(postedIds);
  const announcedKeys = new Set(loadList_(CONFIG.POSTED_EDITIONS_PROPERTY_KEY));

  const grouped = scanAndGroupEditions_(folderId);
  const keys = Object.keys(grouped).sort(); // Chronological: YYYY-MM-DD|Morning before Night

  const summary = {
    publishedCount: 0,
    updatedCount: 0,
    skippedCount: 0,
    staleCount: 0,
    failedCount: 0,
  };

  if (keys.length === 0) {
    Logger.log('No matching AI_IT_DAILY PDF files found in Drive folder.');
  }

  keys.forEach((key) => {
    const edition = grouped[key];

    if (isStaleEdition_(edition)) {
      summary.staleCount += 1;
      Logger.log(
        'Skipping stale edition %s %s (older than %s day(s)).',
        edition.dateStr,
        edition.editionName,
        CONFIG.MAX_EDITION_AGE_DAYS
      );
      return;
    }

    const pending = getPendingFilesForEdition_(edition, postedSet);
    if (pending.filesToMark.length === 0) {
      summary.skippedCount += 1;
      return;
    }

    const alreadyAnnounced = announcedKeys.has(edition.key);
    const message = alreadyAnnounced
      ? buildStoatUpdateMessage_(edition, pending)
      : buildStoatMessage_(edition, pending);

    const result = sendToStoatWithRetry_(webhookUrl, message);

    if (!result.ok) {
      summary.failedCount += 1;
      Logger.log(
        'Failed to publish %s %s (HTTP %s): %s',
        edition.dateStr,
        edition.editionName,
        result.statusCode,
        result.error
      );
      sendAlert_(
        'Delivery failed: ' + edition.dateStr + ' ' + edition.editionName,
        'Stoat returned HTTP ' + result.statusCode + ' — ' + result.error
      );
      return;
    }

    pending.filesToMark.forEach((fileId) => {
      if (!postedSet.has(fileId)) {
        postedIds.push(fileId);
        postedSet.add(fileId);
      }
    });
    saveList_(CONFIG.POSTED_IDS_PROPERTY_KEY, postedIds, CONFIG.MAX_POSTED_IDS);

    if (!alreadyAnnounced) {
      announcedKeys.add(edition.key);
      saveList_(
        CONFIG.POSTED_EDITIONS_PROPERTY_KEY,
        Array.from(announcedKeys),
        CONFIG.MAX_POSTED_EDITIONS
      );
      summary.publishedCount += 1;
    } else {
      summary.updatedCount += 1;
    }

    Logger.log(
      '%s %s %s (HTTP %s, files marked: %s).',
      alreadyAnnounced ? 'Updated' : 'Published',
      edition.dateStr,
      edition.editionName,
      result.statusCode,
      pending.filesToMark.length
    );
  });

  if (expectedEdition) {
    alertIfEditionMissing_(grouped, expectedEdition);
  }

  Logger.log(
    'Done. Published: %s | Updates: %s | Already posted: %s | Stale skipped: %s | Failed: %s',
    summary.publishedCount,
    summary.updatedCount,
    summary.skippedCount,
    summary.staleCount,
    summary.failedCount
  );
  return summary;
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
 * Read-only diagnostic helper: logs all detected PDFs, whether each
 * Drive File ID is already recorded as posted, and whether the edition
 * itself was already announced.
 */
function listDrivePdfsStatus() {
  const folderId = getFolderId_();
  const postedSet = new Set(loadList_(CONFIG.POSTED_IDS_PROPERTY_KEY));
  const announcedSet = new Set(loadList_(CONFIG.POSTED_EDITIONS_PROPERTY_KEY));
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
    const state = announcedSet.has(ed.key) ? '[ANNOUNCED]' : '[NOT ANNOUNCED]';
    const stale = isStaleEdition_(ed) ? ' [STALE]' : '';
    Logger.log('%s | %s %s%s -> %s', ed.dateStr, ed.editionName, state, stale, parts.join(' ; '));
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
 * Optional manual utility: clears stored announcement history
 * (both file IDs and edition keys).
 * Use ONLY if you intentionally want existing PDFs to be treated as unposted.
 */
function resetPostedHistory() {
  const props = PropertiesService.getScriptProperties();
  props.deleteProperty(CONFIG.POSTED_IDS_PROPERTY_KEY);
  props.deleteProperty(CONFIG.POSTED_EDITIONS_PROPERTY_KEY);
  Logger.log(
    'Cleared %s and %s from Script Properties.',
    CONFIG.POSTED_IDS_PROPERTY_KEY,
    CONFIG.POSTED_EDITIONS_PROPERTY_KEY
  );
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

  if (!/^https:\/\//i.test(url)) {
    throw new Error(
      'Script Property "' +
        CONFIG.WEBHOOK_PROPERTY_KEY +
        '" must be an https:// URL. Refusing to send the webhook over plain HTTP.'
    );
  }
  return url;
}

/**
 * Loads a JSON array of strings from Script Properties.
 * Corrupt values are preserved in "<KEY>_CORRUPT" instead of being lost
 * silently, and the run continues with an empty list.
 *
 * @param {string} propertyKey Script Property name.
 * @return {string[]} Stored string values.
 */
function loadList_(propertyKey) {
  const raw = PropertiesService.getScriptProperties().getProperty(propertyKey);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('value is not an array');
    return parsed.filter((item) => typeof item === 'string' && item.length > 0);
  } catch (err) {
    Logger.log(
      'Warning: %s could not be parsed (%s). Copy saved to %s_CORRUPT; continuing with an empty list.',
      propertyKey,
      err && err.message,
      propertyKey
    );
    try {
      PropertiesService.getScriptProperties().setProperty(
        propertyKey + '_CORRUPT',
        String(raw).slice(0, 8000)
      );
    } catch (backupErr) {
      Logger.log('Could not back up corrupt %s: %s', propertyKey, backupErr);
    }
    return [];
  }
}

/**
 * Persists a list as JSON, keeping only the most recent maxItems entries.
 *
 * @param {string} propertyKey Script Property name.
 * @param {string[]} values Values in chronological order.
 * @param {number} maxItems Maximum number of entries to keep.
 */
function saveList_(propertyKey, values, maxItems) {
  const trimmed =
    values.length > maxItems ? values.slice(values.length - maxItems) : values;

  PropertiesService.getScriptProperties().setProperty(
    propertyKey,
    JSON.stringify(trimmed)
  );
}

/**
 * Lists candidate PDFs from the folder using a modified-date window so the
 * scan stays cheap as the folder grows. Falls back to a full folder scan when
 * the Drive search fails or returns nothing (never silently skips a file).
 *
 * @param {Folder} folder Drive folder.
 * @return {File[]} Candidate files.
 */
function listCandidateFiles_(folder) {
  const cutoffStr = Utilities.formatDate(
    new Date(Date.now() - CONFIG.SCAN_WINDOW_DAYS * 24 * 60 * 60 * 1000),
    CONFIG.TIMEZONE,
    'yyyy-MM-dd'
  );
  const query =
    "mimeType = 'application/pdf' and modifiedDate > '" + cutoffStr + "'";

  try {
    const recent = collectFiles_(folder.searchFiles(query));
    if (recent.length > 0) return recent;
    Logger.log('Drive search returned 0 recent PDFs; falling back to full folder scan.');
  } catch (err) {
    Logger.log(
      'Drive search failed (%s); falling back to full folder scan.',
      err && err.message ? err.message : err
    );
  }

  return collectFiles_(folder.getFilesByType(MimeType.PDF));
}

/**
 * Drains a Drive file iterator into an array.
 *
 * @param {FileIterator} iterator Drive file iterator.
 * @return {File[]} Files.
 */
function collectFiles_(iterator) {
  const files = [];
  while (iterator.hasNext()) {
    files.push(iterator.next());
  }
  return files;
}

/**
 * Scans the Drive folder for PDFs and groups them by `YYYY-MM-DD|Edition`.
 * If duplicate files exist for the same edition+language, keeps the newest.
 *
 * @param {string} folderId Drive folder ID.
 * @return {Object<string, Object>} Editions keyed by sort key.
 */
function scanAndGroupEditions_(folderId) {
  const folder = DriveApp.getFolderById(folderId);
  const files = listCandidateFiles_(folder);
  const grouped = {};

  files.forEach((file) => {
    if (file.isTrashed()) return;

    const name = file.getName().trim();
    const langMatch = name.match(EDITION_LANG_REGEX);
    const legacyMatch = !langMatch ? name.match(EDITION_LEGACY_REGEX) : null;

    if (!langMatch && !legacyMatch) return;

    const match = langMatch || legacyMatch;
    const dateStr = match[1];
    if (!isValidIsoDate_(dateStr)) {
      Logger.log('Skipping "%s": "%s" is not a real calendar date.', name, dateStr);
      return;
    }

    const editionName = normalizeEdition_(match[2]);
    const language = langMatch ? match[3].toLowerCase() : 'legacy';

    const sortSlot = editionName === 'Morning' ? '1' : '2';
    const key = dateStr + '|' + sortSlot + '|' + editionName;

    if (!grouped[key]) {
      grouped[key] = {
        key: dateStr + '|' + editionName,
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
  });

  return grouped;
}

/**
 * Determines which files in an edition group have not yet been posted.
 *
 * @param {Object} edition Edition group.
 * @param {Set<string>} postedSet Already-posted Drive file IDs.
 * @return {Object} Pending files plus the IDs to mark after a successful post.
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
 *
 * @param {Object} edition Edition group.
 * @param {Object} pending Pending files.
 * @return {string} Message content.
 */
function buildStoatMessage_(edition, pending) {
  const formattedDate = formatDisplayDate_(edition.dateStr);
  const isMorning = edition.editionName === 'Morning';
  const lines = [];

  lines.push('📰 AI & IT DAILY');
  if (isMorning) {
    lines.push('Morning Edition | ' + formattedDate + ' | 09:00 AM IST');
    lines.push(
      pending.hindi && pending.english
        ? "Today's technology newspaper is ready in Hindi & English!"
        : "Today's technology newspaper is ready!"
    );
    lines.push('🌍 Global Tech | 🤖 AI | 🇮🇳 India | 📍 Bihar | 💻 Developer News | 🎯 Jobs');
  } else {
    lines.push('Night Edition | ' + formattedDate + ' | 09:00 PM IST');
    lines.push(
      pending.hindi && pending.english
        ? "Today's evening technology intelligence report is ready in Hindi & English!"
        : "Today's evening technology intelligence report is ready!"
    );
    lines.push(
      'Fresh research, AI developments, Bihar updates, verified opportunities & developer news.'
    );
  }

  const pdfLines = [];
  if (pending.hindi) pdfLines.push('🇮🇳 Hindi PDF: ' + pending.hindi.url);
  if (pending.english) pdfLines.push('🇬🇧 English PDF: ' + pending.english.url);
  if (!pending.hindi && !pending.english && pending.legacy) {
    pdfLines.push('📄 PDF: ' + pending.legacy.url);
  }
  if (pdfLines.length) {
    lines.push('');
    lines.push.apply(lines, pdfLines);
  }
  lines.push('');
  lines.push('🌐 Website: ' + CONFIG.WEBSITE_URL);

  return lines.join('\n');
}

/**
 * Formats a short "Update" message used when a PDF is added to an edition
 * that was already announced (late language upload or corrected file).
 *
 * @param {Object} edition Edition group.
 * @param {Object} pending Newly added files.
 * @return {string} Message content.
 */
function buildStoatUpdateMessage_(edition, pending) {
  const formattedDate = formatDisplayDate_(edition.dateStr);
  const lines = [
    '🔄 AI & IT DAILY — Update',
    edition.editionName + ' Edition | ' + formattedDate,
    'New PDF(s) added to this edition:',
  ];

  const pdfLines = [];
  if (pending.hindi) pdfLines.push('🇮🇳 Hindi PDF: ' + pending.hindi.url);
  if (pending.english) pdfLines.push('🇬🇧 English PDF: ' + pending.english.url);
  if (!pending.hindi && !pending.english && pending.legacy) {
    pdfLines.push('📄 PDF: ' + pending.legacy.url);
  }
  if (pdfLines.length) {
    lines.push('');
    lines.push.apply(lines, pdfLines);
  }
  lines.push('');
  lines.push('🌐 Website: ' + CONFIG.WEBSITE_URL);

  return lines.join('\n');
}

/**
 * Normalizes edition capitalization ("Morning" or "Night").
 *
 * @param {string} raw Raw edition text from the filename.
 * @return {string} Normalized edition name.
 */
function normalizeEdition_(raw) {
  return raw.toLowerCase() === 'night' ? 'Night' : 'Morning';
}

/**
 * True when the edition date is more than MAX_EDITION_AGE_DAYS days old.
 * Prevents week-old editions from being announced after downtime.
 *
 * @param {Object} edition Edition group.
 * @return {boolean} Whether the edition is stale.
 */
function isStaleEdition_(edition) {
  const todayStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
  const ageDays = daysBetweenIso_(edition.dateStr, todayStr);
  return ageDays > CONFIG.MAX_EDITION_AGE_DAYS;
}

/**
 * Whole-day difference between two ISO dates (to - from).
 *
 * @param {string} fromDateStr ISO date.
 * @param {string} toDateStr ISO date.
 * @return {number} Day difference, 0 when either date is invalid.
 */
function daysBetweenIso_(fromDateStr, toDateStr) {
  const from = isoDateToUtcMs_(fromDateStr);
  const to = isoDateToUtcMs_(toDateStr);
  if (from === null || to === null) return 0;
  return Math.floor((to - from) / 86400000);
}

/**
 * Converts an ISO date to a UTC midnight timestamp without timezone drift.
 *
 * @param {string} dateStr ISO date.
 * @return {?number} Milliseconds, or null when invalid.
 */
function isoDateToUtcMs_(dateStr) {
  const parts = String(dateStr || '').split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return null;
  return Date.UTC(year, month - 1, day);
}

/**
 * Validates that "YYYY-MM-DD" is a real calendar date (rejects 2026-02-31).
 *
 * @param {string} dateStr ISO date.
 * @return {boolean} Whether the date is valid.
 */
function isValidIsoDate_(dateStr) {
  const ms = isoDateToUtcMs_(dateStr);
  if (ms === null) return false;

  const parts = String(dateStr).split('-');
  if (parts[0].length !== 4 || parts[1].length !== 2 || parts[2].length !== 2) return false;

  const date = new Date(ms);
  return (
    date.getUTCFullYear() === Number(parts[0]) &&
    date.getUTCMonth() === Number(parts[1]) - 1 &&
    date.getUTCDate() === Number(parts[2])
  );
}

/**
 * Converts "YYYY-MM-DD" into "21 Dec 2026" safely without timezone day shift.
 *
 * @param {string} dateStr ISO date.
 * @return {string} Display date.
 */
function formatDisplayDate_(dateStr) {
  const utcNoonMs = isoDateToUtcMs_(dateStr);
  if (utcNoonMs === null) return dateStr;

  return Utilities.formatDate(
    new Date(utcNoonMs + 12 * 60 * 60 * 1000),
    CONFIG.TIMEZONE,
    'dd MMM yyyy'
  );
}

/**
 * Sends a JSON message to the Stoat webhook with retry on transient 429 / 5xx
 * errors and strict secret redaction on all logs/errors.
 *
 * @param {string} webhookUrl Stoat webhook URL.
 * @param {string} content Message content.
 * @return {{ok: boolean, statusCode: number, error: (string|undefined)}} Result.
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
 *
 * @param {HTTPResponse} response Failed HTTP response.
 * @param {number} attempt Attempt number (1-based).
 * @return {number} Delay in milliseconds.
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
 * Raises a delivery alert. Logs always; sends email when ALERT_EMAIL is set,
 * and posts a best-effort Stoat alert so silent failures become visible.
 * A cooldown keeps repeated failures from spamming the channel.
 *
 * @param {string} subject Short alert subject.
 * @param {string} detail Alert detail (already secret-free).
 */
function sendAlert_(subject, detail) {
  Logger.log('[ALERT] %s | %s', subject, detail);

  const props = PropertiesService.getScriptProperties();
  const lastAlertMs = Number(props.getProperty(CONFIG.LAST_ALERT_PROPERTY_KEY) || 0);
  if (lastAlertMs && Date.now() - lastAlertMs < CONFIG.ALERT_COOLDOWN_MS) {
    Logger.log('Alert cooldown active; not sending "%s" again yet.', subject);
    return;
  }
  props.setProperty(CONFIG.LAST_ALERT_PROPERTY_KEY, String(Date.now()));

  const text = '⚠️ AI & IT DAILY delivery alert\n' + subject + '\n' + detail;

  const email = (props.getProperty(CONFIG.ALERT_EMAIL_PROPERTY_KEY) || '').trim();
  if (email) {
    try {
      MailApp.sendEmail(email, '[AI & IT DAILY] ' + subject, text);
      Logger.log('Alert email sent to %s.', email);
    } catch (err) {
      Logger.log('Alert email failed: %s', err && err.message ? err.message : err);
    }
  }

  const webhookUrl = (props.getProperty(CONFIG.WEBHOOK_PROPERTY_KEY) || '').trim();
  if (!webhookUrl) return;

  try {
    UrlFetchApp.fetch(webhookUrl, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ content: text }),
      muteHttpExceptions: true,
    });
  } catch (err) {
    Logger.log(
      'Webhook alert failed: %s',
      redactSecrets_(String(err && err.message ? err.message : err), webhookUrl)
    );
  }
}

/**
 * Alerts when the expected edition for today is completely absent from Drive,
 * which usually means the Gemini Cloud Schedule run failed.
 *
 * @param {Object<string, Object>} grouped Scanned editions.
 * @param {string} expectedEdition "Morning" or "Night".
 */
function alertIfEditionMissing_(grouped, expectedEdition) {
  const todayStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
  const present = Object.keys(grouped).some(
    (key) =>
      grouped[key].dateStr === todayStr &&
      grouped[key].editionName === expectedEdition
  );

  if (present) return;

  sendAlert_(
    'Missing ' + expectedEdition + ' edition',
    'No ' + expectedEdition + ' PDF for ' + todayStr +
      ' was found in the Drive folder. Check the Gemini Cloud Schedule run.'
  );
}

/**
 * Redacts webhook URLs and token-like strings from error messages/logs.
 *
 * @param {string} text Raw text.
 * @param {string=} webhookUrl Known webhook URL to redact verbatim.
 * @return {string} Redacted text.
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
