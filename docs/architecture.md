# Architecture

```mermaid
flowchart LR
  subgraph Triggers
    S[Schedule 00:00 UTC = 05:00 PKT]
    PR[Pull request]
    M[workflow_dispatch]
  end

  subgraph Framework["Playwright framework (TypeScript)"]
    F[Fixtures<br/>unique users, API setup,<br/>cleanup, evidence capture]
    PO[Page objects<br/>src/pages]
    API[Typed API client<br/>src/api + zod]
    T[Tests<br/>ui / api / integration / fault-injection]
  end

  subgraph Evidence
    R[JSON + JUnit + HTML reports]
    TR[Trace / screenshot / video]
    EV[rca-evidence + cleanup-log attachments]
  end

  subgraph RCA["RCA agent (tools/rca)"]
    C[collect.ts<br/>deterministic bundle]
    CL[classify.ts<br/>rules + hypotheses]
    AI[ai.ts<br/>optional model,<br/>sanitised, schema-checked]
    A[analyze.ts<br/>merge + publish]
  end

  subgraph Human["Human approval gate"]
    REV[Reviewer verifies<br/>evidence + class]
    FIX[Repair branch / PR]
    REL[Release go/no-go]
  end

  S & PR & M --> T
  F --> T
  PO --> T
  API --> T
  T --> R & TR & EV
  R & EV --> C --> CL --> A
  CL --> AI --> A
  A -->|rca-report.json, rca-summary.md, audit.jsonl| REV
  REV --> FIX -->|CI gate| T
  REV --> REL
```

## Data flow
1. CI (or local) runs Playwright → `reports/playwright-results.json`, JUnit, HTML, traces.
2. `rca:collect` builds `reports/rca/bundle.json` (works with no report).
3. `rca:analyze` classifies each failure deterministically; if a key is configured and the event is not a PR, it asks the model for a second opinion with sanitised evidence and merges under strict rules.
4. Artifacts are uploaded; the job status mirrors the **test** step.
5. A human reviews the RCA, approves or rejects, and any repair goes through a branch + PR + CI.

## Key design decisions
| Decision | Reason |
|---|---|
| Accounts created via API, UI only where the scenario is about the UI | Faster, less site traffic, reliable cleanup |
| `data-qa` via `getByTestId` | The site's forms have no labels; these are dedicated test attributes |
| Ad/analytics hosts blocked | Removes non-product noise (vignettes, slow ads); documented, not an anti-bot bypass |
| Deterministic rules first, AI second | RCA still works with AI disabled; AI can't override evidence |
| PRODUCT_DEFECT capped at 0.45 automatically | A product claim needs human validation |
