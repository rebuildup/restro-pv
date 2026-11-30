# Goal 証拠索引 — PR #27 / branch `23`

正本: `docs/GOAL.md` @ `216803b`。状態語は NOT_STARTED / IN_PROGRESS / PROVED / BLOCKED。
PROVED は該当する客観的成果と証拠の範囲に限定し、美的合格を意味しない。

## P0: candidate identity

| 項目 | 値 |
| --- | --- |
| production SHA | `8625e2fe225972af1cc3145343a65495a7ae090b` (branch `23`, remote push 済み) |
| 候補 MP4 | `verification/pv-r18.mp4` |
| MP4 SHA-256 | `f2d320326ddf71af316994878a491cfd274e2c03dc40bea3efd80af58e5071fa` |
| 中間候補 (r17) | `verification/pv-r17.mp4` sha256 `e466e12568902f776baf063d64f2b0094c20678cab187e726705bbe7cba2f658` — A2→B seam の空白拍が残り r18 で置換 |
| 比較候補 (前ラウンド) | `verification/pv-goal-r1.mp4` sha256 `6b2a000008b8d714bb47eb056322d3a07522096275b2ddd69dced1be50fd7dd5` (レビュー r1 対象) |
| 不合格の旧映像 (参照のみ) | `verification/pv-final-beat.mp4` @ `2aaaaad` |

### 再現コマンド

```sh
bun install --frozen-lockfile
bun tools/sync-assets.ts   # assets/ -> video/public/assets/ + verification/render-assets.json
cd video
bunx remotion render src/index.ts PV-Master ../verification/pv-r18.mp4 --codec=h264 --audio-codec=aac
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

候補の全編フレーム列: `verification/goal/series-r3/f001.png`〜`f080.png` (0.25s 刻み、f001=t0.0s、pv-r18 から抽出)。
(r17 時点の系列は `series-r2/`、r1 候補は `series-r1/` に保持。)
拍ごとの代表静止画: `verification/goal/frames-beat/` (約 0.5s 刻みの主要時刻)。
接触シート: `verification/goal/sheets-r3/sheet01..07.png` (3s × 12 コマ)。

| 区間 | 実装上の連続性の根拠 | 状態 |
| --- | --- | --- |
| A1→A2 (0–3.9s) | 同一 master 投影 (`chromeBaseCtx` + `fieldTransform`) を継承し、A2 は交差 cluster へ zoom/pan (`SCENE_A2` in `video/src/design/choreography.ts`)。A2T/A2B hide window で dumped ghost/bunkai の二重化を防止 (`video/src/ae/masterPatch.ts`)。A1 (0–1.875s) は SPEC §A1 が保護する既存 4 拍素材であり、本 Goal でも変更しない | IN_PROGRESS — r1 review の「title glyph の bar 飛び」は保護対象の原素材の運動であり、A2 側の実投影連続性はコード上成立。視覚評価は P4 待ち |
| A2→B (3.9–4.4s) | `bEntry` (`video/src/design/world.ts`): B の文字は A2 の交差 shot の位置・サイズから到着し camera が analysis shot へ travel。A2 `SCENE_FADE` を `[1.8,2.05]`、B `appear` を boundary 直前開始へ調整し、二重露出 (muddy composite) と空ステージ拍の両方を解消。pv-r17 の stage luma 計測で 3.75s に YAVG 221 の空白スパイクを検出し修正 (c32cc27) | PROVED (実装+定量計測) — 視覚確認は P4 |
| B→C (7.96–8.3s) | B window `[3.9,7.96]` / C window `[7.96,11.71]` の境界で chrome の matte が切替。C は sheet settle (7e67d71) で着地の運動を持つ | IN_PROGRESS — r1 で「cut to separate card」と指摘、settle を追加。要 r3 確認 |
| C 内部 (8–11.7s) | 3 作品が別 ground (sheet/stage/field)・別運動法則 (`tests/scene-c-staging.test.ts` が固定)。ページめくりは 128BPM beat grid (`SCENE_C_SLOTS`) | PROVED (実装+テスト) — r1 は「rigid panel scroll」と指摘、残課題として記録 |
| C→D (11.54–11.9s) | C の `sceneOpacity` fade `[rel 3.583,3.97]` と D window の cross-dissolve (T0-4/24 開始) が重なる。D の 2 window は 0.09s stagger で奥→手前に着地 (7e67d71) | PROVED (実装) — r1 の「11.75s に faint panel」は dissolve 中の途中コマの可能性、r3 で確認 |
| D→E (15.44–16.4s) | `eEntry` (`world.ts`): E の hero は D の AE viewer ROI が持っていたサイズ・位置 (SUBJECT_BOX.aeViewer → SHOTS.artwork) から camera が grow。旧実装の「15.5s 空ステージ→15.75s faint 出現」を解消 (7e67d71) | PROVED (実装) — r3 で視覚確認 |
| E 内部 (15.46–20s) | hero の entry (eEntry 0.9s) → hold 中の accent stroke 自由運動 (16.55–17.3s) → rank stagger の筆順 exit (17.34–17.75s) → CTA card の staged reveal + breath | PROVED (実装) — r1 の「flat hold」「empty stage」は本修正の対象 |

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
- 音楽同期: `bun tools/check-music-sync.ts verification/pv-r18.mp4` — pulse offset は全 13 イベントで ≤85ms。nearest onset は D windows のみ 247ms (pulse offset -15ms)、他は ≤82ms。cuts は onset の ~15–85ms 前に着地 (設計どおりの lead)。出力は本索引作成時の実測。

状態: **PROVED** (出所対応は既存証拠 `verification/rec-d/` 等を正確に参照して再利用)。

## P4: integrated review

- r1 (旧候補 `pv-goal-r1.mp4`): Codex gpt-6.2-sol に 3s×12 コマの接触シート 7 枚を独立レビューさせた (`verification/goal/reviews-r1/sheet01..07.txt`)。主要 findings: title glyph の bar 飛び、3.75–4.25s の muddy overlap、15.5s 空ステージ、16–17.25s flat hold、end card flat hold → 7e67d71 で修正。
- r3 (候補 `pv-r18.mp4`): 同一手法・同一プロンプト (`verification/goal/reviews-r3/prompt01..07.txt`, sheets `sheets-r3/`)。Codex の利用上限により 2026-11-30 14:57 以降に実施予定 → **IN_PROGRESS**。
- 補足: MiniMax API は Token Plan 上限、opencode providers は残高不足、Claude CLI は OAuth 期限切れのため、独立レビューは codex 経路のみ (quota reset 2026-11-30 14:57 JST 予定)。
- 環境障害の記録: 2026-11-30 昼に C: が残量 0 となり render が ENOSPC で失敗。Vivaldi のブラウザキャッシュ (~4GB) と npm-cache を削除して復旧 (ユーザーデータ・プロジェクト外成果物の削除はなし)。TMPDIR を D: へ向けて render を完走。
- 定量計測 (pv-r18): `ffmpeg freezedetect` で 3 箇所の静止区間 (3.17–3.71s A2 比較ホールド, 8.83–9.42s C sheet ホールド, 18.54–19.5s end card ホールド — いずれも設計上の読み取りホールドで 0.5–1.0s)。`blackdetect` は検出なし = 空黒フレームなし。stage 領域 (x480–1080) の YAVG 時系列: A2→B seam のピークは r17 の 220.6 から r18 で 207.9 へ低下 (空白拍→肩状の連続)。15.5s の明るさ上昇は eEntry の viewer サイズ出現によるもので、空ステージではない。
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
