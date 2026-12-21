# Contributing

Thanks for improving **AI & IT DAILY**! This repository is a public, zero-secret
template — please keep it that way.

## Ground rules

1. **Never commit real secrets or personal IDs.** No webhook URLs, bot tokens,
   API keys, `.env` files, or personal Google Drive folder IDs. Use placeholders
   like `YOUR_GOOGLE_DRIVE_FOLDER_ID` / `EXAMPLE_...`.
2. Keep everything **100% cloud** — no local cron or always-on machine required.
3. Keep dependencies at **zero** where possible (Apps Script + Python stdlib + Node built-ins).

## Before opening a PR

Run the same checks CI runs:

```bash
python -m py_compile scripts/publish_to_stoat.py scripts/scan_secrets.py
node -e "const fs=require('fs'),vm=require('vm');new vm.Script(fs.readFileSync('Code.gs','utf8'));console.log('Code.gs syntax OK')"
node --test tests/code_gs.test.js
python -m unittest discover -s tests -p "test_*.py" -v
python scripts/scan_secrets.py
```

- Add or update tests when you change delivery behaviour (`Code.gs`) or the Python publisher.
- Update `README.md` / `SETUP_GUIDE.md` when you change configuration properties, triggers, or message formats.
- Keep `appsscript.json` scopes minimal — a new scope forces every user to re-authorize.

## Reporting security issues

Do **not** open a public issue. Follow [SECURITY.md](./SECURITY.md) and use a
private GitHub security advisory instead.
