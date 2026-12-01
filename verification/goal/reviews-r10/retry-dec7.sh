#!/usr/bin/env bash
# r10 retry: codex quota resets Dec 7 ~09:57 JST. Sleep until 10:05, then
# re-derive the candidate from the index and re-run the review on its sheets.
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"

TARGET=$(date -d "2026-12-07 10:05:00" +%s 2>/dev/null || date -d "2026-12-07 10:05" +%s)
NOW=$(date +%s)
WAIT=$((TARGET - NOW))
if [ "$WAIT" -gt 0 ]; then sleep "$WAIT"; fi

# derive candidate tag from the index (first pv-rNN.mp4 mention)
cand=$(grep -o 'pv-r[0-9]*\.mp4' README.md | head -1)
tag=${cand%.mp4}; tag=${tag#pv-}
echo "$(date '+%F %T') retry firing — index names $cand"

rm -f reviews-r10/.done-tag
bash reviews-r10/run.sh "sheets-${tag}" >> reviews-r10/retry-dec7.log 2>&1
echo "$(date '+%F %T') retry complete for $tag"
