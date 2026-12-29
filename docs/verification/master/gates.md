# R18 品質ゲート

[候補と検証索引](README.md) の制作コミットは a92db85434d66ea871364750d03b98039ed52970。対象 MP4 の SHA-256 は `ec15355dfee07973a4a3bfcf3ca4734e5ee9cf802bfe97d600698be840e60e77`（3,930,441 B）。

| 実行 | 結果 |
| --- | --- |
| bun run typecheck | exit 0 |
| bun run lint（biome check .） | exit 0、56ファイル、警告32件（いずれも既存の診断レベル） |
| bunx oxlint | exit 0、警告なし（R18 で検出された未使用2件を修正済み） |
| bun run test（bun test tests） | 11ファイル、63 pass、0 fail |
| bun run build:jsx | exit 0（dist/pv.jsx 再生成） |
| bun run jsx:check | 0 error、0 warning |
| bun run test:ae | fake AE 2 pass、0 fail、0 skip |
| bun tools/verify/layout.ts | 9/9 PASS（左列 x < 460、SSIM ≥ 0.999） |
| bun tools/verify/master.ts | ループ diffPixels=0、左列ガード 8/8、6境界 PASS（[測定値](master-proof.txt)） |
| bun tools/verify/strips.ts | 12ストリップ再生成。E 区間の f446/452/463/479 は SceneE 修正後に再描画 |
| bun run render:remotion | exit 0。H.264 1080×1080 24fps 480f + AAC 48kHz（[MP4](preview.mp4)） |

## R18 での検証上の出来事

- union fill 導入後の初回 `master.ts` でループ検査が diffPixels=3823 で FAIL。切り分けの結果、AE 評価時刻の量子化（`aeEvalTime`）は無関係と判明（量子化を外した f479 がバイト一致）。原因は union fill のグルーピングが `layerFilter` 後の可視レイヤー集合に依存し、E2 の HERO_GROUP 限定描画と f000 の chromeBaseCtx 全レイヤー描画で継ぎ目処理が変わること。SceneE の E2 を `chromeBaseCtx` の t=0 再描画へ変更して解消し、diffPixels=0 を回復した。この過程で union fill を一時無効化した中間測定（diffPixels=165）も記録として残す。
- 上記修正は MP4・ストリップ・一覧シート・コンタクトシートの全証跡を再生成した（MP4 SHA-256 は P0 参照）。
- `docs/verification/easing/` の AE 連続再現証拠（#45）は本コミットのコードで生成・再測したもの。輪郭 0.5px 未達は [easing/README.md](../easing/README.md) の判定表どおり FAIL のまま記録し、「再現」とは称していない。

## 残る未実施項目

- 独立初見レビュー（G1〜G5 の視覚判定）: 本環境のモデルは画像を解釈できず未実施。ストリップ・view シート・MP4 は提出物として揃っている。
- guard check --base cde5b35: R16 時点の AG-CI-002 / AG-GATE-002 の状態は変わらず（quality-profile.yaml は PR #47 で別途審査中、本ブランチには含めない）。
