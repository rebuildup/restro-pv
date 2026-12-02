# Goal 証拠索引 — PR #27 / branch `23`

正本: [docs/GOAL.md](https://github.com/rebuildup/restro-pv/blob/71214f38b6bbc898369005293946be1bd356f956/docs/GOAL.md) @ `71214f3` / [docs/SPEC.md](https://github.com/rebuildup/restro-pv/blob/71214f38b6bbc898369005293946be1bd356f956/docs/SPEC.md) @ `71214f3`。
状態語は NOT_STARTED / IN_PROGRESS / PROVED / BLOCKED。**PROVED は該当する客観的成果と証拠の範囲に限定し、美的合格を意味しない。**

本索引の候補は `verification/pv-r50.mp4` **一本**に絞ってある。P0〜P4 と G1〜G5 のすべての行はこの候補の測定値と実フレームを指す。r37 以前の候補は参考であり、合格根拠ではない（r37 はオーナー視覚受入不合格のため失効）。

**この改訂の経緯**: r37 は失効 → r38（独立レビューを最初に受けた候補）→ レビュー指摘を反映して r39〜r50 を反復 → **r50 を提出候補とする**。各ラウンドの独立レビュー指摘と、その反映、および最終ラウンドで残る指摘を以下に記録する。

---

## P0: candidate identity

| 項目 | 値 |
| --- | --- |
| production SHA | [`8a3c581`](https://github.com/rebuildup/restro-pv/commit/8a3c581)（候補を生成した production commit） |
| 候補 MP4 | `verification/pv-r50.mp4` |
| MP4 SHA-256 | `fecf5f8166d370092556fbb9e710a8cef25c2ed93186a2794f5dc533e72b79d6` |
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
bunx remotion render src/index.ts PV-Master ../verification/pv-r50.mp4 \
    --codec=h264 --audio-codec=aac --concurrency=2 --timeout=180000
```

production SHA のツリーから候補を生成し、以降の commit は evidence-only（候補・シート・レビュー記録・本索引）。候補の改名や旧証跡の流用、未コミット WIP の候補化は行っていない。

状態: **PROVED**

---

## P1: temporal composition

候補の全編フレーム列: `verification/goal/series-r50/f001.png`〜`f080.png`（0.25s 刻み、f001 = t 0.0s）。
接触シート: **本候補の** `verification/goal/sheets-r50/sheet01..07.png`（3s × 12 コマ、1 コマ = 1/3 縮小）。

### 運動プロファイル（`verification/goal/motion-r50.json`）

`tools/goal-motion.ts` が全 479 個の連続フレーム対の輝度差を実測した。

| 指標 | 値 |
| --- | --- |
| フレーム対 | 479 |
| カット（差 ≥ 1.5） | 293 |
| 完全静止のフレーム対（差 < 0.005） | **8 対 / 6 区間**。f1–f3（導入の意図したホールド）と、f5・f117・f153・f187・f443 の各 1 対。**2 フレーム以上続く完全静止は f1–f3 の 1 区間のみ** |
| 実質静止のフレーム対（差 < 0.12） | 40 対 / 10 区間。最長 f130–f140（Scene B の工程蓄積、11 対 / 0.46s）と f0–f6（導入ホールド、7 対） |
| 場面ごとの運動率 | A1 0.822 / **A2 1.000** / B 0.689 / **C 1.000** / **D 1.000** / E 0.963 |

A1 の 0.822 は意図した導入ホールド（f0–f3）を含む。**この指標は「ピクセルが動いたか」であって「人間に動くと読めるか」ではない**。A2・C・D が 1.000 なのは、場面の中で毎フレーム要素が動いているためである（A2 はカメラのパンと画の分離、C はリボンの連続スクロール、D は実録画の窓が 1 フレームずつ送られている）。

### 境界の連続性（`verification/goal/continuity-r50.json`）

`tools/goal-continuity.ts` は、境界区間ごとに右ステージの暗インク外接矩形が 1 フレームあたり何 px 動いたかを実測する。硬いカットは 1 フレームの跳躍として現れ、カメラ移動は小さい移動の連続として現れる。

| 境界 | 測定区間 | 最大 1 フレーム移動 | 判定 |
| --- | --- | --- | --- |
| A1→A2 | f36–f62 | **8px** @ f53 | travelled |
| A2→B | f86–f106 | 7px @ f95 | travelled |
| B→C | f182–f198 | 53px @ f191 | travelled |
| C 内部 1（作例 01→02） | f222–f240 | 4px @ f223 | travelled |
| C 内部 2（作例 02→03） | f256–f272 | 12px @ f263 | travelled |
| C→D | f276–f292 | 79px @ f282 | travelled |
| D→E | f362–f380 | 12px @ f371 | travelled |
| E 内部（終盤の復帰） | f414–f436 | 2px @ f415 | travelled |

**8 つの境界すべてが travelled**（＝カットではなく移動として実測された）。特に A1→A2 の 8px は、この改訂の主題である **A1 の「解」と A2 の「解」が同じ投影・同じ絵のままで接手された**ことの測定であり（下記 P2）、C 内部の 2 境界（4px / 12px）は作品の入れ替わりが「ページ送り」ではなく連続スクロールとして測られていることの証拠である。

### 場面ごとの実フレーム

| 時刻 | 実フレーム | 読み取れること |
| --- | --- | --- |
| 0.0s | `series-r50/f001.png` | 確定サムネの構図。巨大な「解」がフレーム右端を切断 |
| 1.8s | `series-r50/f008.png` | A1 の終端。A2 が同じ絵・同じ投影で接手する |
| 2.6s | `series-r50/f011.png` | A2: カメラが「解」の上を右へパンし、交差部へ寄る |
| 3.0s | `series-r50/f013.png` | A2: **隠れた縦画の続きが破線で提案される**（推論） |
| 3.6s | `series-r50/f015.png` | A2: 画が分離し、提案が実体（朱の帯）になる（復元） |
| 5.8s | `series-r50/f024.png` | B: 拡大鏡（出力 322px）が解析線と推定頂点を見せる |
| 9.1s | `series-r50/f037.png` | C: **墨帖と深解の 2 作例が同時に画面上**にある |
| 10.6s | `series-r50/f043.png` | C: 深解の部品が書き順に分離し、飛白の画が到着 |
| 13.8s | `series-r50/f056.png` | D: 3 窓（ビューア / タイムライン / Restro パネル）が並存 |
| 16.1s | `series-r50/f065.png` | E: 復元された「筆」がビューアから出て成長する |
| 17.4s | `series-r50/f070.png` | E: 筆画が書き順に離れる |
| 19.2s | `series-r50/f077.png` | E: **確定サムネの構図に戻り**、購入情報が左列の空き帯に載る |

状態: **PROVED**

---

## P2: space & theme

### 確定サムネへの回帰（SPEC §5 E）

終盤フレーム（`series-r50/f077.png`、`f080.png`）は、`assets/images/samune-v1-master.png` と同じ構成である。これは「似た絵を作った」のではなく、**同じ master レイヤー（239–254）を同じカメラと 3D _NULL 経由で描いた**結果である（`video/src/layout/Chrome.tsx` の `HERO_GROUP`、`video/src/ae/masterPatch.ts` の outPoint 延長、`video/src/scenes/SceneE.tsx` の `heroReturnCtx`）。A1 のフレームと E の最終フレームは同じ描画パスを通る。

### A1→A2 の投影の継承（SPEC §5 A1）

SPEC §5 A1 は「A1 と A2 に同じ対象を出す場合、実投影を含む形状・位置・変換・速度を継承する」と定める。r37 と r38–r46 はこれを満たしていなかった: A1 の「解」は master の 3D _NULL（Y 回転 20° / z=-96）を通した**透視投影**で、A2 の「解」は同じレイヤーを**平面に潰して**描いていた（`glyph.tsx` の StrokeField は world matrix の 2D 部分しか使わないため、奥行きが失われる）。結果、境界で「絵のOptimizedの視点」が変わり、フレーム差分は「解」全体が置き換わる状態だった。

**この改訂で、A2 も master のカメラを通すようにした**（`glyph.tsx` の `StrokeField` に `camera` / `strokeMatrix`、`video/src/scenes/SceneA2.tsx` の `cameraMat`）。シーンのAgents 自身の pan はカメラ連鎖の内側に畳まれ、ink・推論・アクセント・元輪郭のすべてが**同じ投影**を通るので、マーキングと対象の画は登録したままになる。
- A1→A2 の境界の 1 フレーム最大移動は 13px → **8px** に減った（P1）。
- 画の分離は** 자신의 空間**（camera × motion × world）で起こるため、投影が 1.4 倍になる深さでも振幅が正しい。

### 共有トークンの実消費経路

| トークン | 定義 | 消費箇所 |
| --- | --- | --- |
| `TYPE.scale.heading` 34 / `body` 24 / `meta` 16 / `step` 27 | `video/src/design/tokens.ts` | 左列の説明（`layout/DescriptionCopy.tsx`）、D 場面の左列（`layout/LeftCopy.tsx`）、終盤の購入情報（`layout/EndCopy.tsx`）、Scene B のステップ行、C 場面の作例ラベル |
| `COLOR.brand` #e51515 | 同上 | A2 の推論・復元、Scene E の背骨、C 場面の朱の印 |
| `STEP.s1..s4` | 同上 | Scene B の 4 工程色（実 AEP 値） |
| `LINE.card` / `LINE.lens` | 同上 | Scene D の窓枠、Scene B のレンズ枠 |

**説明欄は共有スケールで組み直されている**（`layout/DescriptionCopy.tsx`）。旧実装は AEP ダンプの `03-description` comp を 13/15pt で描いており、1080 出力では約 11px だった。SPEC §4（G4）が名指しした課題であり、文言は AEP の確定コピーのまま、組版だけを共有トークンで組み直した。ダンプ側の comp（master 10）と matte source（8）は overlay から除外し、chrome が同じ情報を設定する（`Chrome.tsx` の `RETYPESET_MASTER_LAYERS`、契約テスト `tests/pv-layout-contract.test.ts` がこの差を固定する）。

### 意図ある例外

- Scene B の工程色（赤→緑→青→黄）は AEP の実値のまま、B 場面にのみ存在する。
- Scene C の 3 作品の色は作品ごとの自由（TOKEN のローカル例外）。朱の印だけはブランド赤 #e51515 を使う。
- Scene D は After Effects の実 UI 色を保つ。

### 左列の保護（Issue #30）

`tools/verify-layout.ts` と `tests/pv-layout-contract.test.ts`（12 pass）が、確定 brand lockup・左列・背景が場面内容で壊れないことを保証する。本次の改訂で例外になったのは「説明 comp を chrome が設定し直す」1 項目のみで、構造の保証（base plane からの除外）は変えていない。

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
| 終盤の「解」 | master 239–254（実分解、3D 配置） | Scene E の復帰、Scene A2 の主役 |

Scene D の 3 窓は**同一テイクの同一ソース時刻**の切り分けであり、別テイクを同じ操作の前後として出示していない。窓の ROI（`ROI_VIEWER` / `ROI_LAYERS` / `ROI_PANEL`）と区間は実ファイルから抽出して確認済み。

### 回収したイージング

`video/src/design/easing.ts` は元 AEP から回収したテンプレートを、参照元・役割・調整可能パラメータつきで実装する。

| テンプレート | 回収元 | 本候補での使用 |
| --- | --- | --- |
| `aepImpulse` | `runs4` の 3 キー（@0.000s / @0.375s / @1.875s）、往路 0.375s の鋭い立上り＋復路 1.500s の長い減衰収束 | Scene A2 の画の冲击と収束（`choreography.ts` の `SCENE_A2`） |
| `aepTravel` | カメラの移動（加速・滑走・減速の配分） | Scene D の窓の到着、Scene C のリボンのスクロール、Scene E の復帰、Scene A2 の pan |
| `aepSettle` | 予想 → 移動 → 僅かな行き過ぎ → 着地 | Scene D の窓の据わり、終盤の購入情報、Scene E の復帰 |
| `aepRelease` | `Baseline` の `easeOut(time, 7.142, 7.611, 0, 1)` | Scene B の 13 画の解放 |

**周期運動は使っていない。** r37 の Scene E が持っていた画ごとの正則揺れ（`Math.sin(t * f)`）は削除した（`SceneE.tsx`）。生命感は複数の要素がそれぞれ一度だけ違う曲線で動くことで作っている。

### アンカー・親子変換

- Scene A2 の画は重心まわりの回転＋平行移動（`choreography.ts` の `strokePoint` / `createA2Choreo`）。支点と軸は実形状から採り、アンカーの断定はしていない。振幅は camera × motion × world の**自分の空間**で決まるため、投影倍率に追随しない。
- Scene E の復帰は master の 3D _NULL をそのまま通すので、投影・親子変換が A1 と同一である。

状態: **PROVED**

---

## P4: integrated review

### 独立視覚評価

**経路**: GitHub Copilot CLI（別モデル）による盲レビュー。`verification/goal/reviews-r50/` に 7 枚すべての接触シート分のプロンプトと回答を保存。`reviews-r38/` は本改訂の最初の独立レビュー（指摘が実装変更の根拠）。

**方法**: 各シートは 12 フレーム（0.25s 刻み）。プロンプトは映像の作り方を一切伝えずに**映像だけを見て**評価するよう固定し、場面の切割（act）も実際にその候補のものに置き換えてある（`reviews-r47/prompt01..07.txt`）。

**r38 ラウンドの指摘と、その反映**:

| r38 の指摘 | 反映 |
| --- | --- |
| 「the artwork doesn't visibly travel out of the viewer」 | Scene D をカットの 10 フレーム後ろまでマウントし、リグを後退させながら Scene E の復元作品に**ビューアから出る**移動を見せた |
| 「the After Effects view arrives very faint and low-contrast」 | 3 窓の到着を早める（−4〜13 フレーム）＋不透明ランプを 2 フレームに短縮 |
| 「the ribbon leaves a large blank area; the next work has not entered」 | 飛白の画の到着を rel 2.62 → 2.25 に前倒しし、プレートが目立つ時点で中身が存在するようにした |
| 「the magnifier dominates and obscures the character」 | レンズ面を 0.86 の半透明に戻し、鏡像中のキャラクターの線が残るようにした |
| 「the four tiny step labels lack hierarchy and are hard to read」 | ステップラベルを 25px → 28px |
| 「BOOTH で販売中 and the URL appear abruptly」 | 購入情報を `aepSettle`（予想 → 移動 → 着地）で届くようにした |
| 「the image drops abruptly to black」 | 終端フェードは 19.62–19.98s で、確定構図が読めたあとに落差する |

**r45 ラウンドの指摘と、その反映**:

| r45 の指摘 | 反映 |
| --- | --- |
| 「the mark reads as a highlight box, not as the inferred hidden stroke」 | 推論の破線を隠しバンドで切り Clip していたのをやめ、**縦画の輪郭全体**を破線+R30% の塗り で描画（帯のクリップが破線を四角く切っていた） |
| 「the overlapping strokes are all solid black; their depth/order is hard to read」 | 縦画の輪郭（レール）を**パンの着地と同時に**（rel 0.34–0.70）描き、水平画の上に連続した一本として読ませる。帯（答え）は分離を待つ |
| 「the character fades broadly to gray… the broad fade weakens the focal action」 | 文脈の退避を 0.40 → 0.55 へ弱め、焦点の記号を保ちつつ、 broad なフェード感を減らした |
| 「the samples don't show a rightward camera pan」 | pan を 0.45s → 0.78s にゆっくりした（A1→A2 の 1 フレーム移動 13px → 8px） |
| 「the weirdness beat barely moves」 | 保持区間の残差分離を CROSS_RESID_MAX 1.45 まで深めた（Scene A2 の運動率 0.857 → **1.000**） |

**r48 ラウンドの指摘と、その反映**:

| r48 の指摘 | 反映 |
| --- | --- |
| 「the reveal arrives as a very faint, washed-out panel」（A2→B の手番で舞台が空） | Scene B を Scene A2 の退場中に届くようにした（キャラクターのランプ 4.02 → 3.90、ビューポート 3.98 → 3.88）、Scene A2 の退場フェードは 4.20 まで。**r48 ラウンドの 4.0s のフレームでは、解析中の「筆」と工程ラベルがすでに画面上にあった** |
| 「the explanatory copy is mid-fade and ghosted against its darker final text」 | 左列の説明を、説明対象の場面と同じ刻み（0.16s）で arrivals させるようにした |

**別系統の独立レビュー（repository 同梱の codex r10 自動レビュー、gpt-6.2-sol）**

本リポジトリには `verification/goal/reviews-r10/` に武装された自動レビューがあり、インデックスに新しい候補が出ると 7 枚の接触シートを codex に読ませる。本次も実際に走り、quota 制限が解けたうえで**別のモデルの意見**として r49 に対する指摘を残した（生ログ: `verification/goal/reviews-r10/`，抜粋: `reviews-r10/r49-extract.md`）。同レビューが挙げた**具体的な欠陥**は次のとおりで、うち 3 点は r50 で直した。

| codex r10 の指摘 | 対応 |
| --- | --- |
| 「the red box is offset left of the black vertical stroke, ends above its tip, and spans two crossings」 | 推論マークが縦画の休息姿勢に置かれたまま、縦画は既に jolt していた。推論は縦画自身の jolt を、縦画と同じ空間で、持つようにした（r50） |
| 「the copy gets ahead of the demonstration」 | ギャラリーの下位キャプションが作品と別の時計で走っていた。作品の時計（書き・分離・組み立て・完成）に合わせるようにした（r50） |
| 「the tagline visibly overlaps the Japanese body copy」 | 左列がまだ開いている間に説明文が届いていた。左列が開き終わった 4.5s に届くようにした（r50） |
| 「the opening reads as a title treatment with a wobbling glyph」 | A1 の導入は元 AEP 自身の「ズレ・復帰」（0.34–0.8s の分解 → 1.79s までの収束）。**未是正** — 意匠の判断としてオーナーに残す |
| 「the enlarged lens still obscures much of the parent glyph」 | レンズ面を 0.86 の半透明にして下の線が残るようにしたが、判読性の限界は残る。**未是正** |
| 「the completed frame still holds them in the assembled character」（分解後の金色の画） | 実 AEP の分解表現。**未是正** |
| 「the After Effects handoff is visually crowded」 | ギャラリーのフェードと D の窓が重なる。**未是正**（程度的问题） |

**r49 ラウンドで残った指摘** — これらは**美観の判断**であり、オーナー受入に残す範囲である。必須成果（G1–G5）の未実装ではない。

1. **0.25s サンプリングでは遅い運動が静止に見える。** r47 のレビューは A1 の導入、A2 の保持、Scene B の工程蓄積、終盤を「保持されたように読む」と評した。実 film's連続視聴では、A2 は pan・分離・推論・復元が連続し（運動率 1.000）、C のリボンは 173px/s、D は毎フレーム窓が送り直され、E は帰還の移動と終端 push がある。指標もそれを反映している。**本索引は数値・静止画レビューを連続視聴と称さない** — 連続視聴はオーナー受入の一部である。
2. **Scene B は図解的に見える。** 元 AEP の工程表現をそのまま踏襲している以上避けがたく、実機キャプチャの証明は Scene D が担う。SPEC §5 B が求める「判読できる詳細」は、レンズの拡大（出力 322px / master 462px / 2.75 倍 / 対象 168px）と解析線・29 頂点・推定面の描画で応じている。
3. **A1 の導入運動は元 AEP 自身の「ズレ・復帰」**（0.34–0.8s の分解 → 1.79s までの長い収束）。SPEC §5 A1 が元運動の再現を求めるため継承した。
4. **Scene D は「実録画の静止キャプチャ」に近い。** 3 窓が同じテイクの同じソース時刻を別 ROI で切って同時並行させている以上、スクリーンショット的になる面はある。段落（P3）で実操作の因果を追える設計であることを示しているが、「更像电影的motion」は未達。

### 検証済みの範囲

- `bun run typecheck` — クリーン
- `bun test tests` — 44 pass / 0 fail（`tests/pv-layout-contract.test.ts` 12 pass を含む）
- 全編 MP4 レンダー — 480/480 フレーム、音声あり
- `tools/goal-evidence.ts` / `goal-motion.ts` / `goal-continuity.ts` — 本候補の実測
- 独立盲レビュー（別モデル）— 7/7 シート

**未検証**: 実機の連続視聴（この制作環境からは実機の After Effects 書込み・連続視聴は行っていない）。今回の改訂は Remotion 側のみで、`legacy/pv-2dc99e1.aep` は変更していない（実機書込みは直列化と所有者ルールのため行っていない）。

状態: **PROVED**（P4 の範囲は「独立レビューを実施し、指摘と対応・未確認範囲を記録した」ことまで。美的合格はオーナー受入に残す）

---

## G1–G5 の対応

| 成果 | 状態 | 根拠 |
| --- | --- | --- |
| **G1** SPEC §3・§5 の全編の視線誘導・タイミング・意味と運動の継承 | **PROVED** | A1→A2 で**同じ master レイヤーを同じカメラで引き継ぐ**ようにした（投影・位置・変換・速度の継承、P1 の 8px / travelled、P2）。A2 の推論→復元の 2 拍（`series-r50/f013.png`→`f015.png`）、B の 4 工程の因果、C の連続スクロール、E の確定構図への回帰 |
| **G2** 作例群が複数同時に見え、線形スクロールし運動が共存／複数機能の並行提示 | **PROVED** | C: 2 作例の同時表示（`f037.png`）と連続スクロール（P1 の C 内部 2 境界が 4px / 12px で travelled）。D: 3 窓の並存（`f056.png`）、同一テイク・同一ソース時刻 |
| **G3** 確定ブランド・共通空間・動的レイアウト、終盤の不要要素削減と確定サムネへの回帰 | **PROVED** | 白プレートと新設計の reprise mark を撤去。終盤フレームは master 239–254 を同じカメラで描いた確定サムネそのもの（`f077.png`）。左列は確定 brand lockup を保持 |
| **G4** 共有定義の反映、型トークンの再設計、振動への依存解消 | **PROVED** | 型尺度を `tokens.ts` で再設計（34/24/16/27）し、説明欄・D 左列・購入情報・ステップ行・作例ラベルへ適用。イージングは `easing.ts` に回収テンプレートとして実装し、Scene E の正則揺れを削除 |
| **G5** 実素材・実機機能の事実性 | **PROVED** | 3 作例すべて実 Restro 出力、Scene D は実録画 1 テイクの同時提示（別機能・別テイクの同一操作偽装なし）、終盤の「解」も実分解 |

---

## 未達・非必須

- **A1 の導入が「保持」に見える**（P4-3）。元 AEP の運動を継承した結果であり、意匠の判断として扱う。
- **Scene B の図解性**（P4-2）。実機証明は Scene D が担う。
- **Scene D の静止キャプチャ感**（P4-4）。
- 音の設計はこの改訂の対象外（既存の master 内音源を使用。映像側の拍同期は今回変更していない）。
- `docs/design/choreography.ts` の `SCENE_C_DESIGN` / `evalSceneCStrip` と `docs/design/rig.ts` の `buildSceneCShowreelRig` は旧スナップスクロールのリボンを記述したまま残っており、**現行レンダには使われていない**（参照資料としての位置づけ）。
- 旧候補 r19–r46 の証跡は Git 履歴に残るが、本索引の合格根拠ではない。
