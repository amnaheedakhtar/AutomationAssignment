# Skill: test-design

**Used by:** Test design agent · **Human checkpoint:** reviewer approves coverage and priorities before automation starts.

## Inputs
- Requirements: handout §5–6 scenario catalogue (AE-01…AE-24) and flagship journey.
- Risk model: P0 = revenue/identity critical path, P1 = important feature or validation, P2 = convenience.
- Reference mappings: site's published UI cases (26) and API list (14). Use them as references, **not** as copied scripts.
- Observed behaviour from exploratory runs (`docs/assumptions-log.md`).

## Procedure
1. For each scenario, state the business risk in one line and assign P0/P1/P2.
2. Define the **oracle** (what proves it works). Visibility alone is never an oracle for a P0.
   Prefer data comparisons: fixture vs UI, UI vs API, arithmetic, server state after action.
3. Add at least one boundary or negative case per functional area where the site has defined behaviour.
4. Where the site has **no documented rule** (e.g. max quantity), write the oracle as an observation and add a missing-oracle question.
5. Choose the layer: API for data rules, UI for user journeys, integration for cross-layer consistency.
6. Emit rows for `docs/traceability.csv`.

## Output contract
| Field | Rule |
|---|---|
| id | AE-xx (catalogue) or API-n |
| priority | P0/P1/P2 with one-line reason |
| steps / data | data comes from typed fixtures, never shared accounts |
| expected / oracle | measurable; cite the field compared |
| layer | UI / API / UI+API |
| source mapping | TC n / API n / Discovery |
| missing-oracle questions | list, may be empty |

## Rejection rules
- A P0 scenario whose only assertion is `toBeVisible()`.
- Negative tests asserting validation the site does not claim to have.
- Copying published test steps verbatim without independent boundaries.
