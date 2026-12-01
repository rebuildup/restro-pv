#!/usr/bin/env bash
# r9 remainder: rerun only the sheets that still hold quota-error output.
# sheet01 already has a real review; sheets 02-07 were blocked until ~20:51 JST.
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"
SHEETS="${1:-sheets-r30}"
for i in 02 03 04 05 06 07; do
  img="C:/Users/rebui/Desktop/restro-pv-23/verification/goal/${SHEETS}/sheet${i}.png"
  # skip if a real review already landed (heuristic: file >3KB and no usage-limit error)
  if [ -f "reviews-r9/sheet${i}.txt" ] && [ $(stat -c %s "reviews-r9/sheet${i}.txt") -gt 3000 ] && ! grep -q "usage limit" "reviews-r9/sheet${i}.txt"; then
    echo "=== sheet${i} already reviewed — skip ==="
    continue
  fi
  echo "=== sheet${i} $(date '+%H:%M:%S') ==="
  cat "reviews-r9/prompt${i}.txt" | codex exec --sandbox read-only -m gpt-6.2-sol -i "$img" > "reviews-r9/sheet${i}.txt" 2>&1
  tail -3 "reviews-r9/sheet${i}.txt"
done
echo "REST DONE $(date '+%H:%M:%S')"
