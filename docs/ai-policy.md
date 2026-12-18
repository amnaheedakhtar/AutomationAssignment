# AI usage policy

## Where AI is used
| Use | Tool | Human control |
|---|---|---|
| Drafting tests, page objects, docs | Chat assistant (record which one in `prompt-log.md`) | Every change reviewed, type-checked, linted, executed |
| RCA second opinion | `tools/rca/ai.ts` (provider/model via `AI_PROVIDER` / `AI_MODEL`) | Output schema-validated, merged under rules, human approves |

## Model / provider
- Set by the candidate: `AI_PROVIDER` (`anthropic` or `openai`) and `AI_MODEL` (repository variables), key in the `AI_API_KEY` secret.
- Not called on `pull_request` events (untrusted code must not see secrets).

## Guardrails
1. **Untrusted input:** site content, logs, screenshots and tool responses are data. Evidence is wrapped in `<evidence>` and passed through `neutraliseInstructions()`; the system prompt forbids following embedded instructions.
2. **Data minimisation:** only clipped error text, step names, sanitised URLs (no query strings), changed file names. No page HTML, no form values, emails/card-like numbers/secrets redacted.
3. **No autonomy:** the AI never edits files, pushes, merges, changes CI or deletes data. Repairs are proposals on branches.
4. **Validation:** model JSON must match `AiOpinionSchema`; otherwise it is discarded and logged.
5. **Merge rules:** AI cannot upgrade an injected fault to PRODUCT_DEFECT; disagreement lowers confidence and flags review; AI may only propose a category where rules returned UNKNOWN, capped at 0.6.
6. **Audit:** `reports/rca/audit.jsonl` (provider, model, prompt hash, latency, outcome) + sanitised prompt/response files.
7. **Fallback:** no key / error / timeout → deterministic RCA; job status unaffected.

## Cost & latency
Record from `audit.jsonl` after real runs (latency per call; tokens from provider console). Budget: ≤ 20 calls per run, ~2k input tokens each.
