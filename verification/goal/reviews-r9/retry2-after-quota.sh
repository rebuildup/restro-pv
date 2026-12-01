#!/usr/bin/env bash
# Second r9 retry: codex quota resets ~20:51 JST.
# - If the index still names pv-r30, rerun only the sheets that hold
#   quota-error output (run-rest.sh, sheets 02-07; sheet01 is already real).
# - If a newer candidate landed meanwhile, run the full r9 set on its sheets
#   via run.sh so all seven reviews cover the same candidate.
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"
target=$(date -d "20:55" +%s 2>/dev/null || date -d "today 20:55" +%s)
now=$(date +%s)
if [ "$target" -le "$now" ]; then target=$((now + 60)); fi
sleep $((target - now))

cand=$(grep -o 'pv-r[0-9]*\.mp4' README.md | head -1)
tag=${cand%.mp4}; tag=${tag#pv-}
sheets="sheets-${tag}"
echo "$(date '+%F %T') candidate=$cand sheets=$sheets"
if [ "$cand" = "pv-r30.mp4" ]; then
  bash reviews-r9/run-rest.sh "$sheets" > reviews-r9/run4.log 2>&1
else
  bash reviews-r9/run.sh "$sheets" > reviews-r9/run4.log 2>&1
fi
echo "$(date '+%F %T') done"
