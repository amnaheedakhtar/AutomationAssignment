# Assumptions & observations log

Record what you **observe** on the live site during the first runs; update tests' oracles to match documented behaviour, not guesses.

| # | Area | Assumption / expected | Observed (date) | Action |
|---|---|---|---|---|
| 1 | API | HTTP status always 200; business status in `responseCode`; JSON body with text/html content-type | | |
| 2 | API form encoding | Endpoints accept `application/x-www-form-urlencoded` (Playwright `form:`) | | If not, switch client to `multipart:` |
| 3 | Search | Results for "jeans" all contain "jeans" in the name | | |
| 4 | Zero-result search (API 5) | 200 with empty `products` list | | |
| 5 | Cart quantity | No documented maximum; qty 25 accepted | Qty 25 kept in cart (CI run 50247500325, 2026-12-18) | None |
| 6 | Invoice | Text file containing customer name and amount | Plain text: "Hi <name>, Your total purchase amount is 500. Thank you" (2026-12-18) | Amount is a whole number with no currency prefix |
| 7 | Ads | Google ad/vignette hosts blocked to remove noise | | |
| 8 | Consent banner | May appear by region; auto-dismissed by locator handler | | |
| 9 | Brand sidebar | Brand names rendered uppercase via CSS; tests read textContent | | |
| 10 | Category ids | Sidebar panels have ids `Women`, `Men`, `Kids` | | |
| 11 | Price format | Prices shown as `Rs. <amount>` | `Rs. 500`, `Rs. 2000`; old parser read the `Rs.` dot as a decimal point (0.5) (2026-12-18) | Fixed `parsePrice` in `src/utils/money.ts`; see prompt-log #1 |
| 12 | Bot check | Site reachable by automated browsers | Local runs held on "Please wait while your request is being verified..." for 60s+; normal browser and GitHub Actions get through (2026-12-15) | Run the suite on GitHub Actions |
