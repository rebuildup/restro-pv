# R22 品質ゲート

[候補と再現条件](README.md) ・ [再生ログ](playback.json) ・ [画面の測定値](master-proof.txt)

- `bun run typecheck`、`bun test tests`（63件成功）、`bun run build:jsx`、`bun run jsx:check` は正常終了。`bun run lint` はエラー0・警告34、`bunx oxlint` はエラー0・警告3。
- `node tools/verify/master.ts` は冒頭と末尾の差分0画素、左列8点と6境界が基準内。`node tools/verify/strips.ts` は本編から復号した480枚を入力に12枚を生成。`PV_PROOF_DIR` に新規の作業先を指定し、復号画像を `frames/f000.png` から順に置いた。
- `mise x ffmpeg@9.0.2 -- bun tools/verify/playback.ts` でWASAPIへ出力。ドロップ1、音声時計19.96秒。再生ログは主観的な聴取の証拠にはならない。
- 本編出力後にPNGを8枚ずつのディレクトリへ移した。100枚とも生成元・同期先とバイト一致し、型検査は通過。空き容量が8.3 GiBで運用下限20 GiBを下回り、移動後の全編再レンダーは未実施。

## 旧候補 R18 品質ゲート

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

# R20 品質ゲート

R19 候補（`198edbb`）に FUDE マスクベイク・easeOut 実測照合・IPv4 レンダー修正を重ねた候補。対象 MP4 の SHA-256 は `5b8ba7e93612ded546529a9071716c4e81a3ca80d0e6777a5ec67ebbf7f23923`（3,780,185 B）。

| 実行 | 結果 |
| --- | --- |
| bun run typecheck | exit 0 |
| bun run lint（biome check .） | exit 0、56ファイル、警告32件（いずれも既存の診断レベル）。`tools/verify/easing/pixels.ts` の format エラー1件を修正済み |
| bunx oxlint | exit 0、警告なし（maskBake.ts の `new Array(n)` を `Array.from` へ修正済み） |
| bun test | 11ファイル、63 pass、0 fail（motion.test.ts・easing.test.ts を含む） |
| bun run build:jsx / bun run jsx:check | exit 0 / 0 error・0 warning（dist/pv.jsx 再生成） |
| bun tools/verify/master.ts | ループ diffPixels=0、左列ガード 8/8、6境界 PASS（[測定値](master-proof.txt)） |
| bun tools/verify/strips.ts | 12ストリップ再生成。view-01〜10・exit は最終 MP4 のデコード画素から再生成し libwebp で符号化（全て 512 KiB 未満） |
| bun run render:remotion | exit 0。H.264 1080×1080 24fps 480f + AAC 48kHz（[MP4](preview.mp4)）。`Config.setIPv4(true)` で bundle サーバの ::1 無応答を回避 |
| 音声検証 | ffprobe: AAC 48kHz stereo。astats: peak -1.86/-1.82 dB・RMS -17.4/-17.1 dB。silencedetect(-40dB,0.5s): 無音区間なし |

## R20 での検証上の出来事

- FUDE Q10 マスクは `comp("master")` の Linked Quad レイヤーコントロールを参照する式でポート側評価不能と判明し、AE JSX の `valueAtTime` 採取（120fps・t≤10s）を `video/src/ae/baked/baselineMaskBake.ts` へ固定、`maskBake.ts` で線形補間する方式へ変更。`layer.tsx` はマスク仕様があるのに評価結果が空の層にのみ適用し、isolate レンダーへは波及しない。ink 系統の構造差（重心中央 575px→0.095px・IoU 0.11→0.9991）を解消したが、輪郭 ≤0.5px は引き続き FAIL（[判定表](../easing/README.md)）。
- easeOut 進行曲線は AE 実測との照合で現行近似 `u+u²(1-u)` が全域 0.001 未満と確認。cubic-bezier 近似 `[0.20396,0.15851,0.6723,1.02242]` は立ち上がり部で最大 0.005 乖離・非単調（`easing.test.ts` が検出）のため棄却し、`expr.ts` は無変更。
- Windows ホストで Bun bundle サーバが ::1 を accept するが応答せず `selectComposition` が 600s タイムアウトした問題を `Config.setIPv4(true)` で解消。

## 残る未実施項目

- 独立初見レビュー（G1〜G5 の視覚判定）: 本環境のモデルは画像を解釈できず未実施。ストリップ・view シート・MP4 は提出物として揃っている。
- guard check --base cde5b35: R16 時点の AG-CI-002 / AG-GATE-002 の状態は変わらず（quality-profile.yaml は PR #47 で別途審査中、本ブランチには含めない）。
