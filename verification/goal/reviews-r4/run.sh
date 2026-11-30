#!/usr/bin/env bash
# Run the r4 independent review on pv-r20 contact sheets once codex quota resets.
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"

for i in 01 02 03 04 05 06 07; do
  img="C:/Users/rebui/Desktop/restro-pv-23/verification/goal/sheets-r20/sheet${i}.png"
  echo "=== sheet${i} $(date '+%H:%M:%S') ==="
  cat "reviews-r4/prompt${i}.txt" | codex exec --sandbox read-only -m gpt-6.2-sol -i "$img" > "reviews-r4/sheet${i}.txt" 2>&1
  tail -3 "reviews-r4/sheet${i}.txt"
done
echo "ALL DONE $(date '+%H:%M:%S')"
