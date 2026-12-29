# AE 連続再現の検証索引（R18）

[設計契約](../../design/01-theme-tokens.md) §3.1–3.2 に基づく、master comp の runs4–6 ヒーロー（「解」）と Baseline comp の FUDE 13 層の解放について、実機 After Effects を参照正解とした連続比較の記録。フレーム値・区間境界・連番レンダーの3系統を分けて示す。

## ファイル

| ファイル | 内容 |
| --- | --- |
| [ae-reference.json](ae-reference.json) | 実機 AE の `valueAtTime` 評価ダンプ。24fps 全フレームと、区間境界の左右サンプルを収録。ExtendScript ダンプ側で発生したカンマ脱落 3,432 箇所は JSON 修復済み（値の変更なし） |
| [parity.json](parity.json) | フレーム評価値の比較。144 値・0 超過・最大差 0 |
| [boundaries.json](boundaries.json) | 区間境界の左右極限と傾きの比較。740 点・0 超過・最大差 4.0×10⁻⁷ |
| [pixel-parity-hero.json](pixel-parity-hero.json) | master f000–035（36 枚）の連番画像比較。輪郭は描画ピクセル 0.5 px 許容 |
| [pixel-parity-position.json](pixel-parity-position.json) | Baseline f160–191（32 枚、24fps）の連番画像比較 |
| [pixel-parity-window.json](pixel-parity-window.json) | Baseline f166–189（24 枚）の静止区間補足 |
| [pixel-parity-dense.json](pixel-parity-dense.json) | Baseline f343–366（24 枚、48fps）の動作中補足 |
| [pixel-parity-ink.json](pixel-parity-ink.json) | Baseline f160–191 のマスク込み比較。式の再現不可で既知の未達 |

## 結果

評価値と区間境界は AE の実測と一致した。フレーム時刻は AE 2027 の評価量子化（24fps×1024 ティック）に合わせ、`video/src/ae/eval.ts` の `aeEvalTime` で丸める。回帰は `tests/ae/motion.test.ts`（18,792 値 + オフグリッド 4 点）で毎回照合する。

連番画像の輪郭位置は 0.5 px を全フレームで満たさない。集計値とフレーム別の最大誤差・発生位置は各 JSON の `rows` に残し、§3.2 の「超過時の扱い」に従い再現とは称さない。

#### position 系統の対象と時刻の対応

- 対象は Baseline comp の FUDE S01–S13（`ae-reference.json` の `fudeLayers`・`baselineFrames`）。比較レンダーは Baseline f160–191、24fps、t = 6.67–7.96 s。
- 解放キーフレームは boundaries.json のとおり 7.142 s と 7.611 s にあり、24fps 換算で f171–183。AE 側レンダーのインク差分・重心移動も f172–183 に集中し、静止区間（f160–171）を含むが運動捕捉区間を内包する。frame 範囲の選定は妥当。
- 運動検出は mask IoU 差分と重心移動量（≥0.5 px/フレーム）の併用（`hasMotion`）。小さな平行移動ではマスク IoU がほぼ不変になるため、旧来の IoU のみの判定では微小運動を取りこぼしていた。`minCentroidStepPx` で閾値を制御する。
- ink 系統は FUDE 層のマスク式を移植側が評価できないため、位置再現の証拠としては使わずマスク込み比較の限界記録として分離する（集計の誤記は master README を訂正済み）。

| 比較 | 判定 | 輪郭 max / p95 (draw px) | 備考 |
| --- | --- | --- | --- |
| hero | FAIL | 7.25 / 0.25 | f020 に実ベクター間の残存隙間（下記） |
| position | FAIL | 1.52 / 0.25 | f181 付近のグレー細画。現行コードで全32枚を再測し hasMotion=true（重心移動 p90 0.96px）を確認したが輪郭は未達 |
| window | FAIL | 1.52 / 0.25 | 静止区間のため運動証拠としては不足（別要因） |
| dense | FAIL | 1.52 / 0.25 | 48fps。position と同一の物理特徴を検出 |
| ink | FAIL | 575.25 / 426.75 | マスク式を移植側が評価できない既知の限界。輪郭以前の構造差 |

## ラスタライズ継ぎ目の扱い

AE は同一レイヤー群の塗りを重ねて評価するため、共有辺を持つ隣接フィルが一体の被覆になる。Chrome は各レイヤーの SVG フィルを独立にラスタライズするため、共有辺に約 1 px の白い継ぎ目が残り、輪郭計測で AE 側だけのインクとして検出されていた。`video/src/ae/layer.tsx` は、マスク・有効エフェクト・既定以外のトラックマットを持たない連続するシェイプレイヤーを `shapeRun` にまとめ、`collectUnionFills`（`video/src/ae/shapes.tsx`）が集めた同一 (fill, fillRule) のパスを 1 つの `<path>` に併合して下層に描く。これで一致辺は内部として扱われ、実際の隙間は開いたまま残る。残る輪郭誤差の主因は、ベクター上で実際に分離しているサブピクセルの隙間と、ラスタライザ固有のアンチエイリアス差である。

## 再生成

AE 側の採取は実機 After Effects が必要（`tools/ae/eval-reference.ts` 系）。ポート側の連番は `.tmp` のレンダースクリプトで再現できる。

```sh
bun tools/verify/easing/parity.ts --reference <ae-reference.json> --out parity.json
bun tools/verify/easing/boundaries.ts --ae <ae-boundaries.json> --out boundaries.json
bun tools/verify/easing/pixels.ts --ae-dir <ae-frames> --ae-glob "<pattern>" \
  --port-dir <port-frames> --port-glob "element-*.png" --out pixel-parity-<set>.json
```
