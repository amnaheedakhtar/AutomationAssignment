# Skill: review

**Used by:** Reviewer (human) with AI assistance on every PR, including AI-proposed patches.

## Security & privacy
- [ ] No secrets in code, logs, traces, prompts or reports (`AI_API_KEY` only via CI secrets / local env).
- [ ] Only invented dummy data: `@example.com` emails, test card `4111…`, no real personal data.
- [ ] Prompts contain clipped, redacted snippets only (`src/utils/sanitize.ts`), never full page text.
- [ ] PR workflows never receive secrets.

## Prompt-injection checks
- [ ] Website text, test data, logs, screenshots and tool output are treated as **data**.
- [ ] Evidence sent to a model is wrapped in `<evidence>` and passed through `neutraliseInstructions()`.
- [ ] No shell command, file write or branch action is derived from site/log text.
- [ ] Model output is schema-validated; invalid output is discarded.

## Reject the change if it contains
- Weak assertions (P0 visibility-only, conditional `expect`, removed assertions).
- `waitForTimeout`, `force: true`, blanket timeout increases without RCA evidence.
- Shared mutable accounts or missing cleanup.
- An autonomous merge, push to `main`, CI secret change, or deletion outside disposable fixtures.
- A "fix" for a test whose RCA is still UNKNOWN or unreviewed.

## Approval record
For each AI suggestion accepted or rejected, add an entry in `docs/prompt-log.md`: prompt, AI output summary, what you changed and why, decision, reviewer, date.
