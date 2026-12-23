/**
 * Behaviour tests for Code.gs (Google Apps Script delivery engine).
 *
 * Runs the real Code.gs inside a `vm` sandbox with in-memory stubs for the
 * Apps Script services (DriveApp, PropertiesService, UrlFetchApp, Utilities,
 * LockService, MailApp, ScriptApp, Logger). Zero dependencies.
 *
 * Run: node --test tests/code_gs.test.js
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CODE_PATH = path.join(__dirname, '..', 'Code.gs');
const CODE_SOURCE = fs.readFileSync(CODE_PATH, 'utf8');

const WEBHOOK = 'https://stoat.chat/api/webhooks/EXAMPLE_ID/EXAMPLE_TOKEN';
const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's date in IST as YYYY-MM-DD, optionally offset by days. */
function istDate(offsetDays = 0) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(Date.now() + offsetDays * DAY_MS));
}

/** Builds a fresh sandbox with stubs and configurable state. */
function makeEnv(options = {}) {
  const state = {
    files: options.files || [],
    props: new Map(Object.entries(options.props || {
      GDRIVE_FOLDER_ID: 'FOLDER_ID',
      STOAT_WEBHOOK_URL: WEBHOOK,
    })),
    fetchQueue: (options.fetchQueue || []).slice(),
    posts: [],
    sleeps: [],
    logs: [],
    emails: [],
    lockAvailable: options.lockAvailable !== false,
    lockReleased: false,
    searchThrows: !!options.searchThrows,
    searchEmpty: !!options.searchEmpty,
    driveCalls: { searchFiles: 0, getFilesByType: 0 },
  };

  const logger = {
    log: (...args) => {
      let i = 0;
      const msg = String(args[0]).replace(/%s/g, () => String(args[++i]));
      state.logs.push(msg);
    },
  };

  const toFile = (file) => ({
    getName: () => file.name,
    getId: () => file.id,
    isTrashed: () => !!file.trashed,
    getLastUpdated: () => new Date(file.updatedMs),
  });

  const iteratorOf = (list) => {
    let i = 0;
    return { hasNext: () => i < list.length, next: () => toFile(list[i++]) };
  };

  const folder = {
    getFilesByType: () => {
      state.driveCalls.getFilesByType += 1;
      return iteratorOf(state.files);
    },
    searchFiles: () => {
      state.driveCalls.searchFiles += 1;
      if (state.searchThrows) throw new Error('invalid query');
      if (state.searchEmpty) return iteratorOf([]);
      return iteratorOf(state.files);
    },
  };

  const DriveApp = { getFolderById: () => folder };

  const PropertiesService = {
    getScriptProperties: () => ({
      getProperty: (key) => (state.props.has(key) ? state.props.get(key) : null),
      setProperty: (key, value) => state.props.set(key, value),
      deleteProperty: (key) => state.props.delete(key),
    }),
  };

  const UrlFetchApp = {
    fetch: (url, options) => {
      const next = state.fetchQueue.shift() || { status: 200, body: '' };
      state.posts.push({ url, payload: options && options.payload });
      return {
        getResponseCode: () => next.status,
        getContentText: () => next.body || '',
        getHeaders: () => next.headers || {},
      };
    },
  };

  const formatCache = new Map();
  const Utilities = {
    sleep: (ms) => state.sleeps.push(ms),
    formatDate: (date, timeZone, format) => {
      const d = new Date(date);
      const key = timeZone + '|' + d.toISOString().slice(0, 10);
      if (!formatCache.has(key)) {
        formatCache.set(key, {
          parts: new Intl.DateTimeFormat('en-GB', {
            timeZone,
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          }).formatToParts(d),
          monthShort: new Intl.DateTimeFormat('en-GB', { timeZone, month: 'short' }).format(d),
        });
      }
      const cached = formatCache.get(key);
      const get = (type) => (cached.parts.find((p) => p.type === type) || {}).value;
      return format
        .replace('yyyy', get('year'))
        .replace('MMM', cached.monthShort)
        .replace('MM', get('month'))
        .replace('dd', get('day'));
    },
  };

  const LockService = {
    getScriptLock: () => ({
      tryLock: () => state.lockAvailable,
      releaseLock: () => {
        state.lockReleased = true;
      },
    }),
  };

  const MailApp = {
    sendEmail: (to, subject, body) => state.emails.push({ to, subject, body }),
  };

  const ScriptApp = {
    newTrigger: () => ({
      timeBased: () => ({
        everyDays: () => ({
          atHour: () => ({ nearMinute: () => ({ inTimezone: () => ({ create: () => ({}) }) }) }),
        }),
      }),
    }),
    getProjectTriggers: () => [],
    deleteTrigger: () => {},
  };

  const sandbox = {
    Logger: logger,
    DriveApp,
    PropertiesService,
    UrlFetchApp,
    Utilities,
    LockService,
    MailApp,
    ScriptApp,
    MimeType: { PDF: 'application/pdf' },
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Set,
    Map,
    isNaN,
    console,
  };
  sandbox.global = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(CODE_SOURCE, sandbox, { filename: 'Code.gs' });

  return { gs: sandbox, state };
}

/** Only the real announcement/update posts (alerts start with the warning emoji). */
function announcements(state) {
  return state.posts
    .map((post) => JSON.parse(post.payload).content)
    .filter((content) => !content.startsWith('⚠️'));
}

function alerts(state) {
  return state.posts
    .map((post) => JSON.parse(post.payload).content)
    .filter((content) => content.startsWith('⚠️'));
}

function pdf(name, id, dateStr) {
  return { id, name, updatedMs: Date.parse(dateStr + 'T09:00:00Z') };
}

// ---------------------------------------------------------------------------

test('posts one full announcement for Hindi + English and marks both IDs', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [
      pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'HINDI_ID', today),
      pdf(`AI_IT_DAILY_${today}_Morning_English.pdf`, 'ENGLISH_ID', today),
    ],
  });

  const summary = gs.checkAndPublishNewEditions();

  assert.equal(announcements(state).length, 1);
  assert.match(announcements(state)[0], /Morning Edition/);
  assert.match(announcements(state)[0], /\/d\/HINDI_ID\//);
  assert.match(announcements(state)[0], /\/d\/ENGLISH_ID\//);
  assert.match(
    announcements(state)[0],
    /🌐 Website: https:\/\/sudhirdevops1\.github\.io\/ai-it-daily-cloud\//
  );
  assert.equal(summary.publishedCount, 1);
  assert.deepEqual(JSON.parse(state.props.get('POSTED_FILE_IDS')).sort(), ['ENGLISH_ID', 'HINDI_ID']);
  assert.deepEqual(JSON.parse(state.props.get('POSTED_EDITION_KEYS')), [today + '|Morning']);
  assert.equal(state.lockReleased, true);
});

test('second run is idempotent (no duplicate message)', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Night_Hindi.pdf`, 'H1', today)],
  });

  gs.checkAndPublishNewEditions();
  const summary = gs.checkAndPublishNewEditions();

  assert.equal(announcements(state).length, 1);
  assert.equal(summary.publishedCount, 0);
  assert.equal(summary.skippedCount, 1);
});

test('late English upload posts a short Update, not a second full announcement', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
  });

  gs.checkAndPublishNewEditions();
  state.files.push(pdf(`AI_IT_DAILY_${today}_Morning_English.pdf`, 'E1', today));
  const summary = gs.checkAndPublishNewEditions();

  const messages = announcements(state);
  assert.equal(messages.length, 2);
  assert.match(messages[1], /Update/);
  assert.match(messages[1], /\/d\/E1\//);
  assert.doesNotMatch(messages[1], /Today's technology newspaper is ready/);
  assert.equal(summary.updatedCount, 1);
  assert.equal(summary.publishedCount, 0);
});

test('editions older than the freshness window are skipped', () => {
  const stale = istDate(-3);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${stale}_Morning_Hindi.pdf`, 'OLD', stale)],
  });

  const summary = gs.checkAndPublishNewEditions();

  assert.equal(announcements(state).length, 0);
  assert.equal(summary.staleCount, 1);
});

test("yesterday's edition is still allowed through", () => {
  const yesterday = istDate(-1);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${yesterday}_Night_English.pdf`, 'Y1', yesterday)],
  });

  const summary = gs.checkAndPublishNewEditions();

  assert.equal(announcements(state).length, 1);
  assert.equal(summary.publishedCount, 1);
});

test('retries on 5xx with exponential backoff, then succeeds', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
    fetchQueue: [{ status: 500, body: 'boom' }, { status: 200 }],
  });

  const summary = gs.checkAndPublishNewEditions();

  assert.equal(summary.publishedCount, 1);
  assert.deepEqual(state.sleeps, [2000]);
});

test('honours Retry-After on 429', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
    fetchQueue: [{ status: 429, body: 'slow down', headers: { 'Retry-After': '7' } }, { status: 200 }],
  });

  gs.checkAndPublishNewEditions();

  assert.deepEqual(state.sleeps, [7000]);
});

test('permanent failure keeps history untouched and raises an alert', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
    fetchQueue: [{ status: 400, body: 'bad request' }],
  });

  const summary = gs.checkAndPublishNewEditions();

  assert.equal(summary.failedCount, 1);
  assert.equal(state.props.has('POSTED_FILE_IDS'), false);
  assert.equal(alerts(state).length, 1);
  assert.match(alerts(state)[0], /Delivery failed/);
  assert.ok(state.logs.some((line) => line.includes('[ALERT]')));
});

test('repeated failures respect the alert cooldown', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
    fetchQueue: [
      { status: 400, body: 'bad' }, // first post attempt
      { status: 400, body: 'bad' }, // alert webhook
      { status: 400, body: 'bad' }, // second post attempt
    ],
  });

  gs.checkAndPublishNewEditions();
  gs.checkAndPublishNewEditions();

  assert.equal(alerts(state).length, 1);
  assert.ok(state.logs.some((line) => line.includes('cooldown')));
});

test('sends an email alert when ALERT_EMAIL is configured', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    props: { GDRIVE_FOLDER_ID: 'F', STOAT_WEBHOOK_URL: WEBHOOK, ALERT_EMAIL: 'owner@example.com' },
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
    fetchQueue: [{ status: 400, body: 'bad' }],
  });

  gs.checkAndPublishNewEditions();

  assert.equal(state.emails.length, 1);
  assert.equal(state.emails[0].to, 'owner@example.com');
  assert.match(state.emails[0].subject, /Delivery failed/);
});

test('redacts the webhook URL from logged errors', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
    fetchQueue: [{ status: 401, body: 'invalid for ' + WEBHOOK }],
  });

  gs.checkAndPublishNewEditions();

  const joined = state.logs.join('\n');
  assert.ok(!joined.includes('EXAMPLE_TOKEN'));
  assert.ok(joined.includes('[REDACTED_WEBHOOK_URL]'));
});

test('legacy single PDF is announced once and never reposted', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Night.pdf`, 'L1', today)],
  });

  gs.checkAndPublishNewEditions();
  gs.checkAndPublishNewEditions();

  assert.equal(announcements(state).length, 1);
  assert.match(announcements(state)[0], /\/d\/L1\//);
});

test('trashed files are ignored and the newest duplicate wins', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [
      { ...pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'TRASHED', today), trashed: true },
      pdf('notes.pdf', 'NOTE', today),
      { ...pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'OLDER', today), updatedMs: Date.parse(today + 'T09:00:00Z') },
      { ...pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'NEWER', today), updatedMs: Date.parse(today + 'T10:00:00Z') },
    ],
  });

  gs.checkAndPublishNewEditions();

  const message = announcements(state)[0];
  assert.match(message, /\/d\/NEWER\//);
  assert.doesNotMatch(message, /TRASHED|NOTE|OLDER/);
});

test('morning is announced before night', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [
      pdf(`AI_IT_DAILY_${today}_Night_Hindi.pdf`, 'NIGHT', today),
      pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'MORNING', today),
    ],
  });

  gs.checkAndPublishNewEditions();

  const messages = announcements(state);
  assert.match(messages[0], /MORNING/);
  assert.match(messages[1], /NIGHT/);
});

test('impossible calendar dates are skipped', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [
      pdf(`AI_IT_DAILY_${today.slice(0, 4)}-02-31_Morning_Hindi.pdf`, 'BAD', today),
      pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'GOOD', today),
    ],
  });

  gs.checkAndPublishNewEditions();

  const messages = announcements(state);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /GOOD/);
  assert.ok(state.logs.some((line) => line.includes('not a real calendar date')));
});

test('a busy lock skips the run instead of double posting', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    lockAvailable: false,
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
  });

  const summary = gs.checkAndPublishNewEditions();

  assert.equal(summary.locked, true);
  assert.equal(state.posts.length, 0);
});

test('alerts when the expected edition is missing for today', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
  });

  gs.checkAndPublishNewEditions('Night');

  assert.equal(alerts(state).length, 1);
  assert.match(alerts(state)[0], /Missing Night edition/);
});

test('falls back to a full folder scan when the Drive search fails', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    searchThrows: true,
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
  });

  const summary = gs.checkAndPublishNewEditions();

  assert.equal(summary.publishedCount, 1);
  assert.equal(state.driveCalls.searchFiles, 1);
  assert.equal(state.driveCalls.getFilesByType, 1);
});

test('falls back to a full folder scan when the Drive search is empty', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    searchEmpty: true,
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
  });

  const summary = gs.checkAndPublishNewEditions();

  assert.equal(summary.publishedCount, 1);
  assert.equal(state.driveCalls.getFilesByType, 1);
});

test('rejects a non-https webhook URL', () => {
  const { gs } = makeEnv({
    props: { GDRIVE_FOLDER_ID: 'F', STOAT_WEBHOOK_URL: 'http://stoat.chat/api/webhooks/a/b' },
  });

  assert.throws(() => gs.checkAndPublishNewEditions(), /must be an https:\/\/ URL/);
});

test('corrupt history JSON is backed up, not silently lost', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    props: {
      GDRIVE_FOLDER_ID: 'F',
      STOAT_WEBHOOK_URL: WEBHOOK,
      POSTED_FILE_IDS: '{not json',
    },
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
  });

  gs.checkAndPublishNewEditions();

  assert.equal(state.props.get('POSTED_FILE_IDS_CORRUPT'), '{not json');
  assert.equal(announcements(state).length, 1);
  assert.ok(state.logs.some((line) => line.includes('could not be parsed')));
});

test('history lists are trimmed to the configured maximum', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    props: {
      GDRIVE_FOLDER_ID: 'F',
      STOAT_WEBHOOK_URL: WEBHOOK,
      POSTED_EDITION_KEYS: JSON.stringify(
        Array.from(
          { length: 150 },
          (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10) + '|Morning'
        )
      ),
    },
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
  });

  gs.checkAndPublishNewEditions();

  const keys = JSON.parse(state.props.get('POSTED_EDITION_KEYS'));
  assert.equal(keys.length, 150);
  assert.equal(keys[keys.length - 1], today + '|Morning');
});

test('testLatestPdf does not touch posted history', () => {
  const today = istDate(0);
  const { gs, state } = makeEnv({
    files: [pdf(`AI_IT_DAILY_${today}_Morning_Hindi.pdf`, 'H1', today)],
  });

  gs.testLatestPdf();

  assert.equal(announcements(state).length, 1);
  assert.equal(state.props.has('POSTED_FILE_IDS'), false);
  assert.equal(state.props.has('POSTED_EDITION_KEYS'), false);
});
