# Skill: playwright

**Used by:** Automation authoring agent · **Human checkpoint:** PR review + CI gate (`npm run check` and tests) before code is accepted.

## Locator policy (in order)
1. `getByRole` / `getByLabel` / `getByPlaceholder` / `getByText`.
2. Stable test attributes: the site ships `data-qa`, exposed via `getByTestId` (`testIdAttribute: 'data-qa'`).
3. Stable ids (`#cart_info_table`, `#susbscribe_email`) only when 1–2 are impossible — add a comment explaining the exception.
4. Never: XPath by position, `nth-child` chains, CSS classes tied to styling, `force: true`, `waitForTimeout`.

## Fixture isolation
- Every test gets a fresh browser context and a unique identity (`buildUser(workerIndex)`).
- Accounts are registered through `accounts.track()` so teardown deletes them via API 12 **even when the test fails**; status goes to the `cleanup-log` attachment.
- No persistent shared account. Parallel workers never share mutable data.

## Assertions
- Web-first assertions (`await expect(locator)…`) for UI state; they auto-wait.
- Message every important assertion with scenario ID and risk: `expect(x, 'AE-12 [P0] total').toBe(y)`.
- No conditional `expect`. If a value is optional by design, record an annotation instead.

## API patterns
- Use `AutomationExerciseApi` only. Bodies are JSON even with `text/html` content-type; parse text and validate with zod.
- Assert `responseCode` + `message` — HTTP status is always 200 on this site.

## Tracing and evidence
- `trace: retain-on-failure`, `screenshot: only-on-failure`, `video: retain-on-failure`.
- The `page` fixture attaches `rca-evidence` (console errors, sanitised request failures, first-party HTTP errors) on failure.

## Traffic discipline
- 2 workers, 1 retry in CI, no loops that hammer the site, ad/analytics hosts blocked to reduce noise (not an anti-bot bypass).

## Code review checklist
- [ ] Locators follow the policy; exceptions commented
- [ ] No sleeps, no force, no `.only`
- [ ] Assertions compare data, carry scenario ID + risk
- [ ] Test data unique per test; cleanup tracked
- [ ] `npm run check` passes; tests pass locally
- [ ] No secrets, personal or card data in code/fixtures
