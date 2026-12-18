# Quality scorecard

Fill from real runs only (`reports/`, CI artifacts, `reports/stability/summary.json`). Leave blank rather than estimate.

| Metric | Source | Value |
|---|---|---|
| Execution pass rate (full suite) | `playwright-results.json` stats | |
| Flaky / retry rate | stats.flaky ÷ total | |
| Suite duration (CI) | stats.duration | |
| Smoke stability (3 consecutive runs) | `reports/stability/summary.json` | |
| RCA classification accuracy on known injections | FI-01, FI-02 records | __ / 2 |
| RCA unit tests | `npm run test:rca-unit` | __ / 9 |
| Time to triage (failure → reviewed RCA) | your timestamps | |
| AI agreement rate with deterministic rules | `rca-report.json` ai.agreement | |
| Model latency (median) | `audit.jsonl` latencyMs | |
| Maintenance effort (locator/script fixes this cycle) | commits | |

## Mandatory gate checklist
- [ ] Reproducible repo (`npm ci && npm test` works from README)
- [ ] ≥ 18 passing UI cases and ≥ 8 API assertions (site blockers evidenced)
- [ ] CI artifact capture (PR run + scheduled/manual run)
- [ ] Two labelled fault-injection RCAs
- [ ] One human-reviewed patch validation (FI-01 fix PR)
- [ ] Prompt/skill and security controls demonstrated
