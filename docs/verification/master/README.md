# Restro PV R20 検証索引

[20秒の映像](preview.mp4) ・ [一覧](contact-sheet.webp) ・ [独立レビュー原文 R16〜R12](reviews.md) ・ [監督の再監査 R18](https://github.com/rebuildup/restro-pv/pull/27#issuecomment-8173940056) ・ [AE 連続再現の検証索引](../easing/README.md)

**IN_PROGRESS（READY 未達）**。R20 は R19 候補への追加対応。#43（D merge feed）は R19 で解消済み。#45 は FUDE Q10 マスクの AE 実測ベイク（`video/src/ae/baked/baselineMaskBake.ts` + `maskBake.ts`）を導入し、ink 系統の構造差（重心中央 575px→0.095px・IoU 0.11→0.9991）を解消した。easeOut 進行曲線は AE `valueAtTime` 実測で現行近似 `u+u²(1-u)` が全域 0.001 未満と確認し、cubic-bezier 近似は単調性を欠くため棄却した。輪郭 ≤0.5px は依然未達（§3.2 に記録）。本環境に画像を解釈できるモデルがなく独立初見レビューは未実施。PR #27 は Draft。オーナー受入前。

## P0　候補の識別

- 制作コミットは本索引と同一コミット（SceneD フィード再配列・pixels.ts 計測修正・FUDE マスクベイクを含む）。MP4 はその木から `bun run render:remotion` で再生成した。
- MP4 は 3,780,185 B、SHA-256 `5b8ba7e93612ded546529a9071716c4e81a3ca80d0e6777a5ec67ebbf7f23923`。H.264、1080×1080、24 fps、480f、映像20秒。AAC 48 kHz ステレオ（`ffprobe` 確認）。音声は `astats` で peak -1.86 dB・RMS -17.4 dB・無音区間なしを確認し、等速 24fps のデコードで実音声の存在を検証した。
- 再現コマンド: `bun install --frozen-lockfile` → `bun run render:remotion`（内部で `tools/sync-assets.ts` → `cd video && bunx remotion render src/index.ts PV-Master ../.tmp/pv-remotion.mp4 --codec=h264 --audio-codec=aac`）。同期済みの public/assets を使う場合は video で同じ render コマンドを直接実行する。[入力のサイズとハッシュ](../render-assets.json)。

## P1・P2　全編と構図（G1・G2・G3・G4）

各リンクは提出 MP4 のデコード画像。左上から右へ4列×3行、4f 間隔。退場は別途2f間隔。[一覧](contact-sheet.webp) は18代表フレームの6×3シート。

| 区間 | 証拠 |
| --- | --- |
| [000–044](view-01.webp)・[048–092](view-02.webp) | A1「解」→A2「角」の押し込みと一致カット |
| [096–140](view-03.webp)・[144–188](view-04.webp) | A2→B。「筆」の分解と B 前半 |
| [192–236](view-05.webp)・[240–284](view-06.webp) | B 後半→C 作品群の上送り |
| [288–332](view-07.webp)・[336–380](view-08.webp)・[358–380 退場](exit.webp) | C→D 実機2窓→E 退場 |
| [384–428](view-09.webp)・[432–476](view-10.webp) | E1 組上げ・保持・退場・冒頭構図への帰還 |

モーションストリップ: [A1→A2](strip-a.webp)・[A2→B](strip-ab.webp)・[B](strip-b.webp)・[B 隠れ先端の充填](strip-b2.webp)・[C1](strip-c1.webp)・[C2](strip-c2.webp)・[C3](strip-c3.webp)・[D 分解](strip-d1.webp)・[D 統合の選択→結果](strip-d0.webp)・[D 統合保持・退場](strip-d2.webp)・[D 退場](strip-d3.webp)・[E](strip-e.webp)。

### R20 の変更点（#45 追加対応）

- **FUDE マスクの実測ベイク**: FUDE 各層の Q10 マスクは `comp("master")` の Linked Quad レイヤーコントロールを参照する式で、ポート側の式評価では解けない。AE JSX で 120fps・t≤10 s の `valueAtTime` を採取して `video/src/ae/baked/baselineMaskBake.ts` に固定し、`video/src/ae/baked/maskBake.ts` がコンプ時刻で線形補間する。`layer.tsx` はスペック上マスクを持つのに評価結果が空の層にだけベイクを適用し、マスクを持たない isolate レンダー（position 系統）には適用しない。ink 系統の構造差はこれで解消した（重心中央 575px→0.095px・IoU 中央 0.11→0.9991）。詳細は [../easing/README.md](../easing/README.md)。
- **easeOut 進行曲線の実測照合**: FUDE scatter の `easeOut(time,7.142,7.611,0,1)` を AE `valueAtTime` で走査し、現行近似 `u+u²(1-u)` が AE 実測と全域で進行率差 0.001 未満と確認。cubic-bezier 近似は立ち上がり部で最大 0.005 乖離・非単調のため棄却し `expr.ts` は変更なし。
- **Windows レンダー修正**: Bun の bundle サーバが ::1 で accept するが応答しないため、`video/remotion.config.ts` に `Config.setIPv4(true)` を追加（`selectComposition` の 600s タイムアウトを解消）。
- **証跡の再生成**: view-01〜10・exit・全12ストリップは最終 MP4 のデコード画素から再生成。contact-sheet と master-proof は `tools/verify/master.ts` が PV-Master/PV-Chrome の renderStill で再測（ループ diffPixels=0・左列ガード 8/8・6境界 PASS）。

### R19 の変更点（監査 R18 #43・#45 対応）

- **D 下段（#43）**: `assets/rec/merge-ui.mp4`（2576×1456・319f）を全デコードして実機時間軸を確定した。選択状態は src f0–83 の間 13 本の赤い選択バー（層バー列）として保持され、src f84 で `Ae_Restro merged shape` + `[BG]` へ一段階で統合、以降結果を保持する。`MERGE_FEED` のキーを `[0,0][14,20][44,80][48,88][72,120][89,131]` へ再配列し、統合が出力 f46（master f336）に落ちるようにした。`LOWER_LIST` ROI を `{x:980,y:780,w:760,h:400}` へ変更し、名前列を外して層バーの赤ハイライトを読める範囲に絞った。最終 MP4 のデコード画素で、master f330/334 に赤画素 約6.8–7.0万・バンド行 142–147（13バー保持）、f336 以降 約1.0万・バンド行 20–23（統合結果保持）への遷移を計測確認した。[strip-d0.webp](strip-d0.webp)（f330–358・2f 刻み）と [view-07](view-07.webp)・[view-08](view-08.webp)・[exit](exit.webp)・[contact-sheet](contact-sheet.webp) は最終 MP4 から再生成した。
- **#45 計測法**: `tools/verify/easing/pixels.ts` の運動検出を mask IoU 差分と重心移動（`minCentroidStepPx`=0.5px）の併用へ修正し、position 系統が `hasMotion=true`（AE 側重心移動 p90 0.96px・最大 1.36px）となることを確認した。ink 系統の「全系統で良好」という集計誤りを訂正し、マスク込み比較と位置再現を分離した（[easing/README.md](../easing/README.md)・[master README](README.md)）。position は現行コードで全32枚を再測したが輪郭は依然 FAIL（静止部 0.559px・運動部最大 1.521px）。詳細は [../easing/README.md](../easing/README.md)。

### R18 の変更点（#41・#43 対応）

- **B（#41）**: [SceneB.tsx](../../../video/src/scenes/SceneB.tsx) で、帯内の `S05 × S06` 交差を「未充填の一体輪郭」→「S05 の実形状に沿って S06 下端から隠れ先端へ充填（f132–142、`S05_FILL_CLIP`）」→「充填された一画として離脱」へ再構成した。充填は S06 内部クリップと S06 領域マスクで交差内部に限定し、二点は副次的表示に留めた。中央の赤い縦画（S13）と同じアクセント色で先端を描くため、充填された形がそのまま一画として追える構成。下段の拡大図も同じ充填系列を 2.5x で表示する。
- **D（#43）**: [SceneD.tsx](../../../video/src/scenes/SceneD.tsx) で上段フィードを「元の一文字の保持 → 13 筆画の生成 → 竹冠選択 → ドラッグで下部残留」へ再配列し（出力 f0–16 は元テキスト f0、以降 f110→144→200→250→302→310 の実区間）、下段フィードを「複数筆画の選択保持 → f66–87 の統合シェイプと一組のハンドル」へ再配列した。ROI と一覧窓を選択状態が読める範囲へ拡大し、ズーム追従を f344–356 へ移した。二つの別テイクの対応関係は変えていない。
- **視覚確認の状態**: 上記の見え方は実装意図の記述であり、R18 では画像を解釈できる独立レビュアーを起動できなかった（本実行環境に画像対応モデルがない）。ストリップと MP4 は提出するが、視覚判定は未実施として残す。

## P3　製品と運動の出所（G2・G4・G5）

- A2 は bunkai 21–36 の STROKE_002_runs6 と横画 STROKE_000_runs4、STROKE_003_runs4 を使用。B は「筆」の交差部の推定点から13画の分離へつなぐ。[SceneB.tsx](../../../video/src/scenes/SceneB.tsx)・[SceneC.tsx](../../../video/src/scenes/SceneC.tsx)。
- C の素材と配置は R16 を維持。D の素材対応は上記のとおり再配列し、各窓の字形と一覧は同じ録画時刻を使う。
- [AE 2027 での再計測](motion.json) は f5d991c 時点の 18,792 点系列。フレーム時刻での評価は現行コードでも `tests/ae/motion.test.ts` が毎回照合する（18,792 値 + オフグリッド 4 点、いずれも 0 超過）。

### AE 連続再現の証拠（#45 対応、R18 で新規索引）

[../easing/README.md](../easing/README.md) を正本とする。runs4 ヒーロー（master レイヤー 239–254）と Baseline FUDE 13層について、実機 AE を参照正解とした次の3系統を分けて記録した。

| 系統 | ファイル | 結果 |
| --- | --- | --- |
| フレーム評価値 | [parity.json](../easing/parity.json) | 144 値・0 超過・最大差 0（Null 3 の回転。全プロパティの連続系列は motion.json と回帰テスト） |
| 区間境界 | [boundaries.json](../easing/boundaries.json) | 740 点・0 超過・最大差 4.0×10⁻⁷（左右極限の値と傾き） |
| 連番描画 | [pixel-parity-hero.json](../easing/pixel-parity-hero.json) ほか5系統 | 輪郭 0.5px 未達のフレームを全件記録（後述） |

評価時刻は AE 2027 の量子化（24fps×1024 ティック、24576 Hz）に合わせ、`video/src/ae/eval.ts` の `aeEvalTime` で丸める。回帰は `tests/ae/motion.test.ts` で毎回照合する。

#### 描画輪郭の未達（§3.2「超過時の扱い」に従い未再現として記録）

| 比較 | 判定 | 輪郭 max / p95 (draw px) | 主因 |
| --- | --- | --- | --- |
| hero f000–035（36枚） | FAIL | 29.26 / 0.35 | f018・f020 に実ベクター上のサブピクセル隙間が残る（下記）。その他は port 側へ約 1–2 px の縁差 |
| position f160–191（32枚） | FAIL | 1.52 / 0.25 | 運動区間 f172–182 に局所残存（最大 f181 の 1.52 px）。静止区間は 0.559 px |
| position scale=2 補助（32枚） | FAIL | 1.35 / 0.25 | 静止区間は全て ≤0.5 px。運動区間 6/32 枚に port 側の縁張り出し（最大 f180 の 1.35 px） |
| window f166–189（24枚） | FAIL | 1.28 / 0.25 | マスク込み比較。構造指標は ink と同等（重心中央 0.095 px・IoU 中央 0.9991） |
| dense f343–366（48fps、24枚） | FAIL | 1.52 / 0.25 | position と同一の物理特徴 |
| ink f160–191（マスク込み） | FAIL | 1.28 / 0.25 | マスクベイクで構造差は解消（旧: 重心中央 575 px・IoU 0.11）。残るは輪郭の AA 差のみ |

位置再現系（hero・position・window・dense）では重心・IoU・速度は良好（hero: 重心中央 0.037px・最大 0.131px、IoU 中央 0.9982、速度ベクトル最大 0.167px）。R20 でマスクベイクを適用した ink / window 系統も構造指標は同等（重心中央 0.095 px・IoU 中央 0.9991）まで改善し、残る差は輪郭のアンチエイリアス差と、ベクター上で実際に分離しているサブピクセル隙間・stroke 交差部の被覆差に限定される。輪郭の超過は描画ピクセル 0.5px の許容差を超えた箇所であり、差分系列（フレーム・位置・実測値）は各 JSON の `rows` に残した。「再現」とは称さない。

#### ラスタ継ぎ目の対処

AE は同一レイヤー群の塗りを重ねて評価するため共有辺が一体の被覆になるが、Chrome は各レイヤーの SVG フィルを独立にラスタライズし約1pxの継ぎ目が残っていた。`video/src/ae/layer.tsx` はマスク・有効エフェクト・既定以外のトラックマットを持たない連続シェイプレイヤーを `shapeRun` にまとめ、`collectUnionFills`（`video/src/ae/shapes.tsx`）が集めた同一 (fill, fillRule) のパスを1つの `<path>` に併合して下層に描く。一致辺は内部として扱われ、実際の隙間は開いたまま残る。残る輪郭誤差の主因はベクター上で実際に分離しているサブピクセルの隙間と、AE と Chrome のラスタライザ固有のアンチエイリアス差である。feMorphology closing や一様なブラー・スケール拡大はいずれも正当な隙間を潰すため検証のうえ棄却した（`.tmp/runs/r18-p3/decisions.tsv`）。

併合のグルーピングは描画対象のレイヤー集合に依存するため、E2 のループ帰還を HERO_GROUP 限定フィルタで描くと f000（chromeBaseCtx の全レイヤー）と継ぎ目処理が変わり f479≠f000 になった。[SceneE.tsx](../../../video/src/scenes/SceneE.tsx) は E2 を `chromeBaseCtx` の t=0 再描画へ変更し、`tools/verify/master.ts` のループ検査は diffPixels=0 で PASS（R18 再測、R20 でも PASS）。

R20 ではさらに、式評価できない FUDE Q10 マスクを AE 実測値のベイク（`maskBake.ts`）で補い、ink 系統の構造差を解消した。ベイクは `layer.masks` が存在するのに評価結果が空の層にのみ適用され、isolate 位置再現レンダーには影響しない。

## P4　監督指摘と初見所見（G1〜G5）

| 指摘 | 対応と残る限界 |
| --- | --- |
| #41 B の形が補われる過程 | 上記のとおり同一交差部で未充填→実形状に沿った充填→一画として離脱へ再構成。実装意図は確認したが、連続画像での視覚判定は独立レビュー未実施のため保留。 |
| #43 D の選択と結果 | 上段は一文字保持→個別筆画の生成・選択・ドラッグ、下段は複数筆画選択→一シェイプ化の対応へ再配列（R19）。merge-ui.mp4 の実機時間軸と突き合わせ、統合が master f336 に落ちることを画素計測で確認。視覚判定は同上。 |
| #45 技術証拠 | runs4/Baseline の24fps連続描画・区間境界・評価値を `docs/verification/easing/` に索引化。R20 で FUDE マスクを AE 実測ベイク化し ink 系統の構造差を解消、easeOut は実測照合で現行式を維持。輪郭0.5pxは未達箇所を全件記録し「再現」と称していない。48fps・scale=2 は補助として併記。 |
| 独立初見レビュー | **未実施**。本環境のモデルは画像を解釈できず（read ツールが画像非対応を返す）、補助エージェント経路でも同じ制約を確認した。視覚対応モデルでの実施が必要。 |

## ゲート

[実行結果](gates.md) を参照。視覚判定は観測範囲に限る。
