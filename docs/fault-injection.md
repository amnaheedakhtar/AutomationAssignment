# Controlled fault-injection exercises

Faults are injected only on dedicated branches or inside the local browser context (route interception). The public site is never affected. **Injected behaviour is never reported as a real product defect.**

## FI-01 — script fault (required)
**Change:** AE-12 expected total uses `CART_QUANTITY + 1` on branch `fault/fi-01-wrong-cart-total`.
```bash
bash tools/fault-injection/fi-01-create-branch.sh
npx playwright test tests/ui/cart.spec.ts -g "AE-12 quantity" --project=ui --retries=0
npm run rca
```
**Expected RCA:** `TEST_SCRIPT_DEFECT` (value mismatch + failing spec in commit diff), confidence ≈ 0.85.
**Fix:** `git revert HEAD` (minimal patch) → rerun → pass. Push branch and open a PR so CI shows before/after.

## FI-02 — network fault (required)
**Change:** `page.route(/add_to_cart/, abort)` inside the test context only.
```bash
npm run fi:02
npm run rca
```
**Expected RCA:** `ENVIRONMENT_OR_NETWORK` (test-controlled); evidence shows first-party request failure `GET /add_to_cart/<id> -> net::ERR_FAILED`; PRODUCT_DEFECT score forced to 0.

## FI-03 — timing fault (stretch)
**Change:** interceptor delays `/add_to_cart` by 12 s (> 10 s expect timeout). No sleeps in the test.
```bash
npm run fi:03 -- --repeat-each=3
npm run rca
```
**Expected RCA:** `TIMING_OR_FLAKINESS`; show 3/3 reproduction; set `FI03_DELAY_MS=3000` to show it passes when within the timeout (synchronisation isolated).

---

## Evidence record (fill in from real runs — do not invent values)

### FI-01
| Item | Value |
|---|---|
| Branch / injection commit | |
| Before run (link / local report) | |
| RCA classification + confidence | |
| AI hypothesis (if enabled) | |
| My rebuttal / checks performed | |
| Human decision (accept / reject) + date | |
| Fix commit | |
| After run (pass) | |

### FI-02
| Item | Value |
|---|---|
| Command / commit | |
| Network evidence (from rca-summary.md) | |
| RCA classification + confidence | |
| AI hypothesis (if enabled) | |
| My rebuttal / checks performed | |
| Human decision + date | |
| Control run without injection (pass) | |

### FI-03 (optional)
| Item | Value |
|---|---|
| Repeat count / reproducibility | |
| RCA classification | |
| Isolation result (FI03_DELAY_MS=3000) | |
