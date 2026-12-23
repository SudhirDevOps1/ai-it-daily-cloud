# Gap research — AI & IT DAILY (2026-12-24)

Research pass over the repo, the live GitHub Pages site, the live GAS feed and GitHub
settings. Every finding below was checked against the actual code or a live response;
none is a guess. The plan that implements this is
`docs/superpowers/plans/2026-12-24-reliability-and-polish.md`.

## What is already healthy

- Live site: HTTP 200, `v1.2.4` deployed, `og-cover.png` served (1200×630, 284 KB),
  service worker `ai-it-daily-v8`.
- Live GAS feed (Version 3 deployment): `ok: true`, 4 editions, 6 PDFs detected.
- Zero horizontal overflow at 320 / 390 / 768 / 1024 / 1440 / 1920 px.
- HTML audit: 26 internal anchors all resolve, 2 `<img>` both have `alt`, no duplicate IDs,
  no skipped heading levels.
- Tests: Node 23/23, Python 20/20, secret scanner 0 leaks.
- CI `validate` + Deploy Pages both green on `cdcfa1f`; branch protection on `main`
  (required `validate`, no force-push, admins not enforced).

## Findings, highest impact first

### 1. Feed does a full Drive scan on every request (no cache)
`Code.gs::doGet` calls `DriveApp.getFolderById(...).getFilesByType(...)` on every hit.
Apps Script executions show 0.7–1.2 s per `doGet` call. Every site visitor, every
reload and every preview costs Drive API quota. `CacheService` is not used anywhere
in `Code.gs` (`git grep CacheService` → no matches).

### 2. Deployment drift is invisible
The bug fixed today: the web app was pinned to `Version 1` (old `doGet` looking for
`DRIVE_FOLDER_ID`) while Script Properties stored `GDRIVE_FOLDER_ID`. The feed kept
returning `ok:false`; nothing detected it. `doGet` returns no version identifier, so
neither the site nor CI can tell whether the deployed code matches the repo.

### 3. Documentation uses two names for one Script Property
`GDRIVE_FOLDER_ID` is the primary key (`CONFIG.FOLDER_PROPERTY_KEY`), `DRIVE_FOLDER_ID`
is the GitHub Environment name and an accepted fallback in `doGet`. But
`docs/GAS_SETUP.md`, `docs/QUICK_START_LINKS.md` and `docs/ECOSYSTEM_WORKFLOW.md`
tell users to add `DRIVE_FOLDER_ID` in Apps Script Script Properties. This is exactly
the confusion that caused finding 2.

### 4. The two architecture images dominate the site payload
`site/images/security-architecture.png` 1188 KB and
`ecosystem-architecture.png` 1068 KB (both 1344×756). Both are precached by
`sw.js` on install, so the first install downloads ~2.3 MB of images. Displayed size
is at most ~600 px wide.

### 5. Service worker is cache-first with manual version bumps
Static assets are served from cache forever until `CACHE_NAME` changes. Every CSS/JS
change requires a manual `vN` bump, and a missed bump leaves returning visitors on
old assets.

### 6. CI does not validate the site at all
`ci-validate.yml` checks `Code.gs`, Python, tests and secrets, but never runs
`node --check` on `site/assets/app.js` / `site/sw.js`, never checks CSS brace
balance, anchors, duplicate IDs, image `alt`, OG meta or the OG image dimensions.
The `Website: undefined` bug I shipped and caught by hand would pass CI today.

### 7. No automated tests for site JavaScript
`tests/` covers `Code.gs` and the Python publisher only. The message formatter,
date parsing and escaping in `app.js` are untested, so a Windows-emoji or ordering
regression is only caught by eye.

### 8. Reader shows no freshness and does not refresh
The feed can change while the tab is open; the page fetches once on load. No
"synced X ago" indicator, no visibility-aware refresh, and a filter change can leave
the viewer showing a PDF that is no longer in the list.

### 9. Repo hygiene leftovers
- `README.md` release badge is `v1.1.0` and a "New in v1.1.0" note is stale.
- `update-edition.yml` uses `actions/checkout@v7` / `actions/setup-python@v7`
  (mutable tags) while the other workflows pin commit SHAs.
- Remote branch `SudhirDevOps1-patch-1` is a merged-PR leftover.
- No CodeQL / code-scanning workflow.
- Old PR refs still hold pre-rewrite commits (GitHub-side; needs a Support ticket,
  draft already prepared). Not fixable from the repo.
