#!/usr/bin/env bash
# Fires ~06:10 JST: after the scheduled 05:48 run.sh has finished.
# If any sheet output still shows quota errors, rerun every 20 min (max 6).
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"
for attempt in 1 2 3 4 5 6; do
  bad=0
  for i in 01 02 03 04 05 06 07; do
    if grep -qiE "usage limit|try again at" "reviews-r6/sheet${i}.txt" 2>/dev/null; then bad=1; fi
  done
  if [ "$bad" -eq 0 ]; then echo "watchdog: reviews look real at $(date '+%H:%M')"; exit 0; fi
  echo "watchdog: quota errors remain, rerun attempt $attempt at $(date '+%H:%M')"
  bash reviews-r6/run.sh >> reviews-r6/run2.log 2>&1
  sleep 1200
done
