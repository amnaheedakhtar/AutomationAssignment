# Test strategy — Automation Exercise

## Objective
Give release-quality evidence that the critical customer journeys of https://automationexercise.com work (identity, discovery, cart arithmetic, checkout, invoice), with failures diagnosed by an evidence-based, human-reviewed RCA workflow.

## Scope
**In scope:** 24 catalogue scenarios (AE-01…AE-24): 25 UI/integration tests and 12 API tests (14 APIs exercised, ≥ 8 distinct API assertions incl. negatives), CI on schedule/PR/manual, RCA, two fault injections (+1 stretch).

**Out of scope:** performance/load, security testing, cross-browser beyond Chromium, real payments, visual regression, mobile layouts, email delivery.

## Risk matrix
| Area | Impact if broken | Likelihood | Priority | Scenarios |
|---|---|---|---|---|
| Registration / login | Users locked out, no orders | Medium | P0 | AE-01–05 |
| Catalogue & search | Users can't find products | Medium | P0/P1 | AE-06–10, AE-24 |
| Cart arithmetic | Wrong charges, trust loss | Medium | P0 | AE-11–14 |
| Checkout & addresses | Orders lost or misdelivered | Medium | P0 | AE-15–16 |
| Invoice | Support load, compliance | Low | P1 | AE-17 |
| Engagement (review, contact, subscribe, recommended) | Minor | Low | P1/P2 | AE-18–21 |
| API contracts | Integrations break silently | Medium | P1 | AE-05, AE-22–24 |

Execution order on limited time: P0 → P1 → P2. Smoke subset (`@smoke`): AE-02, AE-06, AE-07, AE-11, AE-12, API-1, API-7.

## Approach
- **Oracles beyond visibility:** fixture vs UI field comparisons, arithmetic on parsed prices, UI vs API set equality, server state after action (API 14).
- **Negative/edge (≥ 6):** wrong password, unknown email, duplicate signup, zero-result search, missing API parameter, wrong HTTP methods, guest checkout blocked, large quantity, empty cart after removals, duplicate API create.
- **Isolation:** unique identity per test, API-based setup/teardown, cleanup even on failure, 2 workers.
- **Layers:** API for data/contract rules, UI for journeys, integration for consistency.

## Entry / exit criteria
- Entry: `npm run check` green; site reachable.
- Exit: all P0 pass; any failure has an RCA record reviewed by a human; three consecutive clean smoke runs or every failure triaged.

## Assumptions (see `assumptions-log.md` for observed behaviour)
- Site behaviour and data may change; tests read names/prices at run time.
- API returns HTTP 200 with business status in `responseCode`.
- Payment is simulated; only dummy card data is used.
- No documented max cart quantity; boundary test asserts arithmetic only.

## Coverage gaps (known)
- No cross-browser runs (Chromium only, to limit traffic).
- Invoice format undocumented: amount checked only when parseable.
- Search relevance oracle is "name contains term"; category-based matches would need a different oracle.
- Recommended items carousel content is random; only add-to-cart is asserted.
- No accessibility or visual checks.
