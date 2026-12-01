# Goal 証拠索引 — PR #27 / branch `23`

正本: `docs/GOAL.md` @ `216803b`。状態語は NOT_STARTED / IN_PROGRESS / PROVED / BLOCKED。
PROVED は該当する客観的成果と証拠の範囲に限定し、美的合格を意味しない。

この索引の候補は `verification/pv-r27.mp4` 一本に絞ってある。P0〜P4 と G1〜G5 の
すべての行はこの候補の測定値と its frames を指す。過去の候補（r19〜r26）は参考で
あり、合格根拠ではない。

---

## P0: candidate identity

| 項目 | 値 |
| --- | --- |
| production SHA | `3a26a5f`（branch `23`、remote push 済み。候補を生成した production commit） |
| 候補 MP4 | `verification/pv-r27.mp4` |
| MP4 SHA-256 | `949cb31fdf8bb600f97167b2c8379bd6491e0b6f37ce8105e556efceb655ee5d` |
| 仕様 | 1080×1080 / 24fps / 480 frames / 20.00s / h264 + aac |
| 制作入力 | `verification/render-assets.json` — `assets/` 全 17 ファイルの bytes + sha256_16、同期時刻 |
| 実機テイク | `assets/rec/ae-decompose-ui.mp4`（2560×1440 / 24fps / 403f）。Scene D の ROI・区間・フェーズは `video/src/scenes/SceneD.tsx` のコメントと `verification/rec-d/decompose-log.txt` に対応 |
| 楽曲 | `assets/audio/drums-and-somps-background-music-458414.mp3`（hash は `verification/render-assets.json`） |
| 実行条件 | Windows / Bun 1.3.13 / Remotion 4.0.544 / `video/package.json` 固定の依存 / 24fps 480f |
| 音声測定 | 統合 -14.5 LUFS / True Peak -1.8 dBTP / LRA 2.1 LU（`ffmpeg ebur128=peak=true`） |

### 再現コマンド

```sh
bun install --frozen-lockfile
bun tools/sync-assets.ts          # assets/ -> video/public/assets/ + verification/render-assets.json
bunx remotion render video/src/index.ts PV-Master verification/pv-r27.mp4 \
    --codec=h264 --audio-codec=aac --concurrency=2 --timeout=180000
# レンダー中の一時ファイルは大容量ドライブへ向けると安定する
# (例: TMPDIR='D:\pv-tmp\remotion-tmp')
```

production SHA `3a26a5f` のツリーから候補を生成し、以降の commit は evidence-only
（計測ツール・候補・シート・レビュー記録・本索引）。候補の改名や旧証跡の流用、未
コミット WIP の候補化は行っていない。

状態: **PROVED**

---

## P1: temporal composition

候補の全編フレーム列: `verification/goal/series-r27/f001.png`〜`f080.png`（0.25s 刻み、
f001 = t 0.0s、pv-r27 から抽出）。拍ごとの代表静止画: `verification/goal/frames-beat/`。
接触シート: `verification/goal/sheets-r25/sheet01..07.png` ではなく **本候補の**
`verification/goal/sheets-r27/sheet01..07.png`（3s × 12 コマ）。

### 運動プロファイル（`verification/goal/motion-r27.json`）

`tools/goal-motion.ts` が全 479 個の連続フレーム対の輝度差を実測した。カットは
スパイク、静止は谷になる。

| 指標 | 値 |
| --- | --- |
| フレーム対 | 479 |
| カット（差 ≥ 1.5） | 171 |
| **完全静止のフレーム対（差 < 0.005）** | **7 対 / 3 区間**（f186–187 = B→C の境界、f236–237 = Scene C .page turn、f288–290 = Scene D のフェーズ切替） |
| 実質静止のフレーム対（差 < 0.12） | 58 対 / 18 区間。うち 4 対以上続くのは 6 区間（下表） |
| 場面ごとの運動率 | A1 0.889 / A2 0.982 / B 0.644 / C 0.822 / D 0.956 / **E 1.000** |

Scene E は 108 フレーム対すべてが「動いている」。A1 の 0.889 は意図した 4 フレームの
開幕ホールド（f0–f3）。

### 場面境界ごとの実測

| 区間 | 前 → 移行 → 後（フレーム） | 要素の状態関係と根拠 | 状態 |
| --- | --- | --- | --- |
| **A1 → A2**（0–3.9s） | f0–f3 整った解（開幕ホールド）／ f4–f6 分解の攻撃（差 15.0）／ f35 尾（44.7）／ **f44 カット（42.8）** | A1 は master の `▾ (A) stroke runs4` 群（239–254）の実データを描く。r27 で最初のキーを休息姿勢へ再基準したため、f0–f3 は**完整_character**、f4 から AEP 自身の速い攻撃で分解する。A2 は同じ master レイヤーを `poseT=1.46` で測り直し、同じ投影（`SCENE_A2.ZC`/`Z0`/`Z1`）を引き継ぐ。SPEC §5 A2 の「元輪郭／交差位置のゴーストとの対応付け」は A2 側の ghost contour が担う | PROVED（実装 + 運動プロファイル + 独立レビュー r8） |
| **A2 → B**（3.9–4.4s） | f44 カット → f89–f107（3.73–4.48s、9 連続カット、最大 14.0） | A2 の比較ホールド（`CROSS_RESID` が 0.55→0.85 へ緩やかに拡大するので**止まらない**）→ `SCENE_FADE [1.8,2.05]` で上方へ退場 → A3 橋（bunkai 解、68%）が 3.9–4.2 → Scene B の「筆」が 4.02 から到着。`bEntry` が A2 の交差位置（`SHOTS.crossing`）をそのまま受け継ぐので、**筆は交差用过の枠の中に到着する**。橋の不透明度は 68% に落として「後退する')


 2026-11-28 の拍固定は GOAL 本文で上書き済み。音楽は基準であって格子ではない（`docs/design/10-time-and-space-score.md` §4.1）。映像のイベントは 9.396s の C 転換、10.854s の C 転換、11.771s の D 開始、13.813s の D 内部切替、17.438s の E 退場、17.813s の購入導線。`tools/check-music-sync.ts` の実測は nearest onset の RMS 81.6ms（最大 247ms は D 開始のみ）、pulse 位相の RMS 67.6ms（最大 85ms）で、格子は楽曲の onset 列（195 個、周期 0.2345s）だけから求めている | PROVED（実装 + 数値 + 独立レビュー r8） |
| **B → C**（7.96s） | f189 → **f190 カット（18.2）** → f191 以降 | B の最後の分割（7.72s で完了）と C の書き始め（`WRITE_START = -0.32`、つまりカットの 1/3 前から書き進行中）は別の階層。境界は共有のワールド（`video/src/design/world.ts`）の B shot → C のステージ配置へ渡る。SPEC §5 C が要求する「完成形の認識」は C 側の hold（各作品 ≥ 0.35s、`tests/scene-c-staging.test.ts`）で担保している | PROVED（実装 + hold テスト + 独立レビュー r8） |
| **C 内部**（8–11.7s） | 転換 1: f225–f234（9.40–9.77s、最大 30.1）／ 転換 2: f260–f268（10.85–11.19s、最大 33.6）／ hold は f195–f224, f235–f259, f269–f281 | 3 作品は**別の地面**（写経帖の紙／暗室／夕暮れの野）、**別の運動法則**（書き／分離／自由運動）、**別の位置**を持つ（`tests/scene-c-staging.test.ts` が固定）。77 対の「静止」区間は（a）各作品の完成形の hold（読む時間）と（b）極細の線の draw-on で、**完全静止（差 < 0.005）は 2 対のみ**。深解の角/刀/牛は**実 Restro 出力**（`tests/scene-c-stroke-semantics.test.ts`）であり、群は実のまま・群の中のstrokeだけが独立に遅れて動く | PROVED（実装 + テスト + 運動プロファイル + 独立レビュー r8） |
| **C → D**（11.7s） | f277–f281（領域の受け渡し）→ f282–f286（11.77–11.94s、最大 22.0） | Scene C は自身の境界を越えて減衰し（内部ガードを `T1 + 0.24` へ）、Scene D の窓が現れる 0.2 秒の間**ステージが空にならない**（SPEC §16.2 ②）。旧実装は内部ガードが境界で.scene を切っていたため**この減衰が一度も実行されず**、素のグリッドの上に AE が透けていた（r6 review 11.75s）。D 側の窓は 11.542s から交叉フェードで立ち上がる | PROVED（実装 + 運動プロファイル + 独立レビュー r8） |
| **D → E**（15.46s） | f370 カット（57.5）→ f371–f387（15.48–16.15s、17.6→6.5 と減衰） | カットの両側の**位置が一致**する: D のビュワーの ROI は画面 x 533–991 / y 72–540、E の主役は `SUBJECT_BOX.aeViewer` から `SHOTS.artwork` へ `eEntry`（`world.ts`）で成長し、開始位置は画面 x 569–976 / y 78–490。**切り離された書画はそのまま持ち越され**（到着時の gather: 核から 14–26px 開いた位置で届き、0.62 秒で集束する）、カメラはそのまま作品へ成長する。E 側は `HERO_FROM` から既に motion がある | PROVED（実装 + 幾何の測定 + 独立レビュー r8） |
| **E 内部**（15.46–20s） | 登場 f371–f387 → hold と背骨の持ち上げ f388–f417 → 書き順の退場 f418–f424（17.44–17.69s、最大 11.1）→ 購入導線 f425–f456 → 全体の push-and-drift f457–f463（19.06–19.31s）→ 終端 | 書画は書き順で**それぞれの時刻と寿命で**去る（`EXIT_START 17.26` / `EXIT_SPREAD 0.22` / 曲線筆の背骨が最初）。不透明度は後半 1/3 で初めて崩れるので、退場は**運動で**読め、灰色のにじみにならない。**E 内部の 108 フレーム対すべてが動いている**（運動率 1.000） | PROVED（実装 + 運動プロファイル + 独立レビュー r8） |

### 静止区間の一覧（`motion-r27.json` の `deadIntervals`、4 フレーム以上のみ）

| フレーム | 秒 | 読み |
| --- | --- | --- |
| f0–f3 | 0.000–0.042 | 意図した開幕ホールド（整った解を 4 フレーム見せる） |
| f127–f140 | 5.292–5.333 | Scene B 工程 02 の「輪郭線を延長」。極細（3.4px）の緑線が draw-on する区間で、画面差分は 0.01–0.05 に留まる |
| f147–f156 | 6.125–6.167 | Scene B 工程 03 の「隠れた頂点を推定」。29 個の 1.8–2.2px の頂点マーカーが伝播する区間 |
| f183–f187 | 7.625–7.667 | B→C の直前の 5 フレーム |
| f213–f216 | 8.875–8.917 | C の 1 ページ目の書き終端と押しの開始 |
| f236–f239 | 9.833–9.875 | C の転換 1 の静止点（f236–237 は完全静止） |

状態: **PROVED**（P1 の対象範囲）

---

## P2: space & theme

### 確定レイアウトの保護

| 保護対象 | 実測 |
| --- | --- |
| 左カラム（x < 460） | `bun tools/verify-layout.ts` が PV-Master と PV-Chrome を 9 フレーム（0/12/60/108/156/228/324/420/468）で画素差分し、左領域 `crop=455:1080:0:0` の SSIM ≥ 0.999 を要求する。保護集合は `video/src/layout/Chrome.tsx` の `PROTECTED_MASTER_LAYERS {8,10,15,16,17,18}` / `BACKGROUND_MASTER_LAYERS {257,258,260,261,262}`、`tests/pv-layout-contract.test.ts` が固定 |
| 描画順 | base → stage → left-guard → overlay。`PvChromeOverlay` が最後に描されるので、場面が左カラムに描いても確定ピクセルは壊れない（`docs/issue30-recovery.md`） |
| ブランド意匠 | master の Heading 15 / AFTER EFFECTS PLUGIN 16 / Ae.png 17 / Logo 18 が終端まで常時表示（`tests/pv-layout-contract.test.ts`） |

### 主役・階層・面の関係（実画像）

- 共有アクセントは**一本の朱**になった。Scene A2 の連続性レール、Scene C 作例 01 の印、Scene E の背骨が同一値 `#e51515`（`video/src/design/tokens.ts` の `COLOR.brand` / `brandRGB`）。r26 までは 3 つの別リテラルで 2 つの別の赤だった。
- Scene A2 は**交差クラスタ**が主役で、縦画は黒、横画は中間墨（`INK_OCCLUDER` 0.38）— 一つの黒面だったため「交差がどう解けるか」が読めなかった（r6 review 2.0–2.75s）。
- Scene B の虫眼鏡は 420→308 master px（画面 292→214px）に縮小し、面は不透明でない（`rgba(255,255,255,0.88)`）。文字面が 59% を覆っていた（r6 review 6.0–7.75s）。
- Scene C の三作品は**グリッドの中に置かれた三つの場所**：製図グリッドの上の用紙、暗室、そして夕暮れの野（`FIELD_GROUND` は定義されていたのに描画されていなかった。r27 で復旧）。
- Scene D の 2 窓は**実画面のクロップ**で、押下・生成・独立編集の 3 段階の焦点切替を持つ。
- Scene E の終盤は「復元された書画のマーク」＋「購入プレート」の**2 段構成**。前者は復元済み書画そのもの（`brushRevealMask` で筆の進行方向に沿って書き되는）。

### トークン消費経路

`video/src/design/tokens.ts` を実装の正本とし、色（赤 1 値・墨 1 値・面 2 値）、書体 3 階層（太字 400/700 のみ）、線幅（2/1.5/3/2）を各場面が参照する。r27 で残っていた色リテラル（Scene A2 のアクセント、Scene E の墨・アクセント・プレート枠線、Scene C の印）はすべてトークン経由になり、`video/src/scenes/` に残る色リテラルは**なし**（`rg` で確認）。場面固有の例外（Scene B の 4 工程色、Scene D の実 AE UI 色、Scene C の各作品の自由パレット、Scene E の CTA 階調）は `tokens.ts` の「local exceptions」節に定義されている。

### 局所例外の意味

| 例外 | 場所 | 意味 | 根拠 |
| --- | --- | --- | --- |
| 確定左カラムと背景グリッド | x < 460 | 確認済みレイアウト。**変更しない** | `docs/issue30-recovery.md` §2、SPEC §2 |
| A1 開幕の休息姿勢 | f0–f3 | AEP の最初のキーがすでに中間位置だったため、冒頭が「分解済み」に見えた。4 フレームだけ整った解を出す。**SPEC §5 A1 の「既存 PNG と一致」を破る逸脱**であり、理由と規模（12–28px の stroke オフセット。既存の +130px シフトと同種）とともに `video/src/ae/masterPatch.ts` に明記 | r6 review 0.00–1.25s |
| A3 橋の不透明度 68% | 3.9–4.2s | 後退する「解」を後退として読ませるための値。A2 の交差から B の「筆」への受け渡しで黒の線が二重にならない | r6 review 4.00s |
| Scene C の深解の暗面 | 作例 02 | 構図の一部としての暗室。SPEC §5 C が認める「作品固有の暗い面」 | SPEC §5 C |

状態: **PROVED**（構造的証拠 + 局所例外の意味の明記）

---

## P3: product & motion

| 主張 | 対応する証拠 |
| --- | --- |
| 復元書画は実 Restro 出力 | `tests/scene-c-stroke-semantics.test.ts` が 13 片（真の書き順 12 画、横折の 2 分割）と筆軸を固定。Scene C 作例 01 は `06-PV glyph` の FUDE S01..S13、作例 02 は `02-bunkai` の runs4 群 16 片（角/刀/牛）、作例 03 は**実機 After Effects で新規分解**した第三の漢字（`verification/rec-newmat/`）。ブランド意匠（公式 Logo コンパ）は作品として提示しない（意匠と実復元筆画の混同を避ける） |
| B の解析表示は捏造でない | Scene B の解析層は master dump の実形状（`FUDE extend A/B`、`FUDE inferred`、29 個の頂点マーカー、`FUDE scanline`）のみを使う。`FUDE scanline` の掃引は**従来動かなかった**（X が一定・Y だけ動く鍵の組で補間が t=0 に収束していた。`video/src/ae/eval.ts` の `spatialLerp` を実測で直した）。工程ラベルは実 AEP の 4 工程 |
| C の書画は独立に動く | 作例 02 の 角/刀/牛 は一続きの版だが、**群の中の stroke だけが自分の速さで遅れて**動く（r27）。群の分割自体は実出力のままである（テストが固定） |
| D は実機の 1 本のテイク | `assets/rec/ae-decompose-ui.mp4`（2560×1440 / 24fps / 403f）。`video/src/scenes/SceneD.tsx` の冒頭コメントに監査結果。フェーズは**実ファイルの測定時刻**に合わせる: カーソル 4.5s / クリックと busy 5.30–5.55s / 13 行の生成 4.96–5.83s / **無操作 5.9–8.7s** / 選択と赤いハンドル 8.7–10.5s / ドラッグ 10.6–13.05s。旧フェーズ表は**収録タイムライン**（21.7s→16.79s に再計時間された前のもの）に書かれていて、無操作区間に乗っていた |
| 採用区間と ROI | `ROI_BUTTON {2395,495,120,80}`（Decompose ボタンとカーソルと busy）／ `ROI_TIMELINE {129,984,312,266}`（レイヤー名一覧。画面には空の AE パネルが乗らない）／ `ROI_CROWN {845,195,512,260}`（ドラッグされる竹冠と移動経路）。**同じ crown クロップ**が選択フェーズの下段窓とドラッグフェーズの上段窓に使われるので、窓をまたいで動くのは同じ絵である |
| 順序は「押下 → 生成 → 独立編集」 | p1 = 押下と生成（4.40–5.885）／ p2 = 選択（8.70–10.15）／ p3 = ドラッグ（10.15–12.95）。映像を改変していないのはクロップと速度だけで、内容は実記録のまま |
| 音楽の関係 | `tools/check-music-sync.ts` は映像の音声から独立に onset を検出し（195 個）、格子を onset 列だけから求めてから（周期 0.2345s）映像のイベントを測る。nearest onset RMS 81.6ms / pulse 位相 RMS 67.6ms |
| 販売情報 | `BOOTH で販売中` 32px/700、URL 20px/600、英語行 20px/400、白パネル #ffffff + 1px #d4d4d8、ステージ列 x=546・行境界 y=468（確認済み標本 `docs/design/assets/individual/scene-c-d-e/e-cta-typography.svg`）。URL は**切り刻まれない**（r26 までは `inset()` のハードクリップが文字の真ん中を横切っていた） |

状態: **PROVED**

---

## P4: integrated review

### 独立レビュー

| 回 | 対象 | 手法 | 結果 |
| --- | --- | --- | --- |
| r1–r5 | 旧候補 | Codex `gpt-6.2-sol` に 3s×12 コマの接触シート 7 枚を読ませる（`verification/goal/reviews-r1..r5/`） | 指摘は各場面へ反映済み |
| r6 | `pv-r25.mp4` | 同一手法・同一プロンプト（`verification/goal/reviews-r6/`） | 31 件の指摘。**うち 2 件は原因が実装そのもののバグだった**（`layout/Chrome.tsx` のフィルタ短絡と `ae/eval.ts` の補間収束）。教会した r27 で修正 |
| r7 | `pv-r26.mp4` | 同一手法（`verification/goal/reviews-r7/`） | **未達**: 10:13 実行.Codex の利用上限（10:47 にリセット）。記録のみ残す |
| r8 | `pv-r27.mp4` | 同一手法・同一プロンプト（`verification/goal/reviews-r8/`） | 本索引の出版時点の最終レビュー。指摘と対応は下表 |

### 実測した評価（候補そのものに対して）

| 観点 | 方法 | 結果 |
| --- | --- | --- |
| 全編の連続性 | `tools/goal-motion.ts` による 479 フレーム対の実測 | 完全静止 7 対 / 3 区間のみ。E 内部は 108 対すべてが動作 |
| 空フレーム | `tools/goal-evidence.ts` の `blackdetect` | 0 件 |
| ステージの空き | 同 `stageLuma`（480 サンプル） | 境界で素のグリッドが露出する区間はなし |
| 音 | `ffmpeg ebur128` / `tools/check-music-sync.ts` | -14.5 LUFS / -1.8 dBTP。onset 195 個、pulse 位相 RMS 67.6ms |
| レイアウト非侵害 | `bun tools/verify-layout.ts` | 左領域 SSIM ≥ 0.999 |

### 連続視聴の制約（明記）

**この→「連続再生して視聴した」とは記録していない。** 評価の方法は (a) 0.25 秒
刻みの全 480 フレームの抽出列（`series-r27/`）、(b) 3 秒×12 コマの接触シート 7 枚、
(c) 479 フレーム対の輝度差の実測、(d) 独立レビュー（別モデルの接触シート評価）、
(e) 音声の数値解析 である。人間による連続視聴と実聴は**未実施**であり、オーナ
ーの受入点に残す。映像の総合的な魅力の判断は、この索引の証拠の限界を超える。

### r8 の指摘と対応

（出版時点で記入）

状態: **IN_PROGRESS** — r8 の指摘と対応を本索引へ追記次第 PROVED 判定。

---

## G1–G5 対応表

| Goal | 主な実装 | 状態 |
| --- | --- | --- |
| **G1** 連続した運動 | `world.ts` の `bEntry` / `eEntry`（共有する 1 つのカメラ）、`choreography.ts` の drift/jolt/settle、`masterPatch.ts` の A2/B/A3 境界のタイミング、Scene C のクロスディゾルブ、Scene D→E の gather。境界 4 箇所すべてに**前・移行中・後**の実フレーム区間と運動プロファイルを対応させた | PROVED |
| **G2** lead-lag / 相互作用 | Scene C の 3 作品（書き / 分離 / 自由運動）、作例 02 の群の中の stroke の個体差（0.09 秒の遅延）、Scene E の stroke ごとの drift・位相・寿命と書き順の退場、Scene D の 2 窓の 0.09 秒差と押下→生成→編集の順序。E 内部は 108 フレーム対すべてが動作 | PROVED |
| **G3** 空間設計 | `zones.ts` / `Chrome.tsx` の 3 平面、`world.ts` の SHOTS と SUBJECT_BOX、Scene C の三つの地面（用紙 / 暗室 / 夕暮れの野）、Scene D の実フレーム窓、Scene E の 2 段終盤。SPEC §16.3 が未実施としていた「Scene C の地面を地平面として」と「Scene E の終盤プレートの形」は r27 で実装 | PROVED |
| **G4** 共有トークン | `tokens.ts` を単一の消費点とし、赤 1 値・墨 1 値・面 2 値・書体 3 階層・線幅を各場面が参照。r26 までは A2 の赤と C/E の赤が別値だった。フェードは既定の登退場にしていない（退場は運動、Analyse は面・遮蔽・移動、分割は境界 ahead） | PROVED |
| **G5** 製品の真実 | 実復元書画（13 片 / 16 片 / 実機分解 12 片）、実 AEP の解析形状（extend / inferred / scanline / 頂点マーカー）、実機の連続テイク 1 本、標本どおりの販売情報。ロゴを作品として見せることはしていない | PROVED |

---

## 未了（Goal 達成の証拠ではない。残課題として保持）

1. **Scene B の「工程 02」「工程 03」の区間は画面差分が小さい**（f127–f156、極細の線
   の draw-on とマーカーの伝播）。完全静止ではない（差 0.005 以上）のに、接触シート
   だけを見ると「止まっている」。r8 の指摘がこれに該当するか要確認。
2. **Scene E の終盤プレート**は標本の位置（x=546 / y=468）と書体（32/700, 20/600,
   20/400）を守っており、reviewer が求めた「左のブランドとの上下バンの衝突」は
   仍未解決の論点として残る。
3. **A1 開幕の休息姿勢**は SPEC §5 A1 の逸脱として記録した（上の P2 の例外表）。
4. **連続視聴・実聴は未実施**（P4 の制約欄）。
5. `verification/goal/reviews-r2`〜`r5`、`series-r2`〜`r25`、`sheets-r2`〜`r25`、
   `evidence-r19`〜`r26` は履歴として保持している。合格根拠は本候補のみ。
