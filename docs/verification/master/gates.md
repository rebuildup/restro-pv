# R15 品質ゲート

[候補と検証索引](README.md) の制作 SHA は 31ee4ce4bb227a18e8021e7c36a4ca628b76afa1。対象 MP4 の SHA-256 は `ec9463766d57f7d5a9b39af3b1371c8b23abbdc6f0539482844c1aa93dbd5e57`。

| 実行 | 結果 |
| --- | --- |
| bun run typecheck | exit 0 |
| bun run lint（biome check .） | exit 0、54ファイル、警告28件 |
| oxlint | exit 0、出力なし |
| bun run test（bun test tests） | 10ファイル、61 pass、0 fail |
| bun run build:jsx | exit 0 |
| bun run jsx:check | 0 error、0 warning |
| bun run test:ae | fake AE 2 pass、0 fail、0 skip |
| bun tools/verify/layout.ts（新規出力先） | x < 460、9/9 PASS |
| bun tools/verify/master.ts --fresh | ループ・左欄・6境界 PASS。詳細は [測定値](master-proof.txt) |
| guard check --base cde5b35 | exit 0。0 violation、1 diagnostic、1 warning。診断ゼロの条件は未達 |

Guard 0.2.0 の差分検査で AG-CI-002 が残った。基点に quality-profile.yaml がなく、検査レーン宣言の確認が NOT_RUN となる。追加を試したところ AG-GATE-002 が保護対象の変更と判定したため、追加と関連する package.json 変更を取り消した。免除設定とフック回避は使用していない。旧来の動的評価3件はAEの列挙値への直接参照に置換した。

[レビュー用全編ストリップ](view-01.webp) はMP4から4fごとに360角へ縮小し、4列3行で10枚に分割した。退場は f358 起点2f刻み。strip-*.webp は tools/verify/strips.ts のフレーム指定に従い、同じMP4をFFmpegでデコードして生成した。中間版での同ツールによる書き込み失敗後、提出分は全ファイルを再生成した。最大サイズは一覧を含め512 KiB未満。
