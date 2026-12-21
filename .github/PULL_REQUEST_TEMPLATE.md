## Summary
- <!-- Describe what changed and why -->

## Checklist
- [ ] No real webhook URLs, tokens, personal Drive folder IDs, or credentials included
- [ ] `Code.gs` and `appsscript.json` remain valid
- [ ] `node --test tests/` passes
- [ ] `python -m unittest discover -s tests -p "test_*.py"` passes
- [ ] `scripts/publish_to_stoat.py` passes `--dry-run`
- [ ] `python scripts/scan_secrets.py` passes
- [ ] CI validation & secret-hygiene workflow passes
