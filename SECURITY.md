# Security Policy

## Zero-Secret Rule

This repository is **public**. Never commit, log, or share:

- `STOAT_WEBHOOK_URL`
- `STOAT_BOT_TOKEN`
- Google OAuth tokens, service account JSON files, or `.env` files
- Any real API key, webhook ID/token, or **personal Google Drive folder/file ID**

Always store secrets in:
- **Google Apps Script:** `Project Settings -> Script Properties`
- **GitHub:** `Settings -> Secrets and variables -> Actions`

## If You Accidentally Paste or Commit a Webhook URL

1. Immediately **delete and regenerate** the webhook in your Stoat channel settings.
2. Update `STOAT_WEBHOOK_URL` in Google Apps Script **Script Properties** and GitHub **Actions Secrets**.
3. If it was committed to git, remove it and rewrite history before pushing publicly.

## Automated Checks

Every push and pull request runs [ci-validate.yml](./.github/workflows/ci-validate.yml), which:
- runs the Python unit tests (`tests/test_publish_to_stoat.py`) and `Code.gs` behaviour tests (`tests/code_gs.test.js`);
- checks code syntax and the dry-run message formatter;
- scans all tracked files with [scripts/scan_secrets.py](./scripts/scan_secrets.py) for accidentally committed webhook URLs, API keys, private keys, tokens, and personal Google Drive IDs.

You can run the same checks locally:

```bash
node --test tests/
python -m unittest discover -s tests -p "test_*.py" -v
python scripts/scan_secrets.py
```

## Reporting a Security Issue

Please open a private security advisory on GitHub instead of posting sensitive details in a public issue.
