#!/usr/bin/env bash
# FI-01: script fault. Creates a dedicated branch with a deliberately wrong
# expected cart total in AE-12, commits it, and prints next steps.
# The RCA should classify the failure as TEST_SCRIPT_DEFECT because the
# failing spec changed in the commit diff.
set -euo pipefail

BRANCH="fault/fi-01-wrong-cart-total"
FILE="tests/ui/cart.spec.ts"

git diff --quiet || { echo "Commit or stash your changes first."; exit 1; }
git checkout -b "$BRANCH"

# Change: expected total uses quantity + 1 (wrong on purpose)
sed -i.bak "s|toBe(lineTotal(item.price, CART_QUANTITY));|toBe(lineTotal(item.price, CART_QUANTITY + 1)); // FI-01 injected script fault|" "$FILE"
rm -f "$FILE.bak"
grep -n "FI-01 injected" "$FILE" >/dev/null || { echo "Injection did not apply"; exit 1; }

git add "$FILE"
git commit -m "FI-01: inject wrong expected cart total into AE-12 (deliberate script fault)"

cat <<EOF

FI-01 branch ready: $BRANCH  (commit $(git rev-parse --short HEAD))
Next:
  npx playwright test tests/ui/cart.spec.ts -g "AE-12 quantity" --project=ui --retries=0
  npm run rca            # expect TEST_SCRIPT_DEFECT, failing spec in diff
  # Review reports/rca/rca-summary.md, record your human decision in docs/fault-injection.md
  git revert --no-edit HEAD   # minimal fix (or edit the line back)
  npx playwright test tests/ui/cart.spec.ts -g "AE-12 quantity" --project=ui   # prove pass after fix
  git push -u origin $BRANCH  # open a PR so CI shows the before/after runs
EOF
