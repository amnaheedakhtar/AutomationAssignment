# Agent orchestrator

Defines when each skill runs, which tools it may use, handoffs, budgets and stop conditions.
All agents are **proposal-only**: humans own merges, releases and go/no-go.

## Pipeline

| # | Agent | Trigger | Skill | Allowed tools | Output | Human checkpoint | Stop / exit |
|---|---|---|---|---|---|---|---|
| 1 | Test design | New/changed requirement | `skills/test-design.md` | read docs, write `docs/traceability.csv` on a branch | scenario rows + missing-oracle questions | Reviewer approves coverage | all catalogue IDs mapped or flagged |
| 2 | Automation authoring | Approved scenarios | `skills/playwright.md` | edit `src/`, `tests/` on a feature branch; run `npm run check`, `npx playwright test <file>` | PR | PR review + CI gate | check + targeted tests green, or 3 failed attempts → hand to human |
| 3 | Execution orchestrator | schedule 05:00 PKT, PR, manual | — | `npx playwright test` (tagged/sharded) | JSON/JUnit/HTML, traces | none (read-only on site) | suite finished or 35-min timeout |
| 4 | RCA | after every run (`if: always()`) | `skills/rca.md` | read reports/artifacts/git diff; optional model call | `reports/rca/*.json|md`, `audit.jsonl` | Reviewer verifies evidence + class | every failure has a record (UNKNOWN allowed) |
| 5 | Repair proposal | RCA record reviewed, class ≠ PRODUCT_DEFECT/UNKNOWN | `skills/playwright.md` + `skills/review.md` | branch `fix/<scenario>`; run isolated test ×3 | minimal patch PR + before/after runs | Reviewer sign-off; **no autonomous merge** | patch passes ×3 or 2 attempts → human |
| 6 | Quality reporting | after RCA | — | read reports | scorecard update | Human owns release decision | report written |

## Tool boundaries
- **Allowed:** read repo, run npm scripts listed in `package.json`, create branches, open PRs.
- **Forbidden:** push to `main`, merge, edit CI secrets or workflow permissions, delete data outside disposable fixtures, run shell commands built from website/log text, load testing, security scanning.

## Budgets
| Item | Limit |
|---|---|
| Model calls per CI run | 1 per failed test, max 20 |
| Tokens per RCA call | ~2k in / 900 out (evidence clipped) |
| Model timeout | 45 s; on timeout use deterministic result |
| Repair attempts | 2 per scenario, then human |
| Test retries | 1 in CI, 0 locally and in fault-injection |

## Handoffs
`playwright-results.json` → `rca:collect` → `bundle.json` → `rca:analyze` → `rca-report.json` → human review → (optional) repair branch → PR → CI → human merge.

## Audit
Every model call writes provider, model, prompt hash, latency and outcome to `reports/rca/audit.jsonl`; sanitised prompts/responses go to `reports/rca/prompts/`. Human decisions go to `docs/prompt-log.md` and `docs/fault-injection.md`.

## Degraded mode
No key, `AI_DISABLED=true`, provider error or invalid JSON → deterministic RCA only. The job result always reflects the **test** step, never the RCA step.
