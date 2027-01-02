#!/bin/sh
# All tests, in two halves at the same time. Prints only what fails, and the totals.
cd "$(dirname "$0")/.." && mkdir -p node_modules/.cache
npx vitest run --shard=1/2 > node_modules/.cache/t1.txt 2>&1 & a=$!
npx vitest run --shard=2/2 > node_modules/.cache/t2.txt 2>&1 & b=$!
bad=0; wait $a || bad=1; wait $b || bad=1
grep -hE "^ FAIL|^(Assertion|Type|Reference)?Error|^      Tests" node_modules/.cache/t1.txt node_modules/.cache/t2.txt | cut -c1-240
exit $bad
