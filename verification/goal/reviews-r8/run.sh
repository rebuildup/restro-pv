#!/usr/bin/env bash
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"
SHEETS="${1:-sheets-r26}"
for i in 01 02 03 04 05 06 07; do
  img="C:/Users/rebui/Desktop/restro-pv-23/verification/goal/${SHEETS}/sheet${i}.png"
  echo "=== sheet${i} $(date '+%H:%M:%S') ==="
  cat "reviews-r8/prompt${i}.txt" | codex exec --sandbox read-only -m gpt-6.2-sol -i "$img" > "reviews-r8/sheet${i}.txt" 2>&1
  tail -3 "reviews-r8/sheet${i}.txt"
done
echo "ALL DONE $(date '+%H:%M:%S')"
