#!/usr/bin/env bash
# Auto r10 review: watches verification/goal/README.md for a NEW candidate
# (tag > r32). Once sheets-rNN/ has all 7 contact sheets, runs the codex
# independent review into reviews-r10/. Runs unattended; safe to leave armed.
set -u
cd "C:/Users/rebui/Desktop/restro-pv-23/verification/goal"
mkdir -p reviews-r10

while true; do
  cand=$(grep -o 'pv-r[0-9]*\.mp4' README.md | head -1)
  tag=${cand%.mp4}; tag=${tag#pv-}
  num=${tag#r}
  done_tag=$(cat reviews-r10/.done-tag 2>/dev/null || true)

  if [ -n "$cand" ] && [ "$num" -gt 32 ] && [ "$done_tag" != "$tag" ]; then
    sheets="sheets-${tag}"
    if [ -f "${sheets}/sheet07.png" ]; then
      echo "$(date '+%F %T') new candidate $cand — running r10 review on $sheets"
      ok=1
      for i in 01 02 03 04 05 06 07; do
        img="C:/Users/rebui/Desktop/restro-pv-23/verification/goal/${sheets}/sheet${i}.png"
        [ -f "$img" ] || { ok=0; break; }
      done
      if [ "$ok" = 1 ]; then
        for i in 01 02 03 04 05 06 07; do
          img="C:/Users/rebui/Desktop/restro-pv-23/verification/goal/${sheets}/sheet${i}.png"
          echo "=== sheet${i} $(date '+%H:%M:%S') ==="
          cat "reviews-r9/prompt${i}.txt" | codex exec --sandbox read-only -m gpt-6.2-sol -i "$img" > "reviews-r10/sheet${i}.txt" 2>&1
          tail -2 "reviews-r10/sheet${i}.txt"
        done
        echo "$tag" > reviews-r10/.done-tag
        echo "$(date '+%F %T') r10 review of $tag complete"
      fi
    fi
  fi
  sleep 300
done
