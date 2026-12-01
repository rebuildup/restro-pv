#!/usr/bin/env bash
# Guarded r9 review retry: fires after the codex quota reset (~15:48 JST).
# - Derives the sheet dir from the candidate named in verification/goal/README.md
#   so it always reviews whatever candidate is current at fire time.
# - Skips if reviews-r9 sheet outputs were already regenerated today after 15:00
#   (i.e. the parallel worker already ran the review).
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"

# sleep until 15:52 JST (quota error said retry at 3:48 PM; small margin)
target=$(date -d "15:52" +%s 2>/dev/null || date -d "today 15:52" +%s)
now=$(date +%s)
if [ "$target" -le "$now" ]; then target=$((now + 60)); fi
sleep $((target - now))

# already-reviewed guard: any sheet output newer than 15:00 today means done
fresh=$(find reviews-r9 -name 'sheet*.txt' -newermt 'today 15:00' | head -1)
if [ -n "$fresh" ]; then
  echo "$(date '+%F %T') sheet outputs already fresh ($fresh) — skipping"
  exit 0
fi

# candidate -> sheets dir
cand=$(grep -o 'pv-r[0-9]*\.mp4' README.md | head -1)
tag=${cand%.mp4}; tag=${tag#pv-}
sheets="sheets-${tag}"
echo "$(date '+%F %T') candidate=$cand sheets=$sheets — running r9 review"
bash reviews-r9/run.sh "$sheets" > reviews-r9/run3.log 2>&1
echo "$(date '+%F %T') done"
