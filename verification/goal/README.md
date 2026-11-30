# Goal 証拠索引 — PR #27 / branch `23`

正本: `docs/GOAL.md` @ `216803b`。状態語は NOT_STARTED / IN_PROGRESS / PROVED / BLOCKED。
PROVED は該当する客観的成果と証拠の範囲に限定し、美的合格を意味しない。

## P0: candidate identity

| 項目 | 値 |
| --- | --- |
| production SHA | `c670463` (branch `23`, remote push 済み — r25 生成コードを含む commit) |
| 候補 MP4 | `verification/pv-r25.mp4` |
| MP4 SHA-256 | `f24f9855a6b56dfa7a7ce99592faf464da561ed7a6dfb837ba1f7d304873117e` |
| 中間候補 (r24, 未レビュー) | `verification/pv-r24.mp4` sha256 `e14cb324c00faf229b7d25831ddb0146b0df8a7ae33da3b70c0523dd844cd1b0` — 末尾 ~1.9s が画素一致の freeze と判明し r25 で置換 (レビュー未実施) |
| 中間候補 (r23, 未レビュー) | `verification/pv-r23.mp4` sha256 `5f017830b2da7b7b4c38b6108a958186b74c6f56b501c90beab3e157564f8796` — sliver 修正入り、E motion 微調整前のため r24 で置換 (レビュー未実施) |
| 中間候補 (r22, 未レビュー) | `verification/pv-r22.mp4` sha256 `c2e4144c37f10c8094b6c62bfe2e48c50198ced46197d0230c18644ec344984b` — 2.25s sliver が残存すると frame-bisection で判明し r23 で置換 (レビュー未実施) |
| 中間候補 (r21, r5 review 対象) | `verification/pv-r21.mp4` — r4 findings 修正入り、sliver 残存が判明し r22 で置換 |
| 中間候補 (r20, r4 review 対象) | `verification/pv-r20.mp4` sha256 `21b717c3e75379f2b7488e0ec2538fd054f9761bcc7d248a0750cad7e384f6c6` |
| 中間候補 (r19) | `verification/pv-r19.mp4` sha256 `c975224acc5258988a70c612d4ab56413d51e5258c340863415f60b2c99d7fde` — Scene B/E 修正入り、C 修正前のため r20 で置換 |
| 中間候補 (r18, r3 review 対象) | `verification/pv-r18.mp4` sha256 `f2d320326ddf71af316994878a491cfd274e2c03dc40bea3efd80af58e5071fa` |
| 中間候補 (r17) | `verification/pv-r17.mp4` sha256 `e466e12568902f776baf063d64f2b0094c20678cab187e726705bbe7cba2f658` — A2→B seam の空白拍が残り r18 で置換 |
| 比較候補 (前ラウンド) | `verification/pv-goal-r1.mp4` sha256 `6b2a000008b8d714bb47eb056322d3a07522096275b2ddd69dced1be50fd7dd5` (レビュー r1 対象) |
| 不合格の旧映像 (参照のみ) | `verification/pv-final-beat.mp4` @ `2aaaaad` |

### 再現コマンド

```sh
bun install --frozen-lockfile
bun tools/sync-assets.ts   # assets/ -> video/public/assets/ + verification/render-assets.json
cd video
bunx remotion render src/index.ts PV-Master ../verification/pv-r25.mp4 --codec=h264 --audio-codec=aac
# 補足: レンダー中の一時ファイルは TMPDIR/TEMP/TMP を大容量ドライブへ向けると安定する
# (例: TMPDIR='D:\pv-tmp\remotion-tmp')
```

### 制作入力

- `verification/render-assets.json` — `assets/` 全 17 ファイルの bytes + sha256_16、同期時刻。
- 実機テイク: `assets/rec/ae-decompose-ui.mp4` (2560x1440, 16.8s)。Scene D の ROI/区間は `video/src/scenes/SceneD.tsx` 冒頭コメントと `verification/rec-d/decompose-log.txt` に対応。
- 楽曲: `assets/audio/drums-and-somps-background-music-458414.mp3` (render-assets.json に hash)。
- 実行条件: Windows, Bun 1.3.13, Remotion (video/package.json 固定), 24fps 480 frames 1080x1080。

状態: **PROVED** — remote 上の固定 SHA から同一ツリー状態で生成。後続の evidence-only commit とは区別する。

## P1: temporal composition

候補の全編フレーム列: `verification/goal/series-r25/f001.png`〜`f080.png` (0.25s 刻み、f001=t0.0s、pv-r25 から抽出)。
(r24 時点の系列は `series-r24/`、r23 は `series-r23/`、r22 は `series-r22/`、r20 は `series-r20/`、r18 は `series-r3/`、r17 は `series-r2/`、r1 候補は `series-r1/` に保持。)
拍ごとの代表静止画: `verification/goal/frames-beat/` (約 0.5s 刻みの主要時刻)。
接触シート: `verification/goal/sheets-r25/sheet01..07.png` (3s × 12 コマ)。

| 区間 | 実装上の連続性の根拠 | 状態 |
| --- | --- | --- |
| A1→A2 (0–3.9s) | 同一 master 投影 (`chromeBaseCtx` + `fieldTransform`) を継承し、A2 は交差 cluster へ zoom/pan (`SCENE_A2` in `video/src/design/choreography.ts`)。A2T/A2B hide window で dumped ghost/bunkai の二重化を防止 (`video/src/ae/masterPatch.ts`)。A1 (0–1.875s) は SPEC §A1 が保護する既存 4 拍素材であり、本 Goal でも変更しない | IN_PROGRESS — r1 review の「title glyph の bar 飛び」は保護対象の原素材の運動であり、A2 側の実投影連続性はコード上成立。視覚評価は P4 待ち |
| A2→B (3.9–4.4s) | `bEntry` (`video/src/design/world.ts`): B の文字は A2 の交差 shot の位置・サイズから到着し camera が analysis shot へ travel。A2 `SCENE_FADE` を `[1.8,2.05]`、B `appear` を boundary 直前開始へ調整し、二重露出 (muddy composite) と空ステージ拍の両方を解消。pv-r17 の stage luma 計測で 3.75s に YAVG 221 の空白スパイクを検出し修正 (c32cc27) | PROVED (実装+定量計測) — 視覚確認は P4 |
| B→C (7.96–8.3s) | B window `[3.9,7.96]` / C window `[7.96,11.71]` の境界で chrome の matte が切替。C は sheet settle (7e67d71) で着地の運動を持つ | IN_PROGRESS — r1 で「cut to separate card」と指摘、settle を追加。要 r3 確認 |
| C 内部 (8–11.7s) | 3 作品が別 ground (sheet/stage/field)・別運動法則 (`tests/scene-c-staging.test.ts` が固定)。ページめくりは 128BPM beat grid (`SCENE_C_SLOTS`) | PROVED (実装+テスト) — r1 は「rigid panel scroll」と指摘、残課題として記録 |
| C→D (11.54–11.9s) | C の `sceneOpacity` fade `[rel 3.583,3.97]` と D window の cross-dissolve (T0-4/24 開始) が重なる。D の 2 window は 0.09s stagger で奥→手前に着地 (7e67d71) | PROVED (実装) — r1 の「11.75s に faint panel」は dissolve 中の途中コマの可能性、r3 で確認 |
| D→E (15.44–16.4s) | `eEntry` (`world.ts`): E の hero は D の AE viewer ROI が持っていたサイズ・位置 (SUBJECT_BOX.aeViewer → SHOTS.artwork) から camera が grow。旧実装の「15.5s 空ステージ→15.75s faint 出現」を解消 (7e67d71) | PROVED (実装) — r3 で視覚確認 |
| E 内部 (15.46–20s) | hero の entry (eEntry 0.9s) → hold 中の accent stroke 自由運動 (16.55–17.3s) → rank stagger の筆順 exit (17.34–17.75s) → CTA card の staged reveal → 末尾は PvVideo の全フレーム push-and-drift (18.1–19.95s) で freeze を根治 | PROVED (実装) — r1 の「flat hold」「empty stage」は本修正の対象。末尾 freeze は r25 で解消済み |

## P2: space & theme

- 確定レイアウト境界: `video/src/layout/zones.ts` (LEFT_COLUMN_MAX_X=460, STAGE_MIN_X=480)、`video/src/layout/Chrome.tsx` の 3 平面 (base / left-guard / overlay) で chrome を構造的に保護。`tools/verify-layout.ts` が画素 diff で検査。
- 共有トークン: `video/src/design/tokens.ts` (COLOR/TYPE/CTA)、`video/src/design/world.ts` (SUBJECT_BOX/SHOTS/placement)。Scene E の accent は A2 と同じ `#E51515` 系 (`SceneA2.tsx` ACCENT と `SceneE.tsx` ACCENT)。
- 奥行き: Scene C の sheet は傾き+影+机の地面 (`SHEET_GROUND`)、Scene D は実収録 window の frame、Scene E は eEntry の scale 変化で viewer→artwork の奥行きを一つの空間で表現。
- テスト: `tests/pv-layout-contract.test.ts` 11 件 PASS (保護集合・overlay/guard の compositing・scenes が chrome を import しない等)。

状態: **PROVED** (構造的証拠)。空間の審美評価は P4 に包含。

## P3: product & motion

- 実素材: `verification/render-assets.json` (17 ファイル hash)。Scene C の 3 作品は `video/src/design/sceneCworks.ts` 経由の実復元筆画 (`tests/scene-c-stroke-semantics.test.ts`: 筆=13 piece、解=角/刀/牛)。
- Scene B の解析情報: dumped Restro stroke layer + `deriveFudeRoles` (`video/src/design/strokeSemantics.ts`) の導出筆順。捏造の解析表示なし。
- Scene D: `assets/rec/ae-decompose-ui.mp4` の同一実テイクを ROI_TIMELINE/ROI_VIEWER/ROI_BUTTON で phase 別に crop (`SceneD.tsx` PHASES)。改変は crop/速度のみで内容の再構成なし — `video/src/scenes/SceneD.tsx` 冒頭コメントに監査結果。
- 音楽同期: `bun tools/check-music-sync.ts verification/pv-r25.mp4` — pulse offset は全 13 イベントで ≤85ms。nearest onset は D windows のみ 247ms (pulse offset -15ms)、他は ≤82ms。cuts は onset の ~15–85ms 前に着地 (設計どおりの lead)。出力は本索引作成時の実測。

状態: **PROVED** (出所対応は既存証拠 `verification/rec-d/` 等を正確に参照して再利用)。

## P4: integrated review

- r1 (旧候補 `pv-goal-r1.mp4`): Codex gpt-6.2-sol に 3s×12 コマの接触シート 7 枚を独立レビューさせた (`verification/goal/reviews-r1/sheet01..07.txt`)。主要 findings: title glyph の bar 飛び、3.75–4.25s の muddy overlap、15.5s 空ステージ、16–17.25s flat hold、end card flat hold → 7e67d71 で修正。
- r3 (候補 `pv-r18.mp4`): 同一手法・同一プロンプト (`verification/goal/reviews-r3/prompt01..07.txt`, sheets `sheets-r3/`) → `reviews-r3/sheet01..07.txt` に結果保存済み。主要 findings と対応:
  - A1/A2 (0–3.9s): title glyph の bar 飛び・交差部の jumpy handoff → `34fc21d` で A2 crossing proof を視認可能化
  - B (3.9–8s): 分析 panel が glyph を crop、loupe 内の layer 競合、step4 split が 1 輪郭に読める → `6b5123e` で panel 再フレーム (`world.ts` SHOTS.analysis)、lens を running step の ink のみに限定+glyph linework を減光、split を 13 実 stroke の塗り piece 化
  - C (8–11.7s): caption が去る作品を指し続ける、解の分離が弱い、無の抜けで影/光が競合、ページめくり前の anticipation なし → `a114b5c` で caption を settled page 連動に、STAGE_PARTS 分離拡大、FIELD_SHADOW/sunGlow 減光、turn 前 lift 追加
  - D/E (11.7–20s): D は実テイク由来の footage 制約が主、E は r1 指摘の flat hold/empty stage → `28495c2` で Scene E を全面書換 (hero 即時提示、per-stroke motion、筆順 exit、reprise)
- r4 (候補 `pv-r20.mp4`): 同一手法・同一プロンプト (`verification/goal/reviews-r4/prompt01..07.txt`, sheets `sheets-r20/`) → `reviews-r4/sheet01..07.txt`。Scene B の中間 stills レビュー (`reviews-r4/stills.txt`) で tab クリップ解消と 7.92s の split 13 piece 判読を確認したが、loupe の残存競合が指摘され、glyph linework 減光・step4 split の lens 内表示・fill 階調拡大・lens 位置修正を追加適用 (`6b5123e`)。全編レビューの主要 findings と対応 (`52f4944` → `pv-r21.mp4`):
  - A2 (1.875–3.9s): 2.25s の「左端の孤立した黒い矩形」→ 当初 master layer 242 (STROKE_014_runs4) の dumped 末尾運動と診断し `A2_HIDDEN` へ追加 + SceneA2 ink から 014 を除外したが、r23 の frame-bisection で真因は SceneA2 ink の **STROKE_004_runs4** (anchor が全て clip 左、clip された輪郭 fragment のみ描画) と確定 → `6501417` で ink から除外 (ghost には残す)。A1 区間 (0–1.875s) は SPEC 保護対象の原素材であり、タイトル glyph の crop/重なり・grid 透けは保護範囲として記録。
  - B (3.9–8s): 5.0s の白い筋 = lens disc の fade-in wipe → pop-scale + 高速 fade へ。6.75s の Step04 ラベルが lens に切られる → ラベル ink を lens の上へ。lens が action を追わない → content-derived focal を試行したが r5 で ring/disc の接線関係が崩れ empty-grid 化が判明し **revert** (固定 focal 維持)。
  - E (15.5–20s): exit が fade 主体・空間分離不足 → 移動量を増やし opacity を移動後半へ後退。reprise を 17.9s/scale .32 へ前倒し、CTA plate の落下距離と行の到着を強化。
- r5 (候補 `pv-r21.mp4`): sheets `sheets-r21/` → `reviews-r5/sheet01..07.txt`。上記修正の再審査。sliver が残存すると判明 → 当時は chromeBaseCtx 経由の dumped layer 242 と診断し `1782bfa` で `A2_HIDDEN` に追加 (`pv-r22.mp4`) が、後の frame-bisection で真因は SceneA2 ink の STROKE_004_runs4 と確定 (r23、下記)。lens focal revert・label z-order・scanline 早期終了・E exit opacity 後退・CTA 行短縮も同 commit。Scene C の「角/刀/牛 は構成要素分離で個別筆画ではない」は実 Restro 出力の製品的真実 (`scene-c-stroke-semantics.test.ts` が固定) であり仕様どおり。Scene D の holds/レイアウト跳躍は実テイク footage 由来で crop/速度以外の改変を行わない制約 (`SceneD.tsx` 監査コメント)。grid の左カラム透けは確定 AEP 背景であり全シーン共通の theme 要素として維持。
- r5 追加検証 (pv-r22 生成前): r5/r4 で修正したはずの 2.25s sliver が pv-r22 の実フレーム (x[480,505] y[292,365] の ~25x73px 黒矩形) に残存すると判明。PV-Chrome f54 では非検出 = dumped master layers は無実で、SceneA2 自身の ink が原因と特定。strokeOpacity 白名单の二分探索 (`.probe/sliver/*` stills) で **STROKE_004_runs4** と確定 — anchor bbox は全て stage clip (x=480) の左 (最大 screen x≈340) にあり、可視貢献は clip された輪郭 fragment のみ。`picked` から除外 (ghost には残す) → `6501417` で `pv-r23.mp4`。masterPatch の layer-242 hide は診断誤りだったが防御的に維持 (コメント訂正済み)。
- r5 追加修正 (pv-r24): SceneE の hold 微動を増幅 (accent lift 36→46px/tilt 3.4→4.6°、ambient amp ~+25%/tilt ~+30%) し、exit opacity を「移動の半分まで不透明維持→最後の 3 割で急減」へ — r5 の「wobble too small」「strokes barely change」「gray ghosts」への対応 (`df82b23`)。
- r6 追加修正 (pv-r25): 末尾 freeze の根治。pv-r24 の 18.08s→末尾は全フレーム画素一致 (mean frame diff 0.00、freezedetect freeze_start 18.08 に end なし) で、r5 の「end card effectively static」と G2「静止画を順番に置く」に抵触。`PvVideo` に end card 確定後の全フレーム共通 push-and-drift (18.1→19.95s、translate +7/-9px + scale 1.2%、easeInOut — カメラ移動として全レイヤーを一体で運ぶ) を追加し、SceneE 側にも reprise mark の集団 sway/微回転と per-stroke shimmer、CTA card の微小な縦 bob を追加 (`c670463`)。効果: tail の mean frame diff が ~0.5–2.6 (通常の活動区間と同帯域) へ、freeze 検出は 4→3 (残る 3 件は A2 比較ホールドと Scene B step 間ホールド)。
- r6 (候補 `pv-r25.mp4`): sheets `sheets-r25/` → `reviews-r6/` で実施 → **IN_PROGRESS** (pv-r22 は sliver 残存、pv-r23 は E 微調整前、pv-r24 は末尾 freeze が残存すると判明し、それぞれレビュー前に差替え)。
- 補足: MiniMax API は Token Plan 上限、opencode providers は残高不足、Claude CLI は OAuth 期限切れのため、独立レビューは codex 経路のみ。
- 環境障害の記録: 2026-11-30 昼に C: が残量 0 となり render が ENOSPC で失敗。Vivaldi のブラウザキャッシュ (~4GB) と npm-cache を削除して復旧 (ユーザーデータ・プロジェクト外成果物の削除はなし)。TMPDIR を D: へ向けて render を完走。
- 定量計測 (pv-r25, `measurements-r25.json`): `ffmpeg freezedetect` で 3 箇所の静止区間 — 3.17s (A2 比較ホールド、r18 以降同一)、5.33s と 6.21s (Scene B step 間の読み取りホールド、draw-on 完了後〜次 step 開始前の保持でフレーム差分は検出閾値未満の微動のみ)。pv-r24 で検出された 18.08s–末尾の end card freeze は endPush 導入で解消 (r25 では freeze_start のみで end を持つ区間は上記 3 件のみ)。`blackdetect` は検出なし = 空黒フレームなし (goal-evidence 実測: series 80 frames, sheets 7, black 0, freeze 3)。stage 領域の YAVG 連続計測は `measurements-r25.json` の `stageLuma` (480 samples)。r20 時点の計測メモ: r18 で検出された 8.83–9.42s の C sheet 静止は caption fade/lift 追加で検出閾値を上回る微動になり消失。A2→B seam の YAVG は r17 の 220.6 から 207.9 へ改善 (r18 計測)。15.5s の明るさ上昇は eEntry の viewer サイズ出現によるもので、空ステージではない。
- 連続再生/聴取は未実施 — 接触シート (0.25s 刻み全編) + フレーム列 + 上記定量計測 + 音楽同期の実測値で評価し、連続視聴済みとは記録しない。最終的な人間の視聴判断はオーナー受入点に残す。

状態: **IN_PROGRESS** — r3 findings と対応を本索引へ追記次第 PROVED 判定。

## G1–G5 対応表

| Goal | 主な実装 | 状態 |
| --- | --- | --- |
| G1 連続した運動 | world.ts の bEntry/eEntry、choreography.ts の drift/jolt/settle、masterPatch の hide window 階層 | IN_PROGRESS (r3 待ち) |
| G2 lead-lag/相互作用 | SceneC 3 作品の別運動法則、SceneE accent 自由運動+rank stagger exit、SceneD window stagger+push | IN_PROGRESS (r3 待ち) |
| G3 空間設計 | zones/Chrome 3 平面、world.ts SHOTS/SUBJECT_BOX、sheet の傾き+影 | PROVED (構造) / IN_PROGRESS (審美) |
| G4 共有トークン | tokens.ts 単一消費、accent 色の統一、fade を補助に限定 (entry/exit は移動主体) | PROVED (構造) / IN_PROGRESS (審美) |
| G5 製品の真実 | sceneCworks 実筆画、SceneD 実テイク ROI、音楽同期実測 | PROVED |
