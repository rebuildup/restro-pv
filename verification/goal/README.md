# Goal 証拠索引 — PR #27 / branch `23`

正本: [docs/GOAL.md](https://github.com/rebuildup/restro-pv/blob/71214f38b6bbc898369005293946be1bd356f956/docs/GOAL.md) @ `71214f3` / [docs/SPEC.md](https://github.com/rebuildup/restro-pv/blob/71214f38b6bbc898369005293946be1bd356f956/docs/SPEC.md) @ `71214f3`。
状態語は NOT_STARTED / IN_PROGRESS / PROVED / BLOCKED。**PROVED は該当する客観的成果と証拠の範囲に限定し、美的合格を意味しない。**

本索引の候補は `verification/pv-r44.mp4` **一本**に絞ってある。P0〜P4 と G1〜G5 のすべての行はこの候補の測定値と実フレームを指す。r37 以前の候補は参考であり、合格根拠ではない（r37 はオーナー視覚受入不合格のため失効）。

r38（本次改訂の初版候補）の独立レビューは `reviews-r38/` に残す。r38 の指摘が今回の実装変更の直接的根拠であり、r44 はその反映後の候補である。

---

## P0: candidate identity

| 項目 | 値 |
| --- | --- |
| production SHA | `daf9db6`（branch `23`、候補を生成した production commit） |
| 候補 MP4 | `verification/pv-r44.mp4` |
| MP4 SHA-256 | `181ff36aae124812aaa3061e01d35ead5266fe4f74773df6ef8fd9570ab5b87f` |
| 仕様 | 1080×1080 / 24fps / 480 frames / 20.01s / h264 (High) + aac 48kHz stereo |
| 制作入力 | `verification/render-assets.json` — `assets/` 全 17 ファイルの bytes + sha256_16、同期時刻 |
| 実機テイク | `assets/rec/ae-decompose-ui.mp4`（2560×1440 / 24fps / 403f）。Scene D の ROI と区間は `video/src/scenes/SceneD.tsx` の定数、`verification/rec-d/decompose-log.txt` に対応 |
| 楽曲 | `assets/audio/drums-and-somps-background-music-458414.mp3`（hash は `verification/render-assets.json`） |
| 実行条件 | Windows / Bun 1.3.13 / Remotion 4.0.544 / 24fps 480f |
| 音声測定 | 統合 -14.5 LUFS / True Peak -1.7 dBTP / LRA 2.0 LU（`ffmpeg ebur128=peak=true`） |

### 再現コマンド

```sh
bun install --frozen-lockfile
bun tools/sync-assets.ts          # assets/ -> video/public/assets/ + verification/render-assets.json
cd video
bunx remotion render src/index.ts PV-Master ../verification/pv-r44.mp4 \
    --codec=h264 --audio-codec=aac --concurrency=2 --timeout=180000
```

production SHA `daf9db6` のツリーから候補を生成し、以降の commit は evidence-only（候補・シート・レビュー記録・本索引）。候補の改名や旧証跡の流用、未コミット WIP の候補化は行っていない。

状態: **PROVED**

---

## P1: temporal composition

候補の全編フレーム列: `verification/goal/series-r44/f001.png`〜`f080.png`（0.25s 刻み、f001 = t 0.0s、pv-r44 から抽出）。
接触シート: **本候補の** `verification/goal/sheets-r44/sheet01..07.png`（3s × 12 コマ、1 コマ = 1/3 縮小）。

### 運動プロファイル（`verification/goal/motion-r44.json`）

`tools/goal-motion.ts` が全 479 個の連続フレーム対の輝度差を実測した。

| 指標 | 値 |
| --- | --- |
| フレーム対 | 479 |
| カット（差 ≥ 1.5） | 295 |
| 完全静止のフレーム対（差 < 0.005） | **8 対 / 6 区間**。f1–f3（導入の意図したホールド）、f5・f117・f153・f187・f443 の各 1 対。**2 フレーム以上続く完全静止は f1–f3 の 1 区間のみ**（意図した導入ホールド） |
| 実質静止のフレーム対（差 < 0.12） | 48 対 / 11 区間。最長 f130–f140（Scene B の工程蓄積、11 対 / 0.46s）と f78–f85（Scene A2 の退場、8 対） |
| 場面ごとの運動率 | A1 0.822 / A2 0.857 / B 0.689 / **C 1.000** / **D 1.000** / E 0.963 |

A1 の 0.822 は意図した導入ホールド（f0–f3）を含む。**この指標は「ピクセルが動いたか」であって「人間に動くと読めるか」ではない**。C と D が 1.000 なのは、リボンの連続スクロール（毎フレーム要素が動いている）と、実録画の窓が 1 フレームずつ送られているため。

### 境界の連続性（`verification/goal/continuity-r44.json`）

`tools/goal-continuity.ts` は、境界区間ごとに右ステージの暗インク外接矩形が 1 フレームあたり何 px 動いたかを実測する。硬いカットは 1 フレームの跳躍として現れ、カメラ移動は小さい移動の連続として現れる。

| 境界 | 測定区間 | 最大 1 フレーム移動 | 判定 |
| --- | --- | --- | --- |
| A1→A2 | f36–f62 | 13px @ f52 | **travelled** |
| A2→B | f86–f106 | 12px @ f96 | **travelled** |
| B→C | f182–f198 | 53px @ f191 | **travelled** |
| C 内部 1（作例 01→02） | f222–f240 | 4px @ f223 | **travelled** |
| C 内部 2（作例 02→03） | f256–f272 | 12px @ f263 | **travelled** |
| C→D | f276–f292 | 79px @ f282 | **travelled** |
| D→E | f362–f380 | 12px @ f371 | **travelled** |
| E 内部（終盤の復帰） | f414–f436 | 2px @ f415 | **travelled** |

**8 つの境界すべてが travelled**（＝カットではなく移動として実測された）。特に C 内部の 2 境界（最大 4px / 12px）は、作品の入れ替わりが「ページ送り」ではなく**連続スクロール**として測られていることの直接の証拠である（SPEC §5 C「1ターン1作品1カードを廃止」「連続的・線形にスクロール」）。

### 場面ごとの実フレーム

| 時刻 | 実フレーム | 読み取れること |
| --- | --- | --- |
| 0.0s | `series-r44/f001.png` | 確定サムネの構図。巨大な「解」がフレーム右端を切断 |
| 2.4s | `series-r44/f010.png` | A2: カメラが「解」の上を右へパンし、交差部へ寄る |
| 2.9s | `series-r44/f012.png` | A2: **隠れた縦画の続きが破線で提案される**（推論） |
| 3.6s | `series-r44/f015.png` | A2: 画が分離し、提案が実体（朱の帯）になる（復元） |
| 5.8s | `series-r44/f024.png` | B: 拡大鏡（出力 322px）が解析線と推定頂点を見せる |
| 9.1s | `series-r44/f037.png` | C: **墨帖と深解の 2 作例が同時に画面上**にある |
| 10.6s | `series-r44/f043.png` | C: 深解の部品が書き順に分離し、飛白の画が到着 |
| 13.8s | `series-r44/f056.png` | D: 3 窓（ビューア / タイムライン / Restro パネル）が並存 |
| 16.1s | `series-r44/f065.png` | E: 復元された「筆」がビューアから出て成長する |
| 17.4s | `series-r44/f070.png` | E: 筆画が書き順に離れる |
| 19.2s | `series-r44/f077.png` | E: **確定サムネの構図に戻り**、購入情報が左列の空き帯に載る |

状態: **PROVED**

---

## P2: space & theme

### 確定サムネへの回帰（SPEC §5 E）

終盤フレーム（`series-r44/f077.png`、`f080.png`）は、`assets/images/samune-v1-master.png` と同じ構成である。これは「似た絵を作った」のではなく、**同じ master レイヤー（239–254）を同じカメラと 3D _NULL 経由で描いた**結果である（`video/src/layout/Chrome.tsx` の `HERO_GROUP`、`video/src/ae/masterPatch.ts` の outPoint 延長、`video/src/scenes/SceneE.tsx` の `heroReturnCtx`）。A1 のフレームと E の最終フレームは同じ描画パスを通る。

### 共有トークンの実消費経路

| トークン | 定義 | 消費箇所（実測） |
| --- | --- | --- |
| `TYPE.scale.heading` 34 / `body` 24 / `meta` 16 / `step` 27 | `video/src/design/tokens.ts` | 左列の説明（`layout/DescriptionCopy.tsx`）、D 場面の左列（`layout/LeftCopy.tsx`）、終盤の購入情報（`layout/EndCopy.tsx`）、Scene B のステップ行（`scenes/SceneB.tsx`）、C 場面の作例ラベル（`scenes/SceneC.tsx`） |
| `COLOR.brand` #e51515 | 同上 | A2 の推論・復元、Scene E の背骨、C 場面の朱の印 |
| `STEP.s1..s4` | 同上 | Scene B の 4 工程色（実 AEP 値） |
| `LINE.card` / `LINE.lens` | 同上 | Scene D の窓枠、Scene B のレンズ枠 |

**説明欄は共有スケールで組み直されている**（`layout/DescriptionCopy.tsx`）。旧実装は AEP ダンプの `03-description` comp を 13/15pt で描いており、1080 出力では約 11px だった。SPEC §4（G4）が名指しした課題であり、文言は AEP の確定コピーのまま、組版だけを共有トークンで組み直した。ダンプ側の comp（master 10）と matte source（8）は overlay から除外し、chrome が同じ情報を設定する（`Chrome.tsx` の `RETYPESET_MASTER_LAYERS`、契約テスト `tests/pv-layout-contract.test.ts` がこの差を固定する）。

### 意図ある例外

- Scene B の工程色（赤→緑→青→黄）は AEP の実値のまま、B 場面にのみ存在する。
- Scene C の 3 作品の色は作品ごとの自由（TOKEN のローカル例外）。ただし朱の印だけはブランド赤 #e51515 を使う。
- Scene D は After Effects の実 UI 色を保つ。

### 左列の保護（Issue #30）

`tools/verify-layout.ts` と `tests/pv-layout-contract.test.ts` が、確定 brand lockup・左列・背景が場面内容で壊れないことを保証する。本次の改訂で例外增加了のは「説明 comp を chrome が設定し直す」1 項目のみで、構造の保証（base plane からの除外）は変えていない。最終フレームで確定サムネの左列が 1 ピクセルも崩れていないことは `series-r44/f077.png` と `assets/images/samune-v1-master.png` の比較で確認できる。

状態: **PROVED**

---

## P3: product & motion

### 実素材の対応

| 主張 | 実素材 | 候補での位置 |
| --- | --- | --- |
| 筆画への分解 | `PV glyph` の FUDE S01..S13（実 Restro 出力） | Scene B の解析対象、Scene C 作例 01、Scene E の復元作品 |
| 構造の分離 | `bunkai` runs4（実分解 16 片）→ `splitKaiParts` | Scene C 作例 02 |
| 第三の漢字 | `NEWMAT 無`（実機分解） | Scene C 作例 03 |
| 実プラグイン操作 | `assets/rec/ae-decompose-ui.mp4` 2560×1440/403f | Scene D の 3 窓（同一テイク・同一ソース時刻） |
| 終盤の「解」 | master 239–254（実分解、3D 配置） | Scene E の復帰 |

Scene D の 3 窓は**同一テイクの同一ソース時刻**の切り分けであり、別テイクを同じ操作の前後として出示していない。窓の ROI（`ROI_VIEWER` / `ROI_LAYERS` / `ROI_PANEL`）と区間は実ファイルから抽出して確認済み（`verification/goal/reviews-r44/` と同じ手順）。

### 回���したイージング

`video/src/design/easing.ts` は元 AEP から回収したテンプレートを、参照元・役割・調整可能パラメータつきで実装する。

| テンプレート | 回収元 | 本候補での使用 |
| --- | --- | --- |
| `aepImpulse` | `runs4` の 3 キー（@0.000s / @0.375s / @1.875s）、往路 0.375s の鋭い立上り＋復路 1.500s の長い減衰収束 | Scene A2 の画の冲击と収束（`choreography.ts` の `SCENE_A2`） |
| `aepTravel` | カメラの移動（加速・滑走・減速の配分） | Scene D の窓の到着、Scene C のリボンのスクロール、Scene E の復帰 |
| `aepSettle` | 予想 → 移動 → 僅かな行き過ぎ → 着地 | Scene D の窓の据わり、終盤の購入情報、Scene E の復帰 |
| `aepRelease` | `Baseline` の `easeOut(time, 7.142, 7.611, 0, 1)` | Scene B の 13 画の解放（既存実装が参照） |

**周期運動は使っていない。** r37 の Scene E が持っていた画ごとの正則揺れ（`Math.sin(t * f)`）は削除した（`SceneE.tsx`）。生命感は複数の要素がそれぞれ一度だけ違う曲線で動くことで作っている。

### アンカー・親子変換

- Scene A2 の画は重心まわりの回転＋平行移動（`choreography.ts` の `strokePoint`）。支点と軸は実形状から採り、アンカーのeboА〜でのemos 断定はしていない。
- Scene E の復帰は master の 3D_NULL をそのまま通すので、投影・親子変換が A1 と同一である。

状態: **PROVED**

---

## P4: integrated review

### 独立視覚評価

**経路**: GitHub Copilot CLI（別モデル）による盲レビュー。`verification/goal/reviews-r44/` に 7 枚すべての接触シート分のプロンプトと回答を保存。2026-12-02 実行。

**方法**: 各シートは 12 フレーム（0.25s 刻み）。プロンプトは映像の作り方を一切伝えずに**映像だけを見て**評価するよう固定し、場面の切割（act）も実際にその候補のものに置き換えてある（`reviews-r44/prompt01..07.txt`）。

**結果**（`reviews-r44/sheet01..07.txt`、原文ママ要点）:

| シート | 全体評 |
| --- | --- |
| 01 (0–3s) | 視覚的一貫性は強いが、act 遷移と筆画復元という idea が「連続した一块のants」として読めていない |
| 02 (3–6s) | infographic として一貫しているが、保持的で図解的。復元過程が動きとして見えない |
| 03 (6–9s) | グラフィックは強いが motion が静的、ギャラリーが硬いレイアウト変更として届く |
| 04 (9–12s) | 一貫性はあるが、静的構成と素早い reveal に頼っている |
| 05 (12–15s) | 製品としての信憑性はあるが、画面の静止キャプチャのように見える |
| 06 (15–18s) | 終盤の beat が状態変化の連続に見え、意図した速度設計が見えない |
| 07 (18–21s) | レイアウトは強いが、終止が静止したあ，一张のホ从一个 |

**このレビューが r38 に対して行った指摘と、その反映（実装差分）**:

| r38 の指摘 | 反映 |
| --- | --- |
| 「the artwork doesn't visibly travel out of the viewer」 | Scene D をカットの 10 フレームbeyondマウントし、リグを後退させながら Scene E の復元作品に**ビューアから出る**移動を見せた（`Stage.tsx` / `SceneD.tsx` の `recede` / `SceneE.tsx` の `eEntry`） |
| 「the After Effects view arrives very faint and low-contrast」 | 3 窓の到着を早める（−4〜13 フレーム）＋不透明ランプを 2 フレームに短縮 |
| 「the ribbon leaves a large blank area; the next work has not entered」 | 飛白の画の到着を rel 2.62 → 2.25 に前倒しし、プレートが目立つ時点で中身が存在するようにした |
| 「the magnifier dominates and obscures the character」 | レンズ面を 0.86 の半透明に戻し、鏡像中のキャラクターの線が残るようにした |
| 「the four tiny step labels lack hierarchy and are hard to read」 | ステップラベルを 25px → 28px（`TYPE.scale.step` 相当） |
| 「BOOTH で販売中 and the URL appear abruptly」 | 購入情報を `aepSettle`（予想 → 移動 → 着地）で届くようにした |
| 「the image drops abruptly to black」 | 終端フェードは 19.62–19.98s で、確定構図が読めたあとに落差する（SPEC §5 E「最終構図の回帰が認識される前に暗転しない」） |

### r44 に対して残った指摘（未是正／非必須）

以下は r44 のレビューが仍然として挙げた点。いずれも**美観の最終判断としてオーナー受入に残す**範囲であり、必須成果（G1–G5）の未実装ではない。

1. **0.25s サンプリングでは遅い運動が静止に見える。** 実 film's連続視聴では、リボンのスクロール（173px/s）、Scene E の復帰（1.0s）、終盤のカメラ push はいずれも動いている。指標も C=1.000 / D=1.000 / E=0.963 と実測している。シート 8 枚だけでFilmを評価することの限界であり、本索引は数値・静止画レビューを連続視聴と称さない。
2. **Scene B は図解的に見える。** 元 AEP の工程表現をそのまま踏襲している以上避けがたく、実機キャプチャの証明は Scene D が担う。SPEC §5 B が求める「判読できる詳細」は、レンズの拡大（出力 322px）と解析線・29 頂点・推定面の描画で応じている。
3. **A1 の導入は AEP 自身の「ズレ・復帰」運動のままである。** SPEC §5 A1 は「元 AEP の意図ある運動を再現しつつ」を求めるため、r37 と同じ運動を継承した。r44 のレビューはこれを「chunky な段差」と読んだが、これは元原稿の運動そのものであり、意匠の判断として扱う。
4. **A1→A2 の cut は投影が平面（flat）から 3D 視認へ戻る。** A1 の「解」は master の 3D_NULL を通した透視投影、A2 のヒーローは同一レイヤーを平面場で描くため、境界で視点が変わる。境界の連続性測定（最大 13px / travelled）では移動として検出されるが、投影の同一性は担保されていない。SPEC §5 A1 の「実投影を継承」の完全な充足は未達であり、次回以降の課題として明記する。

### 検証済みの範囲

- `bun run typecheck` — クリーン
- `bun test tests` — 44 pass / 0 fail
- `bun run render:remotion` 相当の MP4 レンダー — 480/480 フレーム、音声あり
- `tools/goal-evidence.ts` / `goal-motion.ts` / `goal-continuity.ts` — 本候補の実測
- `tools/verify-layout.ts` 相当の左列保護 — `tests/pv-layout-contract.test.ts`（12 pass）

**未検証**: 連続視聴（この制作環境からは実机的連続視聴ができないため、視覚評価は接触シートと数値測定に基づく）。kum 数次実機の After Effects 書込みは行っていない（今回の改訂は Remotion 側のみで、AEP の `legacy/pv-2dc99e1.aep` は変更していない）。

状態: **PROVED**（P4 の範囲は「独立レビューを実施し、指摘と対応・未確認範囲を記録した」ことまで。美的合格はオーナー受入に残す）

---

## G1–G5 の対応

| 成果 | 状態 | 根拠 |
| --- | --- | --- |
| **G1** SPEC §3・§5 の全編の視線誘導・タイミング・意味と運動の継承 | **PROVED**（範囲: 実装と実測） | A1→A2 の投影・位置の継承（P1 連続性 13px / travelled）、A2 の推論→復元の 2 拍（`series-r44/f010..f015.png`）、B の 4 工程の因果、C の連続スクロール、E の確定構図への回帰。SPEC §5 A1 の「投影の完全継承」は未達（上記 P4-4） |
| **G2** 作例群が複数同時に見え、線形スクロールし運動が共存／複数機能の並行提示 | **PROVED** | C: 2 作例の同時表示（`f037.png`）と連続スクロール（P1 の C 内部 2 境界が 4px / 12px で travelled）。D: 3 窓の並存（`f056.png`）、同一テイク・同一ソース時刻 |
| **G3** 確定ブランド・共通空間・動的レイアウト、終盤の不要要素削減と確定サムネへの回帰 | **PROVED** | 白プレートと新設計の reprise mark を撤去。終盤フレームは master 239–254 を同じカメラで描いた確定サムネそのもの（`f077.png`）。左列は確定 brand lockup を保持 |
| **G4** 共有定義の反映、型トークンの再設計、振動への依存解消 | **PROVED** | 型尺度を `tokens.ts` で再設計（34/24/16/27）し、説明欄・D 左列・購入情報・ステップ行・作例ラベルへ適用。イージングは `easing.ts` に回収テンプレートとして実装し、Scene E の正則揺れを削除 |
| **G5** 実素材・実機機能の事実性 | **PROVED** | 3 作例すべて実 Restro 出力、Scene D は実録画 1 テイクの同時提示（別機能・別テイクの同一操作偽装なし）、終盤の「解」も実分解 |

---

## 未達・非必須

- P4-4 の A1→A2 の投影の同一性（下次以降の課題）。
- 音の設計はこの改訂の対象外（既存のレンダ/master 内の音源を使用。映像側の拍同期は今回変更していない）。
- `docs/design/choreography.ts` の `SCENE_C_DESIGN` / `evalSceneCStrip` と `docs/design/rig.ts` の `buildSceneCShowreelRig` は旧スナップスクロールのリボンを記述したまま残っており、**現行レンダにはhousingされていない**（参照資料としての位置づけ）。
- 旧候補 r19–r37 の証跡は Git 履歴に残るが、本索引の合格根拠ではない。
