#!/usr/bin/env bash
# r9 remainder: rerun sheets whose review output is missing, quota-blocked,
# or OLDER than the contact sheet it should have reviewed (the r30 mp4 was
# re-rendered at 18:26, so the 16:03 sheet01 review is of a superseded render).
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"
SHEETS="${1:-sheets-r30}"
for i in 01 02 03 04 05 06 07; do
  img="C:/Users/rebui/Desktop/restro-pv-23/verification/goal/${SHEETS}/sheet${i}.png"
  out="reviews-r9/sheet${i}.txt"
  # skip only if the review is real AND newer than the sheet image it covers
  if [ -f "$out" ] && [ -f "$img" ] && [ $(stat -c %s "$out") -gt 3000 ] \
     && ! grep -q "usage limit" "$out" \
     && [ "$out" -nt "$img" ]; then
    echo "=== sheet${i} already reviewed post-sheet — skip ==="
    continue
  fi
  echo "=== sheet${i} $(date '+%H:%M:%S') ==="
  cat "reviews-r9/prompt${i}.txt" | codex exec --sandbox read-only -m gpt-6.2-sol -i "$img" > "$out" 2>&1
  tail -3 "$out"
done
echo "REST DONE $(date '+%H:%M:%S')"
