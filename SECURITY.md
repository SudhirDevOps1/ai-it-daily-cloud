# Security Policy

## Zero-Secret Rule

This repository is **public**. Never commit, log, or share:

- `STOAT_WEBHOOK_URL`
- `STOAT_BOT_TOKEN`
- Google OAuth tokens, service account JSON files, or `.env` files
- Any real API key or webhook ID/token

Always store secrets in:
- **Google Apps Script:** `Project Settings -> Script Properties`
- **GitHub:** `Settings -> Secrets and variables -> Actions`

## If You Accidentally Paste or Commit a Webhook URL

1. Immediately **delete and regenerate** the webhook in your Stoat channel settings.
2. Update `STOAT_WEBHOOK_URL` in Google Apps Script **Script Properties** and GitHub **Actions Secrets**.
3. If it was committed to git, remove it and rewrite history before pushing publicly.

## Automated Checks

Every push and pull request runs [ci-validate.yml](./.github/workflows/ci-validate.yml), which checks code syntax and scans all tracked files for accidentally committed webhook URLs and tokens.

## Reporting a Security Issue

Please open a private security advisory on GitHub instead of posting sensitive details in a public issue.
