#!/usr/bin/env bash
set -euo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
project_tools=$(awk '/^\[tools\]$/{f=1;next} /^\[/{f=0} f{print $1}' mise.toml | tr '\n' ' ')
if [ -n "${project_tools// /}" ] && command -v mise >/dev/null 2>&1; then
  if [ -f mise.lock ]; then mise install --locked $project_tools; else mise install $project_tools; fi
fi
if command -v bun >/dev/null 2>&1; then bun install --frozen-lockfile; else mise exec -- bun install --frozen-lockfile; fi

# Agent Skills: restore locked copies and agent-facing links from
# skills-lock.json, then link project-local skills the lock does not track.
bunx skills@1.9.1 experimental_install --frozen-lockfile -y
for agent_dir in .claude/skills .hermes/skills skills; do
  [ -d "$agent_dir" ] || continue
  components=$(awk -F/ '{print NF}' <<<"$agent_dir")
  prefix=""
  for ((i = 0; i < components; i++)); do prefix+="../"; done
  for skill_dir in .agents/skills/*/; do
    name=$(basename "$skill_dir")
    [ -e "$agent_dir/$name" ] || [ -L "$agent_dir/$name" ] && continue
    if [ -n "${MSYSTEM:-}" ]; then
      target_win=$(cygpath -w "$PWD/.agents/skills/$name")
      (cd "$agent_dir" && cmd //c "mklink /J $name $target_win" >/dev/null 2>&1) \
        || cp -R "$skill_dir" "$agent_dir/$name"
    else
      ln -s "${prefix}.agents/skills/$name" "$agent_dir/$name"
    fi
  done
done
