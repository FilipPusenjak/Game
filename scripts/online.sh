#!/bin/sh
# After a push: waits until the website is built, and compares its three pages with the ones in dist (so run "npm run build" before).
cd "$(dirname "$0")/.."; sha=$(git rev-parse HEAD); repo=$(git remote get-url origin | sed -E 's#\.git$##; s#.*[/:]([^/]+/[^/]+)$#\1#')
for i in 1 2 3 4 5 6 7 8 9 10 11; do s=$(gh api "repos/$repo/commits/$sha/status" --jq .state); [ "$s" = success ] && break; [ "$s" = failure ] && break; sleep 9; done
echo "$sha $s"; f=$(mktemp); bad=0
for p in "" 3d epic; do curl -sL "https://missed-window.vercel.app/$p?v=$sha" -o "$f"; if cmp -s "$f" "dist/${p:+$p/}index.html"; then echo "/$p same"; else echo "/$p DIFFERENT"; bad=1; fi; done
rm -f "$f"; exit $bad
