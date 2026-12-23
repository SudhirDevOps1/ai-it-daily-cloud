# Reliability & Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the reliability, performance, test-coverage and hygiene gaps found in the 2026-12-24 research pass, without changing the product's zero-secret, 100%-cloud model.

**Architecture:** Three independent tracks. (A) Make the GAS feed cheap and self-identifying, then add a scheduled cloud health check. (B) Cut the site payload and add CI guards for the static site. (C) Extract the site's pure message helpers so they can be unit-tested, then use them for reader freshness UX. Repo hygiene tasks ride at the end.

**Tech Stack:** Google Apps Script (V8, `Code.gs`), vanilla HTML/CSS/JS (`site/`), Node built-in test runner, Python 3.12 stdlib, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-24-gap-research.md`

## Global Constraints

- GAS private helpers keep the trailing underscore, every function keeps its JSDoc, `CONFIG` stays `Object.freeze`.
- Zero secrets: no real Drive IDs, webhook URLs or tokens in code, tests, docs or fixtures. Use `YOUR_GOOGLE_DRIVE_FOLDER_ID`, `EXAMPLE_HINDI`, `EXAMPLE_ENGLISH`.
- Python scripts use the standard library only. Node tests use built-ins only. No new runtime dependencies.
- The site stays self-contained: no external fonts, CDNs or trackers. Dark-first with a working light theme, WCAG AA contrast, reduced-motion respected.
- The emoji message contract must stay in exact parity across `Code.gs`, `scripts/publish_to_stoat.py`, `site/index.html` previews, the playground and `docs/ARCHITECTURE.md`.
- No local cron: all scheduling is Apps Script triggers or GitHub Actions schedules.
- Every task ends with a green `python -m unittest discover -s tests -p "test_*.py"`, `node --test tests/`, and `python scripts/scan_secrets.py`.

## Review Focus

- A missing/renamed Script Property or an old pinned deployment: the feed must fail loudly with an actionable message, and the health check must open one issue, not one per run.
- `CacheService` eviction, quota errors or a payload over its value limit: `doGet` must fall back to a live scan and never throw.
- A Drive folder with more PDFs than the request limit or an unreadable file: `doGet` must not crash and must report truncation honestly.
- A returning visitor after a deploy: updated CSS/JS must arrive without a manual cache-version bump, while HTML/editions stay fresh.
- Converting the architecture images: no broken `<img>` path, no missing precache entry, no layout shift, both themes still readable.

---

### Task 1: Cache and version the GAS feed

**Files:**
- Modify: `Code.gs` (`CONFIG`, `doGet`)
- Test: `tests/code_gs.test.js`

**Interfaces:**
- Consumes: existing `jsonOut_`, `parsePdfMetadata_`, the test harness in `tests/code_gs.test.js`.
- Produces: `CONFIG.CODE_VERSION: '1.3.0'`, `CONFIG.FEED_CACHE_TTL_SECONDS: 300`; `doGet(e)` responses gain `code_version`, `cached` (boolean) and `generated_at_ist`; `e.parameter.fresh === '1'` bypasses the cache.

- [ ] **Step 1: Write the failing tests**

Add a `CacheService` stub to the harness with `get(key)` / `put(key, value, ttl)` backed by a `Map`, plus a Drive scan counter. Then:

```js
test('doGet serves the second request from CacheService', () => {
  const state = makeState();
  const gs = loadCodeGs(state);
  const first = JSON.parse(gs.doGet({ parameter: {} }).getContent());
  const scansAfterFirst = state.driveScans;
  const second = JSON.parse(gs.doGet({ parameter: {} }).getContent());
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(state.driveScans, scansAfterFirst);
  assert.equal(second.code_version, '1.3.0');
});

test('doGet ?fresh=1 bypasses the cache and refreshes it', () => {
  const state = makeState();
  const gs = loadCodeGs(state);
  gs.doGet({ parameter: {} });
  const fresh = JSON.parse(gs.doGet({ parameter: { fresh: '1' } }).getContent());
  assert.equal(fresh.cached, false);
  assert.ok(state.cachePuts >= 2);
});

test('doGet never caches an error response', () => {
  const state = makeState({ scriptProps: {} }); // no folder id
  const gs = loadCodeGs(state);
  const first = JSON.parse(gs.doGet({ parameter: {} }).getContent());
  const second = JSON.parse(gs.doGet({ parameter: {} }).getContent());
  assert.equal(first.ok, false);
  assert.equal(second.ok, false);
  assert.equal(state.cachePuts, 0);
});

test('doGet ignores a corrupt cache entry', () => {
  const state = makeState();
  state.cache.set('doGet:' + state.folderId + ':50', '{not json');
  const gs = loadCodeGs(state);
  const payload = JSON.parse(gs.doGet({ parameter: {} }).getContent());
  assert.equal(payload.ok, true);
  assert.equal(payload.cached, false);
});

test('doGet skips a file whose metadata cannot be read', () => {
  const state = makeState({ unreadableFile: 'BROKEN_ID' });
  const gs = loadCodeGs(state);
  const payload = JSON.parse(gs.doGet({ parameter: {} }).getContent());
  assert.equal(payload.ok, true);
  assert.doesNotMatch(JSON.stringify(payload), /BROKEN_ID/);
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `node --test tests/code_gs.test.js`
Expected: FAIL because `CacheService` is not defined in `Code.gs` and `cached` is `undefined`.

- [ ] **Step 3: Implement caching in `doGet`**

In `CONFIG` add `CODE_VERSION: '1.3.0'` and `FEED_CACHE_TTL_SECONDS: 300`. In `doGet`, after resolving `folderId` and `maxFiles`:

```js
const isFresh = Boolean(e && e.parameter && (e.parameter.fresh === '1' || e.parameter.fresh === 'true'));
const cacheKey = 'doGet:' + folderId + ':' + maxFiles;
if (!isFresh) {
  const cachedJson = CacheService.getScriptCache().get(cacheKey);
  if (cachedJson) {
    try {
      const cachedPayload = JSON.parse(cachedJson);
      cachedPayload.cached = true;
      return jsonOut_(cachedPayload);
    } catch (err) {
      // Corrupt cache entry: ignore and rebuild from Drive.
    }
  }
}
```

Build the success payload with `cached: false`, `code_version: CONFIG.CODE_VERSION`, `generated_at_ist: Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss'+05:30'")`. Before returning, cache it best-effort:

```js
try {
  const serialized = JSON.stringify(payload);
  if (serialized.length < 95000) {
    CacheService.getScriptCache().put(cacheKey, serialized, CONFIG.FEED_CACHE_TTL_SECONDS);
  }
} catch (err) {
  // Cache is an optimisation only; never fail the request because of it.
}
```

Wrap each file's metadata read in the scan loop so one bad file cannot kill the feed:

```js
while (filesIter.hasNext()) {
  const f = filesIter.next();
  try {
    rawFiles.push({
      id: f.getId(),
      name: f.getName(),
      sizeBytes: f.getSize(),
      created: f.getDateCreated(),
    });
  } catch (err) {
    Logger.log('Skipping unreadable file in doGet: %s', f.getId());
  }
}
```

Never cache the `ok:false` branches.

- [ ] **Step 4: Run the full suite**

Run: `node --test tests/code_gs.test.js` → PASS; `python -m unittest discover -s tests -p "test_*.py"` → OK; `python scripts/scan_secrets.py` → 0 leaks.
Then deploy manually (paste `Code.gs`, Manage deployments → New version) and open the `GAS_FEED_URL` in a browser: the JSON must include `"cached": false` and `"code_version": "1.3.0"`, and a reload must show `"cached": true`. (Task 2 adds the automated checker.)

- [ ] **Step 5: Commit**

```bash
git add Code.gs tests/code_gs.test.js
git commit -m "feat(gas): cache and version the doGet feed"
```

---

### Task 2: Scheduled feed health check

**Files:**
- Create: `scripts/check_feed.py`
- Create: `tests/test_check_feed.py`
- Create: `.github/workflows/health-check.yml`
- Modify: `docs/OPERATIONS.md`

**Interfaces:**
- Consumes: `CONFIG.CODE_VERSION` from `Code.gs` (Task 1), `GAS_FEED_URL` from the `github-pages` environment.
- Produces: `check_feed(feed_url: str, expected_version: str, timeout: int = 20) -> tuple[bool, str]` returning `(ok, human_message)`; CLI exit code `0` on pass, `1` on fail.

- [ ] **Step 1: Write the failing test**

```python
def test_flags_old_deployment(self):
    body = json.dumps({"ok": True, "code_version": "1.2.0", "editions": []}).encode()
    with serve_once(body) as url:  # existing local HTTP helper pattern
        ok, message = check_feed(url, expected_version="1.3.0")
    self.assertFalse(ok)
    self.assertIn("1.2.0", message)

def test_accepts_matching_version(self):
    body = json.dumps({"ok": True, "code_version": "1.3.0", "editions": []}).encode()
    with serve_once(body) as url:
        ok, message = check_feed(url, expected_version="1.3.0")
    self.assertTrue(ok)

def test_flags_feed_error(self):
    body = json.dumps({"ok": False, "error": "DRIVE_FOLDER_ID is not configured"}).encode()
    with serve_once(body) as url:
        ok, message = check_feed(url, expected_version="1.3.0")
    self.assertFalse(ok)
    self.assertIn("DRIVE_FOLDER_ID", message)
```

Reuse the local-server helper already used by `tests/test_publish_to_stoat.py` (copy the small `ThreadingHTTPServer` helper into this file).

- [ ] **Step 2: Run it and confirm it fails**

Run: `python -m unittest tests.test_check_feed -v`
Expected: ImportError for `check_feed`.

- [ ] **Step 3: Implement the checker**

`scripts/check_feed.py` (stdlib `urllib`, `json`, `re`, `argparse`):

```python
CODE_GS = Path(__file__).resolve().parent.parent / "Code.gs"

def expected_code_version() -> str:
    match = re.search(r"CODE_VERSION:\s*'([^']+)'", CODE_GS.read_text(encoding="utf-8"))
    return match.group(1) if match else ""

def check_feed(feed_url: str, expected_version: str, timeout: int = 20) -> tuple[bool, str]:
    """Fetch the GAS feed and verify ok + deployed code version."""
    try:
        with urllib.request.urlopen(feed_url, timeout=timeout) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except Exception as exc:
        return False, f"Feed unreachable: {type(exc).__name__}"
    if not payload.get("ok"):
        return False, "Feed error: " + str(payload.get("error") or "unknown")[:160]
    deployed = str(payload.get("code_version") or "missing")
    if expected_version and deployed != expected_version:
        return False, f"GAS deployment is outdated: feed reports {deployed}, repo expects {expected_version}. Deploy -> Manage deployments -> New version."
    editions = len(payload.get("editions") or [])
    return True, f"Feed healthy: {editions} edition(s), code {deployed}"
```

CLI: `--url` defaults to `GAS_FEED_URL` env var, `--expected` defaults to `expected_code_version()`.

- [ ] **Step 4: Add the workflow and run docs**

`.github/workflows/health-check.yml`:

```yaml
name: Feed Health Check

on:
  schedule:
    - cron: "17 */6 * * *"
  workflow_dispatch:

permissions:
  contents: read
  issues: write

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    environment: github-pages
    steps:
      - uses: actions/checkout@<pinned-sha> # same pin as ci-validate.yml
      - name: Check live GAS feed
        id: feed
        env:
          GAS_FEED_URL: ${{ vars.GAS_FEED_URL || secrets.GAS_FEED_URL }}
        run: python scripts/check_feed.py
      - name: Open or update an issue on failure
        if: failure()
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          title="Feed health check failing"
          existing=$(gh issue list --state open --search "in:title \"$title\"" --json number --jq '.[0].number')
          body="Run: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"
          if [ -n "$existing" ]; then gh issue comment "$existing" --body "$body"; else gh issue create --title "$title" --body "$body"; fi
```

Add a `## Feed health check` section to `docs/OPERATIONS.md` explaining the 6-hour schedule, the issue it opens, and that an outdated-version message means the GAS deployment must be updated.

- [ ] **Step 5: Verify and commit**

Run: `python -m unittest tests.test_check_feed -v` → PASS; against the live deployed feed the CLI must report either healthy or the exact outdated-version message.
`git add scripts/check_feed.py tests/test_check_feed.py .github/workflows/health-check.yml docs/OPERATIONS.md`
`git commit -m "feat(ops): scheduled GAS feed health check"`

---

### Task 3: Fix folder-ID naming in docs and refresh README

**Files:**
- Modify: `docs/GAS_SETUP.md`, `docs/QUICK_START_LINKS.md`, `docs/ECOSYSTEM_WORKFLOW.md`, `README.md`, `CHANGELOG.md`

- [ ] **Step 1: Rewrite the Script Properties tables**

In `docs/GAS_SETUP.md` the Script Properties table row becomes:

```markdown
| `GDRIVE_FOLDER_ID` | **Required** | Your Google Drive folder ID (string after `/folders/`). `DRIVE_FOLDER_ID` is also accepted by `doGet`, but `GDRIVE_FOLDER_ID` is the primary key. |
```

Keep the GitHub Environment section on `DRIVE_FOLDER_ID` (that is the real variable name) and add one sentence: "GitHub Environment uses `DRIVE_FOLDER_ID`; Apps Script Script Properties use `GDRIVE_FOLDER_ID` (with `DRIVE_FOLDER_ID` accepted as a fallback)."

Make the same distinction in `docs/QUICK_START_LINKS.md` and `docs/ECOSYSTEM_WORKFLOW.md` (its sequence diagram currently says Script Properties hold `DRIVE_FOLDER_ID`).

- [ ] **Step 2: Add the deployment-drift troubleshooting row**

In `docs/GAS_SETUP.md` troubleshooting (and README's troubleshooting table):

```markdown
| Web app returns `DRIVE_FOLDER_ID is not configured` even though the property exists | The Web App deployment is pinned to an old version. Deploy -> Manage deployments -> edit the Web app -> Version: **New version** -> Deploy (same URL). |
```

- [ ] **Step 3: Refresh README badges and release note**

Change `release-v1.1.0` to `release-v1.2.4`, and replace the "New in v1.1.0" paragraph with a short "New in v1.2.4" line pointing at `CHANGELOG.md` (premium site polish, OG cover, Stoat website link, GAS feed diagnostics).

- [ ] **Step 4: Verify no ambiguous instruction remains**

Run: `git grep -n "DRIVE_FOLDER_ID" -- docs README.md` and check every remaining hit is either the GitHub Environment name or explicitly says it is a fallback.

- [ ] **Step 5: Commit**

```bash
git add docs/GAS_SETUP.md docs/QUICK_START_LINKS.md docs/ECOSYSTEM_WORKFLOW.md README.md CHANGELOG.md
git commit -m "docs: clarify GDRIVE_FOLDER_ID vs DRIVE_FOLDER_ID and deployment drift"
```

---

### Task 4: Optimize the architecture images and precache

**Files:**
- Create: `site/images/ecosystem-architecture.webp`, `site/images/security-architecture.webp`
- Delete: `site/images/ecosystem-architecture.png`, `site/images/security-architecture.png`
- Modify: `site/index.html`, `site/sw.js`, `docs/ECOSYSTEM_WORKFLOW.md` (if it references the png paths)

**Interfaces:**
- Consumes: the existing `<img>` tags at `site/index.html` (`alt` text stays identical).
- Produces: two WebP files 1344×756, each under 250 KB; `CORE_ASSETS` no longer contains them.

- [ ] **Step 1: Convert and measure**

Run (dev-only, Pillow is not a repo dependency):

```python
from PIL import Image
for name in ("ecosystem-architecture", "security-architecture"):
    src = rf"site/images/{name}.png"
    dst = rf"site/images/{name}.webp"
    Image.open(src).convert("RGB").save(dst, "WEBP", quality=82, method=6)
```

Then print each file size and assert `size < 250 * 1024`. If a file is still over, lower quality to 76 and re-measure; do not go below 70.

- [ ] **Step 2: Update the markup**

```html
<img src="./images/ecosystem-architecture.webp" alt="AI and IT DAILY 100% Cloud Ecosystem Architecture Diagram" width="1344" height="756" loading="lazy" decoding="async" />
<img src="./images/security-architecture.webp" alt="Zero-Secret DevSecOps Cloud Security Flow Diagram" width="1344" height="756" loading="lazy" decoding="async" />
```

- [ ] **Step 3: Update the service worker**

Remove both image entries from `CORE_ASSETS`. In the fetch handler, for same-origin requests whose `destination === 'image'` (or extension `.webp`/`.png`), use:

```js
event.respondWith(
  caches.match(req).then((cached) => {
    const network = fetch(req)
      .then((res) => {
        if (res.ok) caches.open(CACHE_NAME).then((cache) => cache.put(req, res.clone()));
        return res;
      })
      .catch(() => cached);
    return cached || network;
  })
);
```

- [ ] **Step 4: Verify**

- Both WebP files exist, are 1344×756 and < 250 KB; no `.png` reference remains: `git grep -n "architecture.png" -- site`.
- Serve locally and confirm HTTP 200 for both WebP files and no 404 for the old PNGs.
- Headless DOM: both `<img>` elements have non-empty `src` and `alt`.
- `node --test tests/` and `python -m unittest discover -s tests -p "test_*.py"` pass.

- [ ] **Step 5: Commit**

```bash
git add site/images site/index.html site/sw.js
git commit -m "perf(site): serve optimized WebP architecture diagrams and cache images on demand"
```

---

### Task 5: Stale-while-revalidate for static assets

**Files:**
- Modify: `site/sw.js`
- Create: `tests/site_sw.test.js`

**Interfaces:**
- Consumes: `site/sw.js` fetch handler.
- Produces: navigation + `editions.json` stay network-first; static same-origin GET assets are stale-while-revalidate.

- [ ] **Step 1: Write the failing test**

Load `site/sw.js` with `vm.runInNewContext` and a stub `self` that records `install`/`activate`/`fetch` handlers, a stub `caches` with an in-memory map, and a stub `fetch`. Assert:

```js
// cached CSS is returned immediately, and the network copy replaces it in the cache
const cachedResponse = new Response('old');
await caches.put(new Request('https://example.test/assets/styles.css'), cachedResponse);
fetch = async () => new Response('new');
const event = { request: new Request('https://example.test/assets/styles.css'), respondWith: (p) => (handled = p) };
handlers.fetch(event);
const response = await handled;
assert.equal(await response.text(), 'old');
await flushMicrotasks();
assert.equal(await (await caches.match(event.request)).text(), 'new');
```

Also assert a navigation request still uses network-first (fetch called first, cached index used only on failure).

- [ ] **Step 2: Run it and confirm it fails**

Run: `node --test tests/site_sw.test.js`
Expected: FAIL because the current handler is cache-first with no background refresh.

- [ ] **Step 3: Implement the strategy**

Keep the existing branches for `editions.json` and `req.mode === 'navigate'`. Replace the final cache-first block with stale-while-revalidate as shown in Task 4 Step 3, generalized (not image-only). Bump `CACHE_NAME` to `ai-it-daily-v9`.

- [ ] **Step 4: Verify**

Run: `node --test tests/site_sw.test.js` → PASS; `node --check site/sw.js`; manual: load site, edit CSS locally, reload twice → second reload shows new CSS without changing `CACHE_NAME`.

- [ ] **Step 5: Commit**

```bash
git add site/sw.js tests/site_sw.test.js
git commit -m "perf(site): stale-while-revalidate for static assets"
```

---

### Task 6: Static site guard in CI

**Files:**
- Create: `scripts/check_site.py`
- Create: `tests/test_check_site.py`
- Modify: `.github/workflows/ci-validate.yml`

**Interfaces:**
- Produces: `check_site(site_dir: Path) -> list[str]` returning human-readable failures (empty list = pass); CLI exit `1` when the list is non-empty.

- [ ] **Step 1: Write the failing tests**

```python
def test_repo_site_passes(self):
    self.assertEqual(check_site(Path("site")), [])

def test_detects_duplicate_id(self):
    with temp_site('<div id="a"></div><div id="a"></div>') as site:
        self.assertTrue(any("duplicate id" in f for f in check_site(site)))

def test_detects_broken_anchor(self):
    with temp_site('<a href="#missing">x</a>') as site:
        self.assertTrue(any("#missing" in f for f in check_site(site)))

def test_detects_img_without_alt(self):
    with temp_site('<img src="./brand-icon.png">') as site:
        self.assertTrue(any("alt" in f for f in check_site(site)))
```

`temp_site` copies the real `site/` into a temp dir and overwrites `index.html` with the fixture plus a minimal valid head (so unrelated checks do not mask the target failure).

- [ ] **Step 2: Run and confirm failure**

Run: `python -m unittest tests.test_check_site -v`
Expected: ImportError for `check_site`.

- [ ] **Step 3: Implement `scripts/check_site.py`**

Using `html.parser.HTMLParser` and `json`/`struct`/`pathlib` only:

- unique `id` attributes in `index.html`
- every `href="#x"` has a matching `id`
- every `<img>` has a non-empty `alt`
- `og:image`, `og:title`, `og:description`, `twitter:card`, `twitter:image` present
- `site/og-cover.png` exists, starts with the PNG signature and its IHDR width/height are 1200×630
- `site/site.webmanifest` parses, and every icon `src` file exists
- every path in `sw.js` `CORE_ASSETS` exists on disk
- `site/assets/styles.css` has balanced `{` / `}`
- `site/index.html` references `assets/styles.css`, `assets/app.js` and `assets/lib.js` if Task 7 is done

- [ ] **Step 4: Wire it into CI**

Add to `.github/workflows/ci-validate.yml` after the existing manifest check:

```yaml
      - name: Check site JS syntax
        run: node --check site/assets/app.js site/sw.js

      - name: Validate static site (anchors, IDs, alt, OG, manifest, SW assets)
        run: python scripts/check_site.py
```

- [ ] **Step 5: Verify and commit**

Run: `python -m unittest tests.test_check_site -v` → PASS; `python scripts/check_site.py` → exit 0; deliberately break an anchor in a temp copy and confirm a clear failure.
`git add scripts/check_site.py tests/test_check_site.py .github/workflows/ci-validate.yml`
`git commit -m "test(ci): guard the static site with syntax and structure checks"`

---

### Task 7: Extract site message helpers and unit-test them

**Files:**
- Create: `site/assets/lib.js`
- Create: `tests/site_lib.test.js`
- Modify: `site/assets/app.js`, `site/index.html`, `site/sw.js` (`CORE_ASSETS`)

**Interfaces:**
- Produces: global `AIITLib` (and `module.exports` under Node) with:
  - `parseIsoDate(value: string) -> {display: string} | null`
  - `escapeHtml(value: unknown) -> string`
  - `formatStoatMessage(options: {edition, mode, dateValue, hindi, english}) -> {ok: boolean, text: string, warnings: string[]}`
  - `relativeTime(fromIso: string, now?: Date) -> string` (e.g. `"2 min ago"`, `"just now"`)
- Consumes: `app.js` calls these instead of its local copies.

- [ ] **Step 1: Write the failing tests**

```js
const lib = require('../site/assets/lib.js');

test('full message keeps the contract and website footer', () => {
  const { ok, text } = lib.formatStoatMessage({
    edition: 'Morning', mode: 'full', dateValue: '2026-12-23',
    hindi: 'https://drive.google.com/file/d/H/view',
    english: 'https://drive.google.com/file/d/E/view',
  });
  assert.equal(ok, true);
  assert.match(text, /^📰 AI & IT DAILY\r?\nMorning Edition \| 23 Dec 2026 \| 09:00 AM IST/);
  assert.match(text, /\n\n🇮🇳 Hindi PDF: https:\/\/drive\.google\.com\/file\/d\/H\/view/);
  assert.match(text, /\n\n🌐 Website: https:\/\/sudhirdevops1\.github\.io\/ai-it-daily-cloud\/$/);
});

test('invalid URL is rejected with a warning', () => {
  const result = lib.formatStoatMessage({ edition: 'Night', mode: 'full', dateValue: '2026-12-23', hindi: 'not-a-url' });
  assert.equal(result.ok, false);
  assert.ok(result.warnings.some((w) => /not a valid http/.test(w)));
});

test('parseIsoDate rejects impossible dates', () => {
  assert.equal(lib.parseIsoDate('2026-02-31'), null);
  assert.deepEqual(lib.parseIsoDate('2026-12-23'), { display: '23 Dec 2026' });
});

test('relativeTime is human and bounded', () => {
  const now = new Date('2026-12-24T10:00:00Z');
  assert.equal(lib.relativeTime('2026-12-24T09:59:40Z', now), 'just now');
  assert.equal(lib.relativeTime('2026-12-24T09:58:00Z', now), '2 min ago');
  assert.equal(lib.relativeTime('2026-12-24T07:00:00Z', now), '3 hr ago');
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `node --test tests/site_lib.test.js`
Expected: Cannot find module `../site/assets/lib.js`.

- [ ] **Step 3: Move the helpers**

Cut `parseIsoDate`, `isHttpUrl`, `escapeHtml` and `formatStoatMessage` from `app.js` into `lib.js`, wrapped as:

```js
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AIITLib = api;
})(typeof window !== 'undefined' ? window : null, function () {
  // ...functions...
  return { parseIsoDate, escapeHtml, isHttpUrl, formatStoatMessage, relativeTime };
});
```

In `index.html`, load `./assets/lib.js` before `./assets/app.js`. In `app.js`, replace the local definitions with `var lib = window.AIITLib;` and `var formatStoatMessage = lib.formatStoatMessage;` etc. Add `./assets/lib.js` to `CORE_ASSETS` and bump `CACHE_NAME`.

`relativeTime(fromIso, now)` returns `just now` under 60 s, `N min ago` under 60 min, `N hr ago` under 24 h, `N day(s) ago` beyond.

- [ ] **Step 4: Verify**

Run: `node --test tests/site_lib.test.js` → PASS; `node --test tests/` → PASS; headless DOM of the local site still renders the message previews with the website footer (`Website: undefined` must not appear).

- [ ] **Step 5: Commit**

```bash
git add site/assets/lib.js site/assets/app.js site/index.html site/sw.js tests/site_lib.test.js
git commit -m "refactor(site): extract testable message helpers"
```

---

### Task 8: Reader freshness chip, auto-refresh and filter selection

**Files:**
- Modify: `site/assets/app.js`, `site/assets/lib.js`, `site/index.html`, `tests/site_lib.test.js`

**Interfaces:**
- Consumes: `relativeTime` (Task 7), `siteConfig.gas_feed_url`, `manifestData`.
- Produces: `#feed-sync` element text `"Synced 2 min ago · 6 PDFs"`; `refreshFeed()` re-runs the GAS fetch; auto-refresh every 5 minutes only while visible.

- [ ] **Step 1: Add the element and the failing test**

In the reader section head, under `#feed-status-sub`:

```html
<p id="feed-sync" class="feed-sync" role="status" aria-live="polite"></p>
```

Add to `tests/site_lib.test.js`:

```js
test('relativeTime handles future and invalid input safely', () => {
  const now = new Date('2026-12-24T10:00:00Z');
  assert.equal(lib.relativeTime('2026-12-24T10:05:00Z', now), 'just now');
  assert.equal(lib.relativeTime('not-a-date', now), '');
});
```

- [ ] **Step 2: Implement in `app.js`**

- After a successful feed load: `lastSyncAt = liveJson.updated_at_ist || new Date().toISOString();` and render `"Synced " + relativeTime(lastSyncAt) + " · " + total + " PDFs"` into `#feed-sync`.
- Every 60 s while visible, re-render the chip text from `lastSyncAt` (no network).
- `setInterval(refreshFeed, 5 * 60 * 1000)` guarded by `document.visibilityState === 'visible'`; pause on `visibilitychange` hidden, refresh once on return to visible.
- In `renderEditions`, when a filter/search leaves `activePdf` out of `filtered`, clear `activePdf` and auto-open the first PDF of the new list.
- CSS: `.feed-sync { margin-top: 8px; font-family: var(--font-mono); font-size: .72rem; color: var(--muted); }`.

- [ ] **Step 3: Verify**

- `node --test tests/site_lib.test.js` → PASS.
- Headless DOM with the live config: `#feed-sync` text matches `/Synced .+ · 6 PDFs/`.
- Headless DOM after typing a filter is not testable headlessly; manually verify in Edge that switching Morning/Night updates the viewer to a PDF in that list.
- No console errors in the headless run.

- [ ] **Step 4: Commit**

```bash
git add site/assets/app.js site/assets/lib.js site/index.html tests/site_lib.test.js
git commit -m "feat(site): reader freshness chip and visibility-aware feed refresh"
```

---

### Task 9: Repo hygiene

**Files:**
- Modify: `.github/workflows/update-edition.yml`
- Create: `.github/workflows/codeql.yml`
- Modify: `docs/OPERATIONS.md`
- Remote: delete `SudhirDevOps1-patch-1`

- [ ] **Step 1: Pin the remaining actions**

Resolve the SHAs with `gh api repos/actions/checkout/git/ref/tags/v7 --jq .object.sha` (dereference annotated tags until the `commit` type) and the same for `actions/setup-python` `v7`. Replace `@v7` in `update-edition.yml` with `@<sha> # v7`, matching `ci-validate.yml` style.

- [ ] **Step 2: Add CodeQL**

```yaml
name: CodeQL

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  schedule:
    - cron: "23 3 * * 1"

permissions:
  contents: read
  security-events: write

jobs:
  analyze:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    strategy:
      fail-fast: false
      matrix:
        language: ["javascript-typescript", "python"]
    steps:
      - uses: actions/checkout@<pinned-sha>
      - uses: github/codeql-action/init@<pinned-sha> # v4
        with:
          languages: ${{ matrix.language }}
      - uses: github/codeql-action/analyze@<pinned-sha> # v4
```

- [ ] **Step 3: Delete the stale remote branch**

Confirm it is already merged: `git merge-base --is-ancestor origin/SudhirDevOps1-patch-1 origin/main; echo $?` → `0`. Then `git push origin --delete SudhirDevOps1-patch-1`.

- [ ] **Step 4: Document the GitHub-side leftovers**

In `docs/OPERATIONS.md`, add a short "History rewrite leftovers" note: old PR refs (`refs/pull/*/head`) and cached commit views survive a force-push; the purge request goes to GitHub Support and is verified by checking that `https://api.github.com/repos/SudhirDevOps1/ai-it-daily-cloud/commits/<old-sha>` returns 404.

- [ ] **Step 5: Verify and commit**

`gh workflow list` shows CodeQL; `gh api repos/SudhirDevOps1/ai-it-daily-cloud/branches --jq '.[].name'` no longer lists the stale branch; YAML parses (`python -c "import yaml"` is not available in the repo runtime, so validate with `gh workflow view codeql.yml` after push).

```bash
git add .github/workflows/update-edition.yml .github/workflows/codeql.yml docs/OPERATIONS.md
git commit -m "chore(repo): pin actions, add CodeQL and document rewrite leftovers"
```

---

## Out of scope (deliberately)

- Removing the Drive folder ID from the public runtime `config.json` (design change: the folder iframe is a product feature).
- Purging old PR refs on GitHub (requires GitHub Support; a draft is prepared).
- Framework migration or a full visual rewrite of the site.
