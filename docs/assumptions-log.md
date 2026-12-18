# Assumptions & observations log

Record what you **observe** on the live site during the first runs; update tests' oracles to match documented behaviour, not guesses.

| # | Area | Assumption / expected | Observed (date) | Action |
|---|---|---|---|---|
| 1 | API | HTTP status always 200; business status in `responseCode`; JSON body with text/html content-type | | |
| 2 | API form encoding | Endpoints accept `application/x-www-form-urlencoded` (Playwright `form:`) | | If not, switch client to `multipart:` |
| 3 | Search | Results for "jeans" all contain "jeans" in the name | | |
| 4 | Zero-result search (API 5) | 200 with empty `products` list | | |
| 5 | Cart quantity | No documented maximum; qty 25 accepted | | |
| 6 | Invoice | Text file containing customer name and amount | | |
| 7 | Ads | Google ad/vignette hosts blocked to remove noise | | |
| 8 | Consent banner | May appear by region; auto-dismissed by locator handler | | |
| 9 | Brand sidebar | Brand names rendered uppercase via CSS; tests read textContent | | |
| 10 | Category ids | Sidebar panels have ids `Women`, `Men`, `Kids` | | |
