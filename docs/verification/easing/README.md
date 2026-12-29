# AE 連続再現の検証索引（R20）

[設計契約](../../design/01-theme-tokens.md) §3.1–3.2 に基づく、master comp の runs4–6 ヒーロー（「解」）と Baseline comp の FUDE 13 層の解放について、実機 After Effects を参照正解とした連続比較の記録。フレーム値・区間境界・連番レンダーの3系統を分けて示す。

## ファイル

| ファイル | 内容 |
| --- | --- |
| [ae-reference.json](ae-reference.json) | 実機 AE の `valueAtTime` 評価ダンプ。24fps 全フレームと、区間境界の左右サンプルを収録。ExtendScript ダンプ側で発生したカンマ脱落 3,432 箇所は JSON 修復済み（値の変更なし） |
| [parity.json](parity.json) | フレーム評価値の比較。144 値・0 超過・最大差 0 |
| [boundaries.json](boundaries.json) | 区間境界の左右極限と傾きの比較。740 点・0 超過・最大差 4.0×10⁻⁷ |
| [pixel-parity-hero.json](pixel-parity-hero.json) | master f000–035（36 枚）の連番画像比較。輪郭は描画ピクセル 0.5 px 許容 |
| [pixel-parity-position.json](pixel-parity-position.json) | Baseline f160–191（32 枚、24fps）の連番画像比較。マスク・不透明度を除いた位置再現 isolate 同士の比較 |
| [pixel-parity-window.json](pixel-parity-window.json) | Baseline f166–189（24 枚）の静止区間補足。マスク込み比較（AE 側は ink 系列の同フレームを使用） |
| [pixel-parity-dense.json](pixel-parity-dense.json) | Baseline f343–366（24 枚、48fps）の動作中補足 |
| [pixel-parity-ink.json](pixel-parity-ink.json) | Baseline f160–191 のマスク込み比較。Q10 マスクは AE 実測ベイクで再現 |
| [pixel-parity-position-2x.json](pixel-parity-position-2x.json) | position 系統の scale=2 補助計測。ラスタライズ AA を除いた幾何一致の確認用 |

## 結果

評価値と区間境界は AE の実測と一致した。フレーム時刻は AE 2027 の評価量子化（24fps×1024 ティック）に合わせ、`video/src/ae/eval.ts` の `aeEvalTime` で丸める。回帰は `tests/ae/motion.test.ts`（18,792 値 + オフグリッド 4 点）で毎回照合する。

R20 で式評価系を更新した。

- **easeOut 進行曲線の実測照合**: FUDE scatter の `easeOut(time,7.142,7.611,0,1)` を AE の `valueAtTime` で 7.1–7.65 s 走査し、既存近似 `u + u²(1-u)` が AE 実測と全域で差 0.001 未満（進行率）であることを確認した。cubic-bezier 近似（rmse 0.0025）も試したが立ち上がり部で最大 0.005 乖離し単調性を欠いたため不採用とし、現行式を維持した。
- **マスクの実測ベイク**: FUDE 各層の Q10 マスクは `comp("master")` の Linked Quad レイヤーコントロールを参照する式で、ポート側の式評価では解けない。AE JSX で 120fps・t≤10 s の `valueAtTime` を採取し `video/src/ae/baked/baselineMaskBake.ts` に固定、`video/src/ae/baked/maskBake.ts` がコンプ時刻で線形補間する。`layer.tsx` はスペック上マスクを持つのに評価結果が空の層にだけベイクを適用し、マスクを持たない isolate レンダー（position 系）には適用しない。

連番画像の輪郭位置は 0.5 px を全フレームで満たさない。集計値とフレーム別の最大誤差・発生位置は各 JSON の `rows` に残し、§3.2 の「超過時の扱い」に従い再現とは称さない。

#### position 系統の対象と時刻の対応

- 対象は Baseline comp の FUDE S01–S13（`ae-reference.json` の `fudeLayers`・`baselineFrames`）。比較レンダーは Baseline f160–191、24fps、t = 6.67–7.96 s。
- 解放キーフレームは boundaries.json のとおり 7.142 s と 7.611 s にあり、24fps 換算で f171–183。AE 側レンダーのインク差分・重心移動も f172–183 に集中し、静止区間（f160–171）を含むが運動捕捉区間を内包する。frame 範囲の選定は妥当。
- 運動検出は mask IoU 差分と重心移動量（≥0.5 px/フレーム）の併用（`hasMotion`）。小さな平行移動ではマスク IoU がほぼ不変になるため、旧来の IoU のみの判定では微小運動を取りこぼしていた。`minCentroidStepPx` で閾値を制御する。
- position / dense 系統は AE 側 isolate（`position.jsx` 系）と同じくマスク・不透明度を除いた位置再現比較。ink / window 系統はマスク込み比較で、AE 側は ink-f\* フレームを共用する（window は f166–189 に限定）。

| 比較 | 判定 | 輪郭 max / p95 (draw px) | 備考 |
| --- | --- | --- | --- |
| hero | FAIL | 29.26 / 0.35 | f018・f020 に実ベクター間の残存隙間（下記）。その他は port 側へ約 1–2 px の縁差 |
| position | FAIL | 1.52 / 0.25 | 運動区間 f172–182 に局所残存（最大 f181 の 1.52 px）。静止区間は 0.559 px |
| position (scale=2) | FAIL | 1.35 / 0.25 | 静止区間は全て ≤0.5 px。運動区間の局所残存は 6/32 枚（f173–182、最大 f180 の 1.35 px、全て port 側の縁張り出し） |
| window | FAIL | 1.28 / 0.25 | マスク込み比較へ組み替え後、構造指標は ink と同等（重心中央 0.095 px・IoU 中央 0.9991） |
| dense | FAIL | 1.52 / 0.25 | 48fps。position と同一の物理特徴を検出 |
| ink | FAIL | 1.28 / 0.25 | マスクベイク適用後、構造差は解消（旧: 重心中央 575 px・IoU 0.11 → 新: 0.095 px・0.9991）。残るは輪郭の AA 差のみ |

## ラスタライズ継ぎ目の扱い

AE は同一レイヤー群の塗りを重ねて評価するため、共有辺を持つ隣接フィルが一体の被覆になる。Chrome は各レイヤーの SVG フィルを独立にラスタライズするため、共有辺に約 1 px の白い継ぎ目が残り、輪郭計測で AE 側だけのインクとして検出されていた。`video/src/ae/layer.tsx` は、マスク・有効エフェクト・既定以外のトラックマットを持たない連続するシェイプレイヤーを `shapeRun` にまとめ、`collectUnionFills`（`video/src/ae/shapes.tsx`）が集めた同一 (fill, fillRule) のパスを 1 つの `<path>` に併合して下層に描く。これで一致辺は内部として扱われ、実際の隙間は開いたまま残る。残る輪郭誤差の主因は、ベクター上で実際に分離しているサブピクセルの隙間と、ラスタライザ固有のアンチエイリアス差である。

scale=2 補助計測（`pixel-parity-position-2x.json`）では、ポート側を 2160px で描画して 2×2 box で 1080px へ落とすことで Chrome の 1× AA 誤差を除けることを確認した。静止区間の輪郭は全フレーム ≤0.5 px となり、残差は運動区間 f173–182 の局所的な形状差（最大 1.35 px、scatter で stroke 同士が交差する部位の被覆差が主因と見られる）に限定される。

## 再生成

AE 側の採取は実機 After Effects が必要（`tools/ae/eval-reference.ts` 系）。ポート側の連番は `.tmp` のレンダースクリプトで再現できる。Windows ホストでは `video/remotion.config.ts` の `Config.setIPv4(true)` が必須（Bun の bundle サーバが ::1 で accept するが応答しないため、IPv6 優先の localhost 解決で `selectComposition` がタイムアウトする）。

```sh
bun tools/verify/easing/parity.ts --reference <ae-reference.json> --out parity.json
bun tools/verify/easing/boundaries.ts --ae <ae-boundaries.json> --out boundaries.json
bun tools/verify/easing/pixels.ts --ae-dir <ae-frames> --ae-glob "<pattern>" \
  --port-dir <port-frames> --port-glob "element-*.png" --out pixel-parity-<set>.json
```
