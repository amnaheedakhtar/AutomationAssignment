# Prompt & human-decision log

The handout requires **at least five** real examples showing how you challenged or corrected AI suggestions. Record genuine interactions only — fabricated evidence is an automatic NOT READY.

Good candidates from this project:
- AI-written locators you replaced (e.g. CSS class → `getByTestId` / role).
- A conditional `expect` the AI produced that you rewrote as a typed helper.
- An RCA rule you corrected after seeing a wrong classification (e.g. flaky test labelled as script defect).
- An AI RCA opinion you rejected, with the artifact that disproved it.
- A security issue you caught (e.g. workflow input inlined into a shell script).

## Template

### #1 — <short title>
- **Date / tool / model:**
- **Prompt (sanitised):**
- **AI output (summary):**
- **Problem found:**
- **What I changed and why:**
- **Evidence (file / commit / run):**
- **Decision:** accepted / modified / rejected — reviewer:

## Entries

### #1 — Price parser read "Rs. 500" as 0.5; RCA mislabelled one failure
- **Date / tool / model:** 2026-12-18 / Claude Code (VS Code) / Claude Opus 5.5
- **Prompt (sanitised):** "4 tests failed on GitHub Actions (AE-12 ×2, AE-15, AE-17) — find out why." CI artifact `qa-report-50247500325-1` provided.
- **AI output (summary):** Read each failure's `error-context.md` and the RCA summary. All four were one root cause in `parsePrice` (`src/utils/money.ts`): it deleted every character except digits and dots, so the dot in the `Rs.` prefix survived — `"Rs. 500"` → `".500"` → `0.5`. Proposed taking the first number in the text instead.
- **Problem found:**
  - Test-code defect, not a site defect. Evidence per test: AE-12 expected 0.5 × 4 = 2, cart `Rs. 2000` parsed as 0.2; AE-12 boundary expected 12.5, got 0.125; AE-15 same as AE-12 at its first cart check; AE-17 searched the invoice for `0.5` while it read "Your total purchase amount is 500".
  - Tests comparing two parsed prices (e.g. AE-11) passed by accident because both sides were wrong by the same factor.
  - RCA (deterministic mode) gave 3 failures **UNKNOWN 0.45** with a human-review flag — acceptable. It gave AE-17 **ENVIRONMENT_OR_NETWORK 0.8**, which is wrong: the true class is **TEST_SCRIPT_DEFECT**. The rules had no way to tell that a shared helper was at fault, because the defect was already present in the baseline commit, so "no src/test file changed" ruled out script defect.
  - Confirmed this was not the planted FI-01 fault (FI-01 edits `tests/ui/cart.spec.ts`, not `money.ts`).
- **What I changed and why:** `parsePrice` now matches `/\d[\d,]*(?:\.\d+)?/` and removes thousands commas: `"Rs. 500"` → 500, `"Rs. 1,500"` → 1500, text with no number still throws. Checked against those inputs; `npm run check` and the 9 RCA unit tests pass. Pending: GitHub re-run to confirm the 4 UI tests.
- **Evidence (file / commit / run):** `src/utils/money.ts`; defect present in commit `0baf702`; run https://github.com/amnaheedakhtar/AutomationAssignment/actions/runs/50247500325 (`reports/rca/rca-summary.md` in its artifact).
- **Decision:** accepted / modified / rejected — reviewer:
