#!/usr/bin/env bash
# r38 blind review: an INDEPENDENT vision reviewer (GitHub Copilot CLI)
# reads the candidate's own contact sheets. Each sheet is 12 frames of
# the film, sampled 0.25s apart.
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"
for i in 01 02 03 04 05 06 07; do
  img="C:/Users/rebui/Desktop/restro-pv-23/verification/goal/sheets-r49/sheet${i}.png"
  echo "=== sheet${i} $(date '+%H:%M:%S') ==="
  cat "reviews-r49/prompt${i}.txt" | copilot -p "$(cat)" --attachment "$img" > "reviews-r49/sheet${i}.txt" 2> "reviews-r49/err${i}.txt"
  tail -2 "reviews-r49/sheet${i}.txt"
done
echo "ALL DONE $(date '+%H:%M:%S')"
