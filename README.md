# AI Level-3 QA — Playwright + Agentic RCA (Automation Exercise)

Production-style Playwright/TypeScript automation for https://automationexercise.com with risk-based scenarios, isolated fixtures, CI on schedule/PR, and an evidence-based, human-reviewed RCA agent.

## Quick start
```bash
# Node.js 20+ (22 LTS recommended)
npm ci
npx playwright install --with-deps chromium
npm run check          # type-check + lint (policy: no sleeps, no force clicks)
npm test               # full suite
npm run rca            # build RCA report from the last run
npm run report         # open HTML report
```
Optional AI RCA locally (PowerShell: `$env:AI_API_KEY="..."`):
```bash
export AI_PROVIDER=anthropic AI_MODEL=<approved-model> AI_API_KEY=<key>
npm run rca
```
Without a key the RCA runs in deterministic mode and still produces JSON + Markdown.

## Commands
| Command | What it does |
|---|---|
| `npm test` | All projects (rca-unit, api, ui+integration; fault-injection tests skip unless enabled) |
| `npm run test:ui` / `test:api` | One layer |
| `npm run test:smoke` | `@smoke` subset |
| `npm run test:p0` | All P0 scenarios |
| `npm run test:rca-unit` | Offline unit tests for the RCA classifier |
| `npm run smoke:x3` | Three consecutive smoke runs → `reports/stability/summary.json` |
| `npm run fi:02` / `fi:03` | Network / timing fault injection (expected to fail) |
| `bash tools/fault-injection/fi-01-create-branch.sh` | Create FI-01 script-fault branch |
| `npm run rca` | `rca:collect` + `rca:analyze` |
| `npm run check` | `tsc --noEmit` + ESLint |

## Tags
`@AE-xx` scenario id · `@P0/@P1/@P2` risk · `@smoke` · `@negative` / `@edge` · `@api` · `@flagship` · `@fault-injection`.
Example: `npx playwright test --grep "@P0.*@negative"`.

## Layout
```
.github/workflows/playwright.yml  CI: 05:00 PKT daily, PR, manual; RCA always runs
config/env.ts                      non-secret settings
src/api/                           typed API client + zod schemas
src/pages/                         page objects
src/fixtures/test.ts               unique users, API setup/cleanup, evidence capture
src/data/                          typed test data (dummy only)
src/utils/                         money parsing, sanitising, logging, assertions
tests/ui | api | integration      24 catalogue scenarios (37 tests)
tests/fault-injection/             FI-02, FI-03
tools/rca/                         collect, classify, ai, analyze, schema, unit tests
tools/stability/                   3x smoke runner
skills/  agents/                   skill contracts and orchestrator
docs/                              strategy, traceability, architecture, AI policy, FI, scorecard, logs
```

## CI
- `schedule: '0 0 * * *'` = 05:00 Asia/Karachi (UTC+5, no DST). Scheduled runs only fire from the **default branch**.
- PR runs get **no secrets** → RCA uses deterministic mode.
- Collector + analyzer run with `if: always()` and `continue-on-error`; the final step makes the job status equal the **test** outcome.
- Artifacts: `playwright-report/`, `test-results/` (traces, screenshots, videos), `reports/` (JSON, JUnit, RCA).
- Setup: Settings → Secrets → Actions → `AI_API_KEY` (optional); Variables → `AI_PROVIDER`, `AI_MODEL`.

## Test data & isolation
Each test creates its own `@example.com` user via API 11 (or via UI when that is the scenario) and deletes it via API 12 in teardown, even on failure (`cleanup-log` attachment). Payment data is the dummy test card. No shared accounts.

## Limitations
- Third-party public site: data, markup and API wrappers may change — see `docs/assumptions-log.md`.
- Chromium only, 2 workers, to keep load low.
- Ad/analytics hosts are blocked to reduce noise.
- Invoice amount is asserted only when parseable.
- RCA rules are heuristics; every record is a hypothesis needing human review.
