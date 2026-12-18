# Skill: rca

**Used by:** RCA agent (`tools/rca/*`) · **Human checkpoint:** reviewer verifies evidence and classification; every record is `HYPOTHESIS_PENDING_REVIEW`.

## Evidence hierarchy (strongest first)
1. Failing assertion: message, expected vs received, location, failed step.
2. Network evidence: first-party request failures, HTTP 5xx (`rca-evidence` attachment).
3. Code diff since base ref (`run.changedFiles`).
4. Retry behaviour (failed then passed = intermittent).
5. Trace / DOM snapshot / screenshot (inspected by the human; presence raises confidence).
6. Console errors (weak; often noise from third parties).

Distinguish the **first failure** from downstream symptoms: a missing modal after an aborted request is a network symptom, not a locator problem.

## Classification policy
| Category | Required signal |
|---|---|
| TEST_SCRIPT_DEFECT | assertion/locator failure **and** failing spec or page object changed in diff; fails deterministically |
| LOCATOR_OR_UI_CHANGE | element not found, no code change, no request failures |
| ENVIRONMENT_OR_NETWORK | first-party request failure, net::ERR_*, 5xx, runner/browser setup failure |
| TIMING_OR_FLAKINESS | passed on retry, or test-controlled delay (FI-03) |
| TEST_DATA_OR_STATE | data conflict (account exists, fixture setup failed) |
| THIRD_PARTY_DEPENDENCY | only third-party requests failing |
| PRODUCT_DEFECT | value assertion fails, code/network/data ruled out **and** confirmed by isolated re-run + manual check. Auto-confidence capped at 0.45 |
| UNKNOWN | best hypothesis below 0.5, or evidence missing |

Injected faults (annotation `fault-injection`) can **never** be PRODUCT_DEFECT.

## JSON schema
`tools/rca/rca-record.schema.json`. Every record contains ranked hypotheses with `evidence_for` / `evidence_against`, alternatives, validation command, owner and `requires_human_approval: true`.

## Confidence rubric
| Score | Meaning |
|---|---|
| ≥ 0.80 | Two independent signals agree (e.g. diff + value mismatch) |
| 0.60–0.79 | One strong signal, no contradicting evidence |
| 0.50–0.59 | Plausible; human must validate before acting |
| < 0.50 | Reported as UNKNOWN |

Adjustments: −0.15 if trace missing; −0.10 if a competing hypothesis is within 0.15; AI agreement +0.05; AI disagreement −0.10 and flag.

## Uncertainty policy
- Say what was **not** checked. Missing artifacts lower confidence automatically.
- Never "repair" by deleting assertions or raising timeouts without evidence.
- Validate by re-running the isolated test (`--repeat-each=3 --retries=0`) before recommending a code change. Never silently edit.
