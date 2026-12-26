# R16 品質ゲート

[候補と検証索引](README.md) の制作 SHA は f5d991c4eac7fcaea957a4441ca98d89b53e9d68。対象 MP4 の SHA-256 は `7cf06366bf94a20360c1e22dff1d545b74ea386c771ef5256217469645b8474a`。

| 実行 | 結果 |
| --- | --- |
| bun run typecheck | exit 0 |
| bun run lint（biome check .） | 初回は package.json の改行差で失敗。LFに戻して再実行し exit 0、55ファイル、警告28件。Git上の内容変更なし |
| oxlint | exit 0、出力なし |
| bun run test（bun test tests） | 11ファイル、62 pass、0 fail |
| bun run build:jsx | exit 0 |
| bun run jsx:check | 0 error、0 warning |
| bun run test:ae | fake AE 2 pass、0 fail、0 skip |
| bun tools/verify/layout.ts（新規出力先） | x < 460、9/9 PASS |
| bun tools/verify/master.ts --fresh | ループ・左欄・6境界 PASS。詳細は [測定値](master-proof.txt) |
| guard check --base cde5b35 | exit 0。0 violation、1 diagnostic、1 warning。診断ゼロの条件は未達 |

Guard 0.2.0 の差分検査で AG-CI-002 が残った。基点に quality-profile.yaml がなく、検査レーン宣言の確認が NOT_RUN となる。追加を試したところ AG-GATE-002 が保護対象の変更と判定したため、追加と関連する package.json 変更を取り消した。免除設定とフック回避は使用していない。旧来の動的評価3件はAEの列挙値への直接参照に置換した。

[レビュー用全編ストリップ](view-01.webp) はMP4から4fごとに360角へ縮小し、4列3行で10枚に分割した。退場は f358 起点2f刻み。strip-*.webp は tools/verify/strips.ts のフレーム指定に従い、同じMP4をFFmpegでデコードして生成した。中間版での同ツールによる書き込み失敗後、提出分は全ファイルを再生成した。最大サイズは一覧を含め512 KiB未満。

## 初回登録の検査

[専用Issue #46](https://github.com/rebuildup/restro-pv/issues/46) の承認範囲で [Draft PR #47](https://github.com/rebuildup/restro-pv/pull/47) に quality-profile.yaml だけを追加した。4261f1f で同じ guard check --base cde5b35 を実行すると、診断0件、AG-GATE-002 違反1件で exit 1。[Guard 0.2.0 の判定](https://github.com/rebuildup/guard/blob/v0.2.0/src/checks/ag/repo/gate_surface.rs) は比較元のプロファイルに対象パス、変更ハッシュ、Issue、期限の事前登録を要求する。比較元にはファイル自体が存在せず、Issue 上の承認をこの判定に利用できない。候補側に免除を追加していない。PR #47 は未統合で、23 にはこの変更を含めていない。初回登録を扱える Guard の導入または管理者による比較元の初期設定が必要。
