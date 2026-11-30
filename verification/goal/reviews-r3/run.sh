#!/usr/bin/env bash
# Run the r3 independent review once the codex usage limit resets (~14:57 JST).
set -u
cd "$(dirname "$0")/../.."   # verification/goal -> repo root? keep simple: use absolute below
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"

target=$(date -d "14:58:00" +%s)
now=$(date +%s)
if [ "$now" -lt "$target" ]; then
  echo "sleeping $((target - now))s until codex quota reset"
  sleep $((target - now))
fi

for i in 01 02 03 04 05 06 07; do
  img="C:/Users/rebui/Desktop/restro-pv-23/verification/goal/sheets-r3/sheet${i}.png"
  echo "=== sheet${i} $(date '+%H:%M:%S') ==="
  cat "reviews-r3/prompt${i}.txt" | codex exec --sandbox read-only -m gpt-6.2-sol -i "$img" > "reviews-r3/sheet${i}.txt" 2>&1
  tail -3 "reviews-r3/sheet${i}.txt"
done
echo "ALL DONE $(date '+%H:%M:%S')"
