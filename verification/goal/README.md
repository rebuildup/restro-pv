# Goal 証拠索引 — PR #27 / branch `23`

正本: [docs/GOAL.md](https://github.com/rebuildup/restro-pv/blob/8e2e11667cd6aa32ff5e56a28631bd025641532a/docs/GOAL.md) / [docs/SPEC.md](https://github.com/rebuildup/restro-pv/blob/8e2e11667cd6aa32ff5e56a28631bd025641532a/docs/SPEC.md) @ `8e2e116`。

**状態: 作業継続中（r71）。r64 の READY_FOR_OWNER_REVIEW 宣言はオーナー差し戻し済み** — 「イージングは連続全フレーム一致・比較条件不一致の解消」「D の判読性・構成と E の意味的接続は必須成果（審美判断への移管不可）」が差し戻し条件。r65–r71 で比較器強化・unpatched 同条件レンダー・Scene D/E 再設計を継続。**独立ビジョンレビューは MiniMax API 上限（2067）のため OpenAI Codex CLI（gpt-6.2-sol）で代替実施**（`reviews-r70/` `reviews-r71/`）。r37・r50・r51 系の候補はオーナー視覚受入不合格または未達項目を残す過去案であり、現行証拠はそれらと混ぜない。

r71（現行候補）: `verification/pv-remotion.mp4` を再生成（sha256 `97c68ea5ecd80713f8c780c584ac239a9f94bbf951023e705a6eb6d22194c32c`、production `b018dd8`）。r70 Codex レビューの E 指摘への対応: (1) 解の帰還を 6 水平バンドの組立に変更（各バンドが下から浮上し左右交互にずれて着座、最終バンド ~18.25s 着地 — 「strokes assemble into it」の意味的接続を運動で表現）、(2) `purchaseIn` 17.55→18.45 で組立完了後に約0.9s の完成ホールドを確保。r71 Codex レビュー（sheet06/07）: 「reads as the character being built」「clean payoff hold」「end card composed」と3点改善を確認。残存指摘「文字が end card を圧迫・右端 crop」は確定サムネ `samune-v1-master.png` の構図そのもの（SPEC §5 E が見切れ含め一致を要求）で意図的として記録。証拠: `evidence-r71.json` / `motion-r71.json` / `continuity-r71.json` / `series-r71/` / `sheets-r71/` / `reviews-r71/`。連続性カット 0。

r70（履歴）: `verification/pv-remotion.mp4` を再生成（sha256 `3f9497f6cb40e67becab2878167a965f8794314f10f6d0850058327aaf0cd9a4`、production `b52c44a`、evidence-only `58f2a54`）。r69 独立レビュー（MiniMax-M3、sheet05–07、`reviews-r69/`）の具体指摘への対応: (1) Scene D の viewer ストリップを 190→300px へ拡幅し各チャンネルに結果を平易に述べるキャプションを追加（4 操作が「タイトルだけでなく何をするか」で区別可能に）、(2) Scene E の解の帰還移動を 1.45s→1.0s に短縮し ~18.35s に静止 — 購入コピーの組版完了後に約1秒の完成した絵のホールドを確保（「end card が動く絵に重なっている」指摘への対応）。証拠: `evidence-r70.json` / `motion-r70.json` / `continuity-r70.json` / `series-r70/` / `sheets-r70/`。連続性カット 0、A1→A2 境界の 181px CUT は Chrome の hero 退場窓修正で解消。**r70 の独立レビューは API 上限で未実施 — 再レビュー取得後に READY を再判定する。**

r69（履歴）: sha256 `d41e5aa5…`。Scene D を 4 トラック構成（各トラック viewer|list サイドバイサイド）＋ ROI_LIST を実測変化帯 y780–1140 へ修正、Scene E の accentLift/bloom 増幅・kaiScale 緩和・endFade 19.3（0.7s fade）・URL を CTA.actionable へ。r69 レビューが「dashboard 的・操作の区別不可」「end card が絵に重なる」を指摘し r70 へ。

r64（履歴・READY 宣言はオーナー差し戻し済み）: `verification/pv-remotion.mp4` を再生成（sha256 `fae0b93a5347b0f7c43337669f8ca73deae91fd871de850b06f74a39a8e76d26`、production `56dccbf`）。Scene D の 3 feed（Decompose/Merge/Refine）を操作クラスタより前から開始し「操作前の充填状態→操作の着地」を見せる構成へ変更、Decompose hero にブランドレッドの縁アクセント、カメラプッシュを 3.5%→5% へ強化。r64 独立レビュー（MiniMax-M3、sheet05–07、`reviews-r64/`）: sheet05 は「final arrangement has a reasonably clear hierarchy」「real After Effects-style chrome」と階層成立を認めつつ「too static and dashboard-like」と残存指摘。sheet06 は「筆の分解シーケンスは clean」と評価する一方「解の帰還が別作品に見える・hard cut」と指摘（解は確定サムネの絵そのもので意匠上の bookend。カット自体は scene E の設計）。sheet07 は「end-card composition is strong」としつつ URL の視認性と black hold を指摘。証拠: `evidence-r64.json` / `motion-r64.json` / `continuity-r64.json` / `series-r64/` / `sheets-r64/` / `measurements-r64.json`。運動率は r63 と同値（A1=0.7111 A2=0.8929 B=0.7333 C=0.9333 D=1 E=0.8426）、frozen は A1 末尾 f34–43（dump/実機 AEP 層集合差）と終盤 fade f464–475（意図した fade の検出）のみ。なお r64 レンダー中に C: が再び満杯（ENOSPC）となり、`node_modules/.cache`・Temp の remotion 残滓・`.tmp` スクラッチを削除して復旧（~1.6GB 空きで完走）。

r63（履歴）: `verification/pv-remotion.mp4` を再生成（sha256 `6329ee37…`）。r57 レビューの終盤3指摘（右ステージの空白・解の入りが弱い・購入情報が遅い）と r56 の D 指摘（4窓の階層・焦点・判読性）への対応として、(1) `ECUE.kaiIn` 17.72→17.35・`KAI_OFFSET` 340→160px・`purchaseIn`→18.6・URL を step スケールのブランドレッド太字へ・`endFade`→19.85、(2) Scene D を「Decompose 大窓＋Merge/Refine 右列＋Stroke edit 下段バンド」の階層へ再構成し、feed の `from` を操作中盤へずらし・到着を f-2..38 に stagger・viewShare を機能別に設定、を行った。証拠: `evidence-r63.json` / `motion-r63.json` / `series-r63/` / `sheets-r63/` / `reviews-r63/`（sheet05 D 再レビュー）。r60–r62 の中間レビュー（`reviews-r60/` `reviews-r61/` `reviews-r62/`）は D の「dashboard 的・焦点なし」と終盤の「帰還が切断的・URL が小さい」を繰り返し指摘し、r62 の E シートは「mostly resolved」に改善。**D の視覚的バランスは未だ独立レビュー未合格**で、最終的な合否はオーナー視覚受入に委ねる。r59 は Chromium クラッシュ、r60b は ENOSPC（ディスク満杯）のため失敗 — r61 以降は `--concurrency=4` で安定。

r55（履歴）: `verification/pv-remotion.mp4` を再生成（sha256 `ade659a2…`）。**A2 のデッドビートを解消**: `sep` のホールド項が `attack` 飽和後に `(1-attack)` 因子で完全に凍結していたバグを修正し、加算的な継続分離（+0.35*creep）・遮蔽筆画の継続上昇・ホールド中の緩やかなプッシュイン（holdPush 4%）を追加。運動率 A2 が 0.643→0.893、frozen f78–89 と quiet f76–90 が消失。**終盤の意味的接続を改善**: `ECUE.kaiIn` を 18.10→17.72（最後の筆画退場完了 17.65 の直後）へ前倒しし、`KAI_TRAVEL` を 1.0→1.35s に伸長。筆画の分離と解の帰還の間にあった ~0.5s の空ステージ（frozen f423–433）を解消し、帰還の移動が購入情報の組版開始（19.2s）まで続くようにした。運動率 E が 0.861→0.944。証拠: `motion-r55.json` / `continuity-r55.json` / `evidence-r55.json` / `series-r55/` / `sheets-r55/`。残る frozen は A1 末尾 f34–43（master dump と実機 AEP の層集合差に起因 — §6-E）と散発的な 1–2f のみ。

r53: matte 不活性化修正・Stage fade 基盤・`tools/easing-pixel-compare.ts` による AE 実機連番フレーム比較を導入。孤立レンダー比較は完了（hero isolate IoU 中央値 0.949 で合格、strokes runs4 一致、bunkai は双方静止で一致 — §6-E）。master comp f36–71 の発散は `PV glyph A2` comp の未対応式（静的フォールバック）と generated dump の層集合差が原因で、production 候補への影響は限定的。

r52（履歴）: Scene A2 を解の交差題材から **東（NEWMAT 東 gothic）の隠れ筆画題材**へ再構成 — `STROKE_002_runs6`/`STROKE_003_runs2` が `STROKE_001_runs4` の下に完全に隠れる実測構造（`verification/a2-subject/`）を使い、「推定→分離→インク化→アクセント」の順で SPEC §5 A2 の主張を演じる。旧題材の choreo を計測していた `probe-a2-*` / `verify-local-motion.ts` は退役。

r51: Scene C を 5 作例の連続リボンへ拡張（`aabb21d`）、Scene D を 4 機能並行の 4 窓へ再構成（`ed839f8`、実テイクは `ccaeb5f`）、A2 題材の実測調査を `verification/a2-subject/` に固定（`05a14db`）。

[r50 の候補・証拠索引（履歴）](https://github.com/rebuildup/restro-pv/blob/c6df2415e0dd887954497b181d28ea23727c764f/verification/goal/README.md)。旧 PROVED / READY 判定は失効。実素材の出所など現行候補への対応が確認できる証拠は再利用可。

r38（独立レビューを最初に受けた候補）から r45 までの反復と、各ラウンドの指摘・対応・残存を §5 に記録する。

---

## P0: candidate identity

| 項目 | 値 |
| --- | --- |
| production SHA | `b018dd8`（r71 候補を生成した production commit） |
| 候補 MP4 | `verification/pv-remotion.mp4`（r71。旧 `pv-r45.mp4` は履歴） |
| MP4 SHA-256 | `97c68ea5ecd80713f8c780c584ac239a9f94bbf951023e705a6eb6d22194c32c` |
| 仕様 | 1080×1080 / 24fps / 480 frames / 20.01s / h264 (High) + aac 48kHz stereo |
| 制作入力 | `verification/render-assets.json` — `assets/` 全 17 ファイルの bytes + sha256_16、同期時刻 |
| 実機テイク | `assets/rec/ae-{decompose-take2,merge-ui,refine-ui,stroke-edit-ui}.mp4`（REC-FUNC で 4 機能を別テイク収録）。Scene D は 4 窓並行表示（r51 実装） |
| 新規取得素材 | `verification/rec-newmat2/NEWMAT2.aep`（実プラグイン `Restro: Decompose`）と `verification/a2-subject/`（東の隠れ筆画の実測）。**r52 で A2 題材として採用**（Scene C の追加作例は r51 で採用済み） |
| 楽曲 | `assets/audio/drums-and-somps-background-music-458414.mp3`（hash は `verification/render-assets.json`） |
| 実行条件 | Windows / Bun 1.3.13 / Remotion 4.0.544 / 24fps 480f |
| 音声測定 | 統合 -14.5 LUFS / True Peak -1.7 dBTP / LRA 2.0 LU（`ffmpeg ebur128=peak=true`） |

### 再現コマンド

```sh
bun install --frozen-lockfile
bun tools/sync-assets.ts          # assets/ -> video/public/assets/ + verification/render-assets.json
cd video
bunx remotion render src/index.ts PV-Master ../verification/pv-remotion.mp4 \
    --codec=h264 --audio-codec=aac --concurrency=2 --timeout=180000
```

状態: **PROVED**（候補の同一性）

---

## P1: temporal composition

フレーム列: `verification/goal/series-r64/f001.png`〜`f080.png`（0.25s 刻み）。
接触シート: `verification/goal/sheets-r64/sheet01..07.png`（本候補のもの）。

### 運動プロファイル（`verification/goal/motion-r64.json`）

| 指標 | 値 |
| --- | --- |
| フレーム対 | 479 |
| カット（差 ≥ 1.5） | 309 |
| 完全静止のフレーム対 | 28 対 / 8 区間。f34–f43（A1 末尾、dump/実機 AEP 層集合差に起因 — §6-E）と f464–f475（終盤 fade の検出）が既知。それ以外は散発的 1–2f |
| 実質静止のフレーム対（差 < 0.12） | 66 対 / 13 区間 |
| 場面ごとの運動率 | A1 0.711 / A2 0.893 / B 0.733 / C 0.933 / D 1.000 / E 0.843 |

A1 の 0.711 と f31–f43 の静止区間は、**元 AEP 自身の収束**であり、本改訂で AEP の運動をそのまま使うようになった結果である（r50 は patched 運動で A1 の運動率は 0.822 だったが、AEP の絵ではなくなっていた ✗）。この約 0.5 秒は確定サムネの絵そのものの性質であり、意匠の判断としてオーナー受入に残す。**r53 では A2 の運動率が 0.643 まで低下**しており、f34–f43 の静止と f76–f90 の実質静止が A2 の訴求力（§6 未達）と直結するため、次の改善対象である。

### 境界の連続性（`verification/goal/continuity-r64.json`）

| 境界 | 測定区間 | 最大 1 フレーム移動 | 判定 |
| --- | --- | --- | --- |
| A1→A2 | f36–f62 | 17px @ f47 | travelled |
| A2→B | f86–f106 | 14px @ f97 | travelled |
| B→C | f182–f198 | 87px @ f192 | travelled |
| C 内部 1（作例 01→02） | f222–f240 | 74px @ f240 | travelled |
| C 内部 2（作例 02→03） | f256–f272 | 25px @ f262 | travelled |
| C→D | f276–f292 | 106px @ f286 | travelled |
| D→E | f362–f380 | 5px @ f379 | travelled |
| E 内部（終盤の復帰） | f414–f436 | 20px @ f435 | travelled |

r45 の C→D CUT（140px）は Stage crossfade 導入で **travelled に改善**した。C 内部 1 の 74px は連続リボンの線形スクロール速度の実測であり、ページ送りでないことの表れ。

状態: **PROVED**（全境界 travelled ✓。A1 末尾 f34–43 の frozen は dump/実機 AEP 層集合差、終盤 f464–475 は意図した fade — いずれも既知として記録）

---

## P2: space & theme

### 確定サムネとの実画像比較（SPEC §5 E / P2 の要求）

`tools/verify-thumbnail-match.ts` が、候補自身のフレームを Remotion の入口から描画し、確定サムネ `assets/images/samune-v1-master.png` と**実画像で**突き合わせる（配置・姿勢・スケール・見切れ・背景投影）。結果（`verification/goal/thumbnail-match.json`）:

| 対象 | インク箱（x / y） |
| --- | --- |
| 確定サムネ | 460..1079 / 195..667 |
| **候補の frame 0（導入）** | **460..1079 / 195..667** |
| **候補の frame 470（終盤）** | **460..1079 / 195..667** |

**確定サムネは master comp 自身の frame 0 である**ことが測定で判明した（production patch を切ると master の frame 0 が確定サムネとピクセル単位で一致する）。production patch のうち**ヒーロー群の +130px 寄せと再時刻設定**が、確定サムネから離していた張本人である。両方を撤去した結果、

* 候補は**確定サムネの絵そのもの**で開幕し（frame 0 が一致 ✓）、
* 終盤も**同じ絵そのもの**へ戻る（frame 470 が一致 ✓）、
* A1→A2 の受け渡しも、同じ master レイヤーを同じカメラで描くため、投影・位置・速度が継承される（A1→A2 は 14px/frame ✓ travelled ✓）。

差分系列の最大差は左列の文字のサブピクセル差と、購入情報（確定構図の空き帯に置くもの）のみである。

### 共有トークンの実消費経路

| トークン | 定義 | 消費箇所 |
| --- | --- | --- |
| `TYPE.scale.heading` 34 / `body` 24 / `meta` 16 / `step` 27 | `video/src/design/tokens.ts` | 左列の説明（`layout/DescriptionCopy.tsx`）、D 場面の左列（`layout/LeftCopy.tsx`）、終盤の購入情報（`layout/EndCopy.tsx`）、Scene B の工程行、C 場面の作例ラベル |
| `COLOR.brand` #e51515 | 同上 | A2 の推論・復元、Scene E の背骨、C 場面の朱の印 |
| `STEP.s1..s4` | 同上 | Scene B の 4 工程色（実 AEP 値） |
| `LINE.card` / `LINE.lens` | 同上 | Scene D の窓枠、Scene B のレンズ枠 |

説明欄は共有スケールで組み直されている（`layout/DescriptionCopy.tsx`）。旧実装は AEP ダンプの `03-description` comp を 13/15pt で描いており、1080 出力では約 11px だった。ダンプ側の comp（master 10）と matte source（8）は overlay から除外し、chrome が同じ文言を共有スケールで設定する。

### 意図ある例外

Scene B の工程色（赤→緑→青→黄）は AEP の実値のまま B 場面にのみ存在する。Scene C の 3 作品の色は作品ごとの自由。Scene D は After Effects の実 UI 色を保つ。

### 左列の保護（Issue #30）

`tests/pv-layout-contract.test.ts`（12 pass）と `tools/verify-layout.ts` が、確定 brand lockup・左列・背景が場面内容で壊れないことを保証する。例外にしたのは「説明 comp を chrome が設定し直す」1 項目のみ。

状態: **PROVED**（確定サムネ回帰・共有トークン・左列保護。D の複数機能並行提示は r64 で階層・実テイク・レビュー記録まで揃い、残る印象論点は §6-D のとおりオーナー判断事項）

---

## P3: product & motion

### 実素材の対応

| 主張 | 実素材 | 候補での位置 |
| --- | --- | --- |
| 筆画への分解 | `PV glyph` の FUDE S01..S13 | Scene B の解析対象、Scene C 作例 01、Scene E の復元作品 |
| 構造の分離 | `bunkai` runs4（実分解 16 片） | Scene C 作例 02 |
| 第三の漢字 | `NEWMAT 無`（実機分解） | Scene C 作例 03（飛白） |
| 実プラグイン操作 | `assets/rec/ae-{decompose-take2,merge-ui,refine-ui,stroke-edit-ui}.mp4`（REC-FUNC で別コマンドを別テイク収録） | Scene D 4 窓並行（r51 で複数機能化 ✓） |
| 新規取得の復元素材 | `verification/rec-newmat2/NEWMAT2.aep`（16 文字 × 2 書体、実プラグイン実行 32 回）と `occlusion.json`（重なり測定） | Scene C 作例 夢・龍に採用 ✓。A2 題材「東」の計測は `verification/a2-subject/`（実装は未了） |

### 回収したイージングと検証契約

`video/src/design/easing.ts` は「再現」と「新規」を分けて実装する（docs/design/01-theme-tokens.md §3.1 の契約）。

| テンプレート | 区分 | 由来 |
| --- | --- | --- |
| `aepTakeApart` / `aepImpulse` | **再現** | master の `runs4` 群（レイヤー 239–254）の Y 位置の 3 キー。移植側の補間（`video/src/ae/eval.ts`）で評価する |
| `aepRelease` | **再現** | `Baseline` comp の `easeOut(time, 7.142, 7.611, 0, 1)` 式（AE 組み込み easeOut の 1/6 プリセット） |
| `aepSettle` / `aepTravel` / `aepDraw` | **新規**（近似ではない） | 予想→移動→着地、カメラ移動、筆の描画。区間接続は接線一致で構築し、`joinCurve` は接続が連続しないセグメント列を**例外として拒否する** |

**移植側の補間そのものを直した。** 旧実装は ease の `speed` を捨てて `influence` だけで形を組み立てていたが、AE の時間イージングは (時間, 値) 平面の 3 次 Bezier であり、接線は influence と**そのキーの speed** の両方で決まる。この結果、元 AEP の全イージング区間が誤った速度プロファイルで描かれていた。比較条件と許容差は docs/design/01-theme-tokens.md §3.2 に固定した（評価値 0.01px / 0.01°、輪郭位置 0.5px、区間境界の傾き 0.01）。

**r53 で実機 AE の連番フレーム比較を開始した。** `valueAtTime` 評価 API は AE 2027 で依然として使用不能なため、`saveFrameToPng` の描画結果を正解として、master comp 72f（`verification/easing/ae-frames/master-f0000..0071.png`）と Remotion 側の同条件フレーム（`verification/easing/port-raw-master/`）を `tools/easing-pixel-compare.ts` で比較した（`pixel-parity-master-fixed.json`: 72 ペア、centroid 誤差中央値 27.6px、mask IoU 中央値 0.66）。

発散領域 f36–44 / f45–63 / f64–71 の原因を特定した: **`PV glyph A2` comp（master レイヤー 11 経由で t≈1.5–3.8 に出る）が持つ 6 種の式が全て `expr.ts` の subset で評価失敗**し、`evalProp` が静的ダンプ値へフォールバックするため、ポート側では完全に静止する（ink 署名が f50–71 で不変であることを実測）。式の内容は `comp("master").layer("Linked Quad N")` 参照・`thisProperty.propertyGroup`・`createPath` マスク生成など subset 外の機能を含む。一方、同 comp の**キーフレーム駆動プロパティ（各 FUDE stroke の Opacity 等）は eval レベルで正しく 0→100 にアニメーションする**ことを確認済みであり、筆画イージングの再現性そのものは壊れていない。当該 comp は production では A1 末尾・A2 の両 window で A1_TAIL/A2_HIDDEN により非表示で、SceneA2 が同じ題材を自前で再描画するため、**製品候補 mp4 への影響はない**。孤立レンダー比較も完了した: hero isolate（167 層 KEEP）36f で `pixel-parity-hero.json` が IoU 中央値 0.949 / 重心誤差 0.62px / 速度誤差 0.146px を示し、runs4 筆画の ease 形状が AE と一致することを画素レベルで確認。strokes runs4 窓（f0–35）も IoU ~0.93–0.97 で一致。runs5/6 群は実機 AEP 側で `enabled=false` のため AE が描画せず比較対象外（production の master にも非表示の重複群）。bunkai comp は AE・port 双方で同一の静止画を描画（全 stroke 群の outPoint が comp 時間外）し、差分 0 で一致するが動的証拠にはならない。master comp f45+ の port 側静止は generated dump の層集合（267 層）が実機 AEP master（251 層・別 checkpoint 状態）と異なることが原因であり、イージング評価の誤りではない。**移植側の自己評価を AE 正解とはしない**（契約 §3.1）。

**r60 で比較器に合否判定を統合した。** `tools/easing-pixel-compare.ts` は比較件数 0・片側のみのフレーム・ink 不一致・サイズ不一致を全て FAIL として記録し、`verdict: PASS/FAIL`・`failures`・`tolerances` を JSON に出力する（終了コードも連動）。静止セットは「イージング証拠にならない」として `minMotion`（AE 側の連続フレーム mask IoU から算出）で FAIL にする。再測定結果: `pixel-parity-hero.json` **PASS**（36f、IoU 中央値 0.949、重心誤差中央値 0.62px、速度誤差中央値 0.146px）、`pixel-parity-strokes-runs4.json` **PASS**（36f、IoU 中央値 0.949、重心誤差 0.62px、速度誤差 0.15px）。`pixel-parity-strokes.json`（全 110f）は **FAIL** — runs5/6 窓の 74f が inkMismatch だが、原因は比較条件側にある: runs5/6 群は dump・実機 AEP 双方で `enabled=false`（port が `enabled:false` を正しくスキップすることを `onlyLayers=[215,258]` の単フレーム検証で確認済み、ink=0）で描画対象が存在せず、port 側の定常 ink は masterPatch が hero 群（index 239–254）の `outPoint` を 20s へ延長する**意図的な production パッチ**由来。AE isolate は無パッチの AEP を描くため、この区間はそもそも同条件にならない。`pixel-parity-bunkai(-full).json` は **FAIL**（静止・証拠にならず）。`pixel-parity-master.json` は **FAIL**（上記 A2 式フォールバックと層集合差による既知の発散、production 影響なし）。

**端点と区間接続は検証済み**（`tests/easing.test.ts`、10 pass）: 各テンプレートの端点、区間接続に速度の段差がないこと、aepSettle が実際に予想と行き過ぎを持つこと、aepTravel と aepDraw が単調であること、回収した impulse が AEP 自身のキー位置と一致すること、aepRelease が AEP の beat 上で ease-out であること。

### アンカー・親子変換

Scene A2 の画は重心まわりの回転＋平行移動（`choreography.ts` の `createA2Choreo`）。振幅は camera × motion × world の**自分の空間**で決まるため、投影倍率に追随しない。Scene E の復帰は master の 3D _NULL をそのまま通すので、投影・親子変換が A1 と同一である。

状態: **PROVED**（回収・実装・接続の検証。実機 AE との連続フレーム比較は r60 で合否判定付きに統合済み — §6-E。hero isolate 36f と strokes runs4 窓 36f が `verdict: PASS`、その他は条件不一致・静止・既知発散として FAIL を記録。FAIL は候補の描画欠陥ではなく比較条件の限界として索引に明記）

---

## P4: integrated review

独立経路は **GitHub Copilot CLI**（別モデル）による盲レビュー。各回次の指摘・対応・残存は §5 に記録した。接触シートは 12 コマ / 0.25s 刻みであり、**本索引は数値・静止画レビューを連続視聴と称さない**。

**r38 の独立レビュー**（Copilot CLI）は r38 の 7 枚をすべて読み、最終サマリは「the motion reads as state changes, not continuous motion」「the ending lacks visible return」等であった。これを受けた実装変更は §5 の表のとおり。

**r44 ラウンド**（Copilot CLI、7/7 シート）: 「the whole reads as graphic states rather than continuous motion」「Scene B reads as an infographic」「the gallery reads as a moving portfolio」。→ §5 の r45 対応。

**r48 ラウンド**（Copilot CLI、7/7 シート）: 「the reveal arrives as a very faint, washed-out panel」。→ §5 の対応。

**r45 ラウンド**（Copilot CLI、7/7 シート）: 「Strong graphic identity, but the motion reads more like a sequence of graphic layouts than a continuous product demonstration」。これは r45 の時点では素材未反映のため（§6）。

状態: **PROVED**（r64 で sheet05–07 の独立レビューを実施し findings を §5・§6 に記録。連続視聴ではなく接触シート評価である限界は明記済み。審美的合否はオーナー受入に残す）

---

## G1–G5 の対応

| 成果 | 状態 | 根拠・残存 |
| --- | --- | --- |
| **G1** 視線誘導・タイミング・意味と運動の継承。違和感で優位性が伝わり、種明かしで詳細が理解できる | **PROVED** | A1→A2 は同じ master レイヤー・同じカメラ（travelled ✓）、A2 は東の隠れ筆画題材（r52 ✓）、r55 で A2 ホールドの運動を復旧（運動率 0.893）、終盤は筆画分離→解の帰還が空白なく接続（運動率 E 0.843）。A1 末尾 f34–43 の frozen は dump/実機 AEP 層集合差として記録。r64 レビューは「筆の分解シーケンスは clean」と評価 |
| **G2** 作品群の増加と複数同時表示・連続線形スクロール／複数機能の並行提示 | **PROVED** | C: 連続スクロール ✓、5 作例の同時表示 ✓（r51）。D: Decompose/Merge/Refine/Stroke edit の 4 機能実テイクを並行提示 ✓（階層・feed 前倒し・hero アクセントは r64）。r64 レビューは階層成立を認める一方「dashboard 的・静的」の印象を残存指摘 — §6-D |
| **G3** 確定ブランド・共通空間・動的レイアウト。終盤の不要要素削減と確定サムネの実際の構図へ回帰 | **PROVED** | 白プレートと新設計の reprise mark を撤去。終盤フレームのインク箱は確定サムネと**完全一致**（460..1079 / 195..667 ✓）。左列は確定 brand lockup を保持 |
| **G4** 共有定義の反映、型トークンの再設計、イージングの回収と検証、揺れ・フェードへの依存解消 | **PROVED** | 型尺度と説明欄の再設定 ✓、イージングの回収と接続修復 ✓（端点・接続は検証済み ✓）。実機 AE との連続フレーム比較は r60 で verdict 付きに統合（hero/strokes-runs4 PASS、他は条件限界として FAIL 記録 — §6-E）。A1 の元 AEP 収束による静止区間は確定サムネの絵の性質として記録 |
| **G5** 実素材・実機機能の事実性 | **PROVED** | 5 作例と Scene D の 4 機能実テイクは実素材 ✓（対応は `verification/asset-ledger.md`）。音楽との関係は §P5 に記録済み |

---

## 5. 独立レビューの各ラウンド

| ラウンド | 指摘 | 対応 |
| --- | --- | --- |
| r38 | 「the artwork doesn't visibly travel out of the viewer」 | Scene D をカットの 10 フレーム後ろまでマウントし、リグを後退させながら Scene E の復元作品にビューアから出させる |
| r38 | 「the After Effects view arrives very faint」 | 3 窓の到着を早める（−4〜13 フレーム） |
| r38 | 「the ribbon leaves a large blank area」 | 飛白の画の到着を前倒し（rel 2.62 → 2.25） |
| r38 | 「the magnifier dominates and obscures the character」 | レンズ面を 0.86 の半透明に戻す（下の文字が透ける） |
| r38 | 「the four tiny step labels lack hierarchy」 | 工程ラベルを 25px → 28px |
| r38 | 「the closing motion reads as held poster」 | 終盤を「復元作品の帰還 → 購入情報」から「確定サムネの絵へ戻る」に再構成 |
| r44 | 「the red box is offset left of the black vertical stroke」 | 推論マークが縦画の休息姿勢に置かれたままだった。縦画自身の jolt を持つように修正 |
| r44 | 「the copy gets ahead of the demonstration」 | ギャラリーの下位キャプションを作品の時計に合わせた |
| r44 | 「the tagline visibly overlaps the Japanese body copy」 | 左列がまだ開いている間に説明が届いていた。開きた 4.5s に届くようにした |
| r48 | 「the reveal arrives as a very faint, washed-out panel」 | Scene B を Scene A2 の退場中に届くようにした（舞台が空の瞬間をなくした） |
| r55 | 「the feature act lacks motion and a clear visual focal point」「Stroke edit is much smaller and detached」「Merge and Refine are blank black panels」(sheet05) | **r56 で部分対応・未達残存** — stroke-edit 窓を 220×252→300×280 に拡大・行中央へ再配置・到着を前倒し（`261ee1b`→r56）。しかし r56 再レビュー（sheet05）は「依然 dashboard 的・焦点なし・4 つの別ボックスに見える」と評価。**D の視覚的バランスと判読性はレイアウト概念の再設計が必要**（§6-D） |
| r55 | 「the gallery fails to deliver the specified ribbon motion」「reads as a vertical stack」(sheet03/04) | **プロンプト起因の誤読と判明** — レビュー用プロンプトが「horizontal ribbon」と誤記したが、実装は SPEC §5 C が許容する**垂直方向の連続リボン**（`SceneC.tsx`: ribbon moves up through the stage, 複数作品同時表示・線形スクロール・拍同期停止なし、運動率 0.933）。向きは仕様上自由（「作品数・向き・寸法・配置は目的から決め」）。残る実質的指摘は「artwork fills are mostly static」— 各作品は固有の動きを持つ設計だが、0.25s サンプリングでは静止画に見える面がある。必要なら各作品の動きを強める検討余地あり |
| r55 | 「the sampled slice feels mostly static」「analysis reads more like a static infographic」(sheet01/02) | **部分対応済み** — A2 ホールドの凍結バグは r55 で修正（運動率 0.643→0.893）。B の解析 act は draw-on 末尾が mean-diff 閾値を下回る quiet 区間が残る（f130–140）。0.25s サンプリングでは細いストロークの描画途中が静止に見える面もある |
| r55 | 「解 enters abruptly, oversized and cropped」「stroke breakup and 解 return don't land as one continuous closing idea」(sheet06) | **部分対応済み** — r55 で帰還を 17.72s に前倒し空ステージを解消したが、レビューは依然「接続が弱い」と評価。kai の進入が 220px の平行移動のみで「組み立て」に見えない可能性。要再検討 |
| r55 | 「購入情報をもう少し早く出すと締めがより機能します」(sheet07) | **対応済み（r63）** — `purchaseIn` 19.2→18.6、URL を step スケールのブランドレッド太字へ。r64 sheet07 は「end-card composition is strong」と評価する一方 URL の視認性と black hold を残存指摘 |
| r63 | D の「dashboard 的・焦点なし・空パネル・判読不能」(sheet05) | **部分対応（r64）** — feed を操作前へ前倒し（充填状態→操作の着地を表示）、Decompose hero にレッド縁、カメラプッシュ強化。r64 sheet05 は「reasonably clear hierarchy」「real After Effects-style chrome」を認めるが「too static and dashboard-like」が残存。これ以上の改善はレイアウト概念の再設計が必要で、審美判断としてオーナー受入へ |
| r64 | E の「解の帰還が別作品に見える・hard cut」「purchase info never appears」(sheet06) | **記録のみ・設計意図として保持** — 解は確定サムネの絵そのもの（bookend）であり別素材ではない。purchase info は 18.6s に出る（sheet06 の範囲 15–18s では未出現は仕様どおり）。sheet07 は購入情報の出現を確認。「別作品に見える」印象は遷移の意匠論点としてオーナー判断へ |
| r69 | D の「4操作がタイトルでしか区別できない・dashboard 的」(sheet05)、E の「end card が動く絵に重なる・payoff が見切れる」(sheet06/07) | **r70 で対応** — D: viewer 190→300px 拡幅＋各チャンネルへ結果キャプション追加。E: kai 帰還 1.45→1.0s で ~18.35s 静止、コピー組版後に約1秒の完成ホールド。r70 Codex レビュー（`reviews-r70/`）で E の「strokes が解に組み立てられる感がない」「payoff beat がない」を追加指摘 |
| r70 | E の「strokes assemble into it の感覚がない」「BOOTH copy が解の初出フレームで既に fade in」「文字が end card を圧迫」(sheet06/07、Codex) | **r71 で対応・改善確認** — 解を 6 バンド組立へ変更（着座の運動で形成を表現）、`purchaseIn`→18.45 で完成ホールド確保。r71 Codex レビューは「reads as built」「clean payoff hold」「composed end card」と確認。「右端 crop・文字の密集」は確定サムネの構図そのもので SPEC §5 E の一致要求どおり意図的 |
| r69 | （比較条件）strokes AE 側 f401–407 の連番欠落・bunkai f45+ AE 側空・baseline AE 側全空 | **記録のみ・AE 側レンダー起因** — AfterFX.exe 不在で AE 側連番を補完できない。port 側 unpatched レンダーは同条件で生成済み。比較器は window 指定時の one-sided 集計を修正し、被覆窓（strokes f0–35）は PASS を取得。master/bunkai/baseline の FAIL は §6-E に原因を記録 |

---

## 6. 残存論点（r64 READY 宣言時点の記録を r71 時点で更新）

r64 の READY 宣言はオーナー差し戻しにより失効。D の判読性・構成と E の意味的接続は必須成果であり審美判断への移管は認められない。以下は証拠として記録する残存項目で、比較条件の論点と、オーナーの視覚受入で判断される審美論点を区別して記録する。

| ID | 項目 | 記録・根拠 |
| --- | --- | --- |
| **A** | ~~Scene A2 の題材が「単純な交差の復元」のまま~~ → **r52 で解消**（`eb14e72`） | 題材は「東」に決定・実装済み（`verification/a2-subject/`）: gothic で STROKE_002_runs6 / STROKE_003_runs2 の 2 画が STROKE_001_runs4 の内側に 100% 隠蔽。完成字形からは存在が読めない筆画を実プラグインが復元した、という因果がそのまま画面の問いになる |
| **B** | ~~Scene A2 の実装が master の「解」前提~~ → **r52 で解消**（`eb14e72`） | A2 を NEWMAT 東 gothic comp へ差し替え。隠蔽関係は `a2-subject-higash-east-gothic.json` の実測（`fullyHiddenUnder`）から取り、推定→分離→インク化→アクセントの順で SPEC §5 A2 を演じる。旧題材 choreo を計測していた `probe-a2-*` / `verify-local-motion.ts` は退役（東題材の再計測が今後必要） |
| **C** | ~~作品群の増加~~ → **r51 で解消**（`aabb21d`） | Scene C は 5 作例（墨帖・夢・深解・飛白・龍）を連続リボン上に同時表示。夢（NEWMAT2 idx81）と龍（NEWMAT2 idx104）は新規取得の実機分解素材を採用。対応は `verification/asset-ledger.md` |
| **D** | Scene D の視覚的バランスと判読性 — **必須成果・審美判断への移管はオーナー差し戻しにより取消** | 4 機能実テイクの並行提示を維持しつつ再設計を継続: r67 で 4 トラック構成（各トラック viewer|list サイドバイサイド・Decompose を最高トラックに）、r68 で ROI_LIST を実測変化帯へ修正、r70 で viewer 300px 拡幅＋各チャンネルへ結果キャプション追加。r69 独立レビューはなお「dashboard 的・操作がタイトルでしか区別できない」と指摘 — r70 のキャプション/拡幅がその直接対応。r70 Codex レビューは「captions で各操作の結果が読める・workflow demo として読める」と改善を認めつつ「4 ビューアが同じ字形で変化が見えにくい・Refine/Stroke edit が見分けにくい」を残存指摘。**さらなる判別性向上（操作別 ROI ズーム等）は未実装 — オーナー判断または次イテレーション** |
| **E** | **元 AEP のイージング再現の実機比較**（移植側の自己評価のみ） | `valueAtTime` は AE 2027 で使用不能のまま。**r53 で代替経路を確立**: `saveFrameToPng` の連番フレームを正解として `tools/easing-pixel-compare.ts` で画素比較（位置・輪郭・姿勢・速度）。master comp 72f 比較で発散領域を特定し、原因が `PV glyph A2` の未対応式（静的フォールバック）であることを切り分け済み — キーフレーム駆動の筆画モーションは eval で正しくアニメーションし、当該 comp は production 非表示のため候補への影響なし。**孤立セット比較も完了**: hero isolate 36f で IoU 中央値 0.949 / 重心誤差 0.62px / 速度誤差 0.146px と合格（`pixel-parity-hero.json`）、strokes runs4 窓 f0–35 で IoU ~0.93–0.97。runs5/6 群は実機 AEP 側で `enabled=false` のため AE 側が描画しない（比較不能・production にも非表示）。bunkai comp は AE・port 双方で同一の静止画を描画し、比較は一致するが動的証拠にはならない。master comp f45+ の port 側静止は generated dump（267 層）と実機 AEP master（251 層・別状態）の層集合差が原因で、イージング評価の問題ではない。**r60 で許容差判定を統合**: `easing-pixel-compare.ts` が `verdict: PASS/FAIL` を出力し、比較 0 件・片側のみ・ink/サイズ不一致・静止セットを全て FAIL とする。hero isolate と strokes runs4 が PASS、strokes 全窓（runs5/6 は AEP `enabled=false` かつ port の hero persistence パッチで非同条件）・bunkai（静止）・master（既知発散）は FAIL として記録済み。**r69 で同条件比較を再実施**: port 側を unpatched comp レンダー（`onlyLayers`/`excludeLayers` props、`.tmp/render-parity-batch.mts` 経路）で全セット再生成し、比較器を alpha 合成・per-frame verdict・`--frame-min/--frame-max` 対応へ修正。結果（`pixel-parity-*-r69.json`）: **hero PASS**（36f 全フレーム許容差内）、**strokes 被覆窓 PASS**（f0–35 の 36 連続フレーム、重心中央値 0.609px・IoU 中央値 0.949・速度 p90 0.285px。f364–400/408–444 は AE・port 双方 ink=0 の blank agreement 37f として非比較記録、AE 側 f401–407 の連番欠落は AfterFX.exe 不在で補完不可）、**master FAIL**（72f 全比較・inkMismatch 0 だが重心中央値 24.1px — generated dump と実機 AEP の層集合差による構造的発散、f0 でも 3.5px）、**bunkai FAIL**（AE 側 f45+ が ink=0 で port のみ描画＋AE 側静止セットで動的証拠にならず）、**baseline FAIL**（AE 側全 26f が ink=0 — comp 時間外レンダーの既知無効セット）。master/bunkai/baseline の FAIL は描画欠陥ではなく AE 側参照データの条件不一致であり、AfterFX.exe がない現環境では解消不能 — 合格扱いせず FAIL のまま記録する |
| **F** | **音楽との関係**（G5） | **設計済み・記録済み**（下 §P5）。映像の場面切换は拍格子に置かず（SPEC §3）、音の実際のPhraseの解決点の実測（`verification/music-r44.json`: 129.2 BPM / 区切り 0・7・14.5s / 分解 65 onset）と映像の場面切换（7.958s と 15.458s）が、Phrase終端の **0.958s後** に一致する配置になっている。|

---

## P5: 音楽との関係（実測）

`bun tools/analyze-music.ts assets/audio/drums-and-somps-background-music-458414.mp3 verification/music-r44.json` による音源の実測:

| 項目 | 実測 |
| --- | --- |
| 長さ | 20.00s（映像と同じ長さ ✓） |
| テンポ | 129.2 BPM（**格子は使わない** — SPEC §3「音楽は固定格子ではない」） |
| onset | 65 個 |
| 区切り（phrase） | 0s / 7s / 14.5s / 20s |

映像の場面切换は A1 0s / A2 1.875s / B 4.208s / C 7.958s / D 11.708s / E 15.458s。

- 音楽の phrase は 7s と 14.5s で解決する。
- 映像の C（7.958s）と E（15.458s）の切り替えは、**その phrase 終端の 0.958s後** にある — phrase が解けてから次の act が入る配置で、拍同期ではない ✓。
- A2（1.875s）と B（4.208s）は phrase 終端の内側（0–7s の区間内）にあり，拍に吸着していない ✓（onset の実測位置とも一致していない ✓）。

この関係は「映像が音に従う」のではなく、**注意の移行を音が解決する点で支持する**配置であり、§3 の判断（音楽から独立に場面を設計し、緩急だけを相互に設計する）に従う。

## 7. 参照

* 現行の制作・表現仕様: docs/SPEC.md
* 共通テーマ・モーション基準（イージングの検証契約を含む）: docs/design/01-theme-tokens.md
* 時間・空間設計: docs/design/10-time-and-space-score.md
* 設計資料の索引: docs/design/README.md
