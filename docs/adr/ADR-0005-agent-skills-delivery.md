# ADR-0005: Agent Skills の aude-skills v0.17.1 更新と agent link の生成物化

## 状態

Accepted

## 背景

aude-skills（旧称 project-init、repository ID 不変）が v0.15.0 から v0.17.1
へ進み、skill set が 12 個から 24 個へ拡張された。あわせて、`.claude/skills/`
への実コピー commit は `.agents/skills/` との二重管理になり、更新のたびに
同期漏れが起きていた。

## 決定

1. aude-skills 由来の skill は `rebuildup/aude-skills` の tag `v0.17.1`
   （commit `a62e7fe`）へ更新し、`skills` CLI の `--copy` で `.agents/skills/`
   へ導入する。`skills-lock.json` は CLI が生成する source / ref / commit /
   hash を正本とし、手で編集しない。
2. `.claude/skills/`・`.hermes/skills/`・`skills/` は commit しない。
   `bootstrap.sh` が `bunx skills experimental_install` で
   `skills-lock.json` から agent 向け link を再生成し、lock 対象外の
   project-local skill（`host-editing`）は script が補助 link を張る。
   ADR-0001 決定 2 の「`.claude/skills/` に同じ内容を維持する」は、この
   生成物方式で置き換える。
3. `linear-release-control`・`orca-frontend` は upstream で退役済み
   （aude-skills #266）のため導入しない。dotfiles 固有の practice であり、
   この repository の capability 判定にも該当しない。

## 結果

- fresh clone では `.agents/skills/` と `skills-lock.json` だけが commit
  され、`bash bootstrap.sh` で agent 向けの参照が揃う。
- skill の版・hash は lock が一意に記録し、`.claude/skills/` 以下の差分は
  git の管理外になるため二重管理が消える。
- 今後の skill 更新は `bunx skills update` で行い、diff を PR で確認する。
