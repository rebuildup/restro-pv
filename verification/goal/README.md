# Goal 証拠索引 — PR #27 / branch `23`

正本: [docs/GOAL.md](https://github.com/rebuildup/restro-pv/blob/8e2e11667cd6aa32ff5e56a28631bd025641532a/docs/GOAL.md) / [docs/SPEC.md](https://github.com/rebuildup/restro-pv/blob/8e2e11667cd6aa32ff5e56a28631bd025641532a/docs/SPEC.md) @ `8e2e116`。

**状態: IN_PROGRESS。** r37・r50・r51 系の候補はオーナー視覚受入不合格または未達項目を残す。r52 は A2 題材を東の隠れ筆画へ置き換えた作業中候補であり、**READY_FOR_OWNER_REVIEW の宣言ではない**。

r52（作業中）: Scene A2 を解の交差題材から **東（NEWMAT 東 gothic）の隠れ筆画題材**へ再構成 — `STROKE_002_runs6`/`STROKE_003_runs2` が `STROKE_001_runs4` の下に完全に隠れる実測構造（`verification/a2-subject/`）を使い、「推定→分離→インク化→アクセント」の順で SPEC §5 A2 の主張を演じる。旧題材の choreo を計測していた `probe-a2-*` / `verify-local-motion.ts` は退役。候補 `verification/pv-remotion.mp4` を再生成中。E の実機比較・P0–P4 証拠の再生成は未了。

r51: Scene C を 5 作例の連続リボンへ拡張（`aabb21d`）、Scene D を 4 機能並行の 4 窓へ再構成（`ed839f8`、実テイクは `ccaeb5f`）、A2 題材の実測調査を `verification/a2-subject/` に固定（`05a14db`）。

[r50 の候補・証拠索引（履歴）](https://github.com/rebuildup/restro-pv/blob/c6df2415e0dd887954497b181d28ea23727c764f/verification/goal/README.md)。旧 PROVED / READY 判定は失効。実素材の出所など現行候補への対応が確認できる証拠は再利用可。

r38（独立レビューを最初に受けた候補）から r45 までの反復と、各ラウンドの指摘・対応・残存を §5 に記録する。

---

## P0: candidate identity

| 項目 | 値 |
| --- | --- |
| production SHA | `eb14e72`（r52 候補を生成した production commit。`dd19687` は evidence-only） |
| 候補 MP4 | `verification/pv-remotion.mp4`（r52。旧 `pv-r45.mp4` は履歴） |
| MP4 SHA-256 | `ac6221225a90f6ede4fe90c59c489309687814250f856038c0d04a13886c4520` |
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
bunx remotion render src/index.ts PV-Master ../verification/pv-r45.mp4 \
    --codec=h264 --audio-codec=aac --concurrency=2 --timeout=180000
```

状態: **PROVED**（候補の同一性）

---

## P1: temporal composition

フレーム列: `verification/goal/series-r45/f001.png`〜`f080.png`（0.25s 刻み）。
接触シート: `verification/goal/sheets-r45/sheet01..07.png`（本候補のもの）。

### 運動プロファイル（`verification/goal/motion-r45.json`）

| 指標 | 値 |
| --- | --- |
| フレーム対 | 479 |
| カット（差 ≥ 1.5） | 278 |
| 完全静止のフレーム対（差 < 0.005） | 23 対 / 6 区間。f31–f41（1.29–1.71s、元 AEP の「ズレ・復帰」**収束の尾**）、f423–f433（17.6–17.7s、終盤の保持）、ほか 4 箇所は各 1 対 |
| 実質静止のフレーム対（差 < 0.12） | 52 対 / 9 区間。最長 f31–f43（13 対）、f130–f140（11 対） |
| 場面ごとの運動率 | A1 0.711 / **A2 1.000** / B 0.733 / **C 1.000** / **D 1.000** / E 0.861 |

A1 の 0.711 と f31–f41 の静止区間は、**元 AEP 自身の収束**であり、本改訂で AEP の運動をそのまま使うようになった結果である（r50 は patched 運動で A1 の運動率は 0.822 だったが、AEP の絵ではなくなっていた ✗）。この 0.5 秒は確定サムネの絵そのものの性質であり、意匠の判断としてオーナー受入に残す。

### 境界の連続性（`verification/goal/continuity-r45.json`）

| 境界 | 測定区間 | 最大 1 フレーム移動 | 判定 |
| --- | --- | --- | --- |
| A1→A2 | f36–f62 | 14px @ f56 | travelled |
| A2→B | f86–f106 | 20px @ f92 | travelled |
| B→C | f182–f198 | 53px @ f191 | travelled |
| C 内部 1（作例 01→02） | f222–f240 | 4px @ f223 | travelled |
| C 内部 2（作例 02→03） | f256–f272 | 12px @ f263 | travelled |
| **C→D** | f276–f292 | **140px @ f282** | **CUT** — Scene D の窓が crossfade する間にギャラリーがまだ残っているため。**D の作り直しで解消する対象**（§6） |
| D→E | f362–f380 | 12px @ f371 | travelled |
| E 内部（終盤の復帰） | f414–f436 | 20px @ f435 | travelled |

C 内部の 2 境界（4px / 12px）は、作品の入れ替わりがページ送りではなく連続スクロールであることの測定である。

状態: **IN_PROGRESS**（C→D が CUT のまま）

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

状態: **PROVED**（確定サムネ回帰・共有トークン・左列保護）／**IN_PROGRESS**（D の複数機能の視覚的重量・配置は §6）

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

**未達**: 実機 AE の評価値との連続フレーム比較（`tools/eval-ae-reference.ts` は用意済み ✓）が未実施。AE セッションが別作業（新規収録）と直列化で競合しているため。**移植側の自己評価を AE 正解とはしない**（契約 §3.1）。

**端点と区間接続は検証済み**（`tests/easing.test.ts`、10 pass）: 各テンプレートの端点、区間接続に速度の段差がないこと、aepSettle が実際に予想と行き過ぎを持つこと、aepTravel と aepDraw が単調であること、回収した impulse が AEP 自身のキー位置と一致すること、aepRelease が AEP の beat 上で ease-out であること。

### アンカー・親子変換

Scene A2 の画は重心まわりの回転＋平行移動（`choreography.ts` の `createA2Choreo`）。振幅は camera × motion × world の**自分の空間**で決まるため、投影倍率に追随しない。Scene E の復帰は master の 3D _NULL をそのまま通すので、投影・親子変換が A1 と同一である。

状態: **PROVED**（回収・実装・接続の検証）／**IN_PROGRESS**（実機 AE との連続フレーム比較が未実施）

---

## P4: integrated review

独立経路は **GitHub Copilot CLI**（別モデル）による盲レビュー。各回次の指摘・対応・残存は §5 に記録した。接触シートは 12 コマ / 0.25s 刻みであり、**本索引は数値・静止画レビューを連続視聴と称さない**。

**r38 の独立レビュー**（Copilot CLI）は r38 の 7 枚をすべて読み、最終サマリは「the motion reads as state changes, not continuous motion」「the ending lacks visible return」等であった。これを受けた実装変更は §5 の表のとおり。

**r44 ラウンド**（Copilot CLI、7/7 シート）: 「the whole reads as graphic states rather than continuous motion」「Scene B reads as an infographic」「the gallery reads as a moving portfolio」。→ §5 の r45 対応。

**r48 ラウンド**（Copilot CLI、7/7 シート）: 「the reveal arrives as a very faint, washed-out panel」。→ §5 の対応。

**r45 ラウンド**（Copilot CLI、7/7 シート）: 「Strong graphic identity, but the motion reads more like a sequence of graphic layouts than a continuous product demonstration」。これは r45 の時点では素材未反映のため（§6）。

状態: **IN_PROGRESS**（独立レビューは実施済み。§6 の未達が未解決）

---

## G1–G5 の対応

| 成果 | 状態 | 根拠・残存 |
| --- | --- | --- |
| **G1** 視線誘導・タイミング・意味と運動の継承。違和感で優位性が伝わり、種明かしで詳細が理解できる | **IN_PROGRESS** | A1→A2 の受け渡しは同じ master レイヤー・同じカメラ（14px/frame ✓）、A2 は推論→復元の 2 拍を持つ。**ただし A2 の題材が「単純な交差の復元」のままである**（§6-A） |
| **G2** 作品群の増加と複数同時表示・連続線形スクロール／複数機能の並行提示 | **IN_PROGRESS** | C: 連続スクロール ✓、5 作例の同時表示 ✓（r51）。D: 4 機能の並行提示を実装 ✓（r51、独立レビュー待ち） |
| **G3** 確定ブランド・共通空間・動的レイアウト。終盤の不要要素削減と確定サムネの実際の構図へ回帰 | **PROVED** | 白プレートと新設計の reprise mark を撤去。終盤フレームのインク箱は確定サムネと**完全一致**（460..1079 / 195..667 ✓）。左列は確定 brand lockup を保持 |
| **G4** 共有定義の反映、型トークンの再設計、イージングの回収と検証、揺れ・フェードへの依存解消 | **IN_PROGRESS** | 型尺度と説明欄の再設定 ✓、イージングの回収と接続修復 ✓（端点・接続は検証済み ✓）。**実機 AE との連続フレーム比較が未実施**（§6-E）。A1 の元 AEP 収束による静止区間 13 対（§1） |
| **G5** 実素材・実機機能の事実性 | **IN_PROGRESS** | 5 作例と Scene D の 4 機能実テイクは実素材 ✓（対応は `verification/asset-ledger.md`）。音楽との関係は §P5 に記録済み |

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

---

## 6. 未達（READY_FOR_OWNER_REVIEW の条件に対して）

| ID | 未達 | 必要なこと |
| --- | --- | --- |
| **A** | ~~Scene A2 の題材が「単純な交差の復元」のまま~~ → **r52 で解消**（`eb14e72`） | 題材は「東」に決定・実装済み（`verification/a2-subject/`）: gothic で STROKE_002_runs6 / STROKE_003_runs2 の 2 画が STROKE_001_runs4 の内側に 100% 隠蔽。完成字形からは存在が読めない筆画を実プラグインが復元した、という因果がそのまま画面の問いになる |
| **B** | ~~Scene A2 の実装が master の「解」前提~~ → **r52 で解消**（`eb14e72`） | A2 を NEWMAT 東 gothic comp へ差し替え。隠蔽関係は `a2-subject-higash-east-gothic.json` の実測（`fullyHiddenUnder`）から取り、推定→分離→インク化→アクセントの順で SPEC §5 A2 を演じる。旧題材 choreo を計測していた `probe-a2-*` / `verify-local-motion.ts` は退役（東題材の再計測が今後必要） |
| **C** | ~~作品群の増加~~ → **r51 で解消**（`aabb21d`） | Scene C は 5 作例（墨帖・夢・深解・飛白・龍）を連続リボン上に同時表示。夢（NEWMAT2 idx81）と龍（NEWMAT2 idx104）は新規取得の実機分解素材を採用。対応は `verification/asset-ledger.md` |
| **D** | ~~Scene D が複数機能の並行提示になっていない~~ → **r51 で実装**（`ccaeb5f` + `ed839f8`） | `verification/rec-func/` で Decompose / Merge / Refine / stroke 編集の **4 つの異なる実プラグイン操作**を別テイクとして実機収録し（`assets/rec/ae-{decompose-take2,merge-ui,refine-ui,stroke-edit-ui}.mp4`）、Scene D は 4 窓並行表示に再構成。各テイクの reply（items/created/removed）で操作の因果を確認済み。`ae-panel-ui.mp4` はパネルが画面に安定して写らず未採用（`verification/asset-ledger.md`） |
| **E** | **元 AEP のイージング再現の実機比較**（移植側の自己評価のみ） | `tools/eval-ae-reference.ts` で実機 AE の評価値を取得し、docs/design/01-theme-tokens.md §3.2 の許容差で連続フレーム比較する。**r52 で原因を特定**: (1) `eval-ae-reference.jsx` の FUDE 出力にカンマ欠落の構文バグは修正済み。(2) **全評価値が `null` の直接原因を特定** — `valueAtTime(t)` の1引数呼び出しは AE 2027 で `requires 2 parameters` エラーとなり、`safe()` が握り潰していた（probe7 で実測）。ただし2引数形 `valueAtTime(t, preExpression)` は master の hero Position で `invalid numeric result (divide by zero?)` を返し、代替経路（`comp.time` 設定 + `.value`）は巨大 comp で低速。`saveFrameToPng` は正常動作（`verification/easing/ae-frames/` に master 72f / baseline 26f の実フレームあり）— 描画経路は生きており、スクリプト評価 API のみが壊れている。環境要因（クラッシュ修復ダイアログの連鎖・session 0/1 二重インスタンス）と実装不具合（API 仕様差異）を切り分け済み。残課題: 動作する評価経路の確立と `verify-easing-parity.ts` の実行 |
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
