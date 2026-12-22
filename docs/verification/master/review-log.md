# PV-Master 独立盲レビュー記録（Issue #45 / `docs/design/08-quality-assurance.md`）

## 最終判定

- **Round 4 総合判定: `ALL PASS`（7/7 領域合格・REJECT 0 件）**
- 評価基準正本: `docs/design/08-quality-assurance.md`（§1 Layer 1 ベースライン / §2 Layer 2 カット別意味合い / §3 提出物）
- 評価方法: コードおよび実装説明を一切渡さない独立 `research` サブエージェントへ、`08-quality-assurance.md` とレンダリング画像（`contact-sheet.webp`・高密度モーションストリップ 6 本・`1080×1080` PNG 実フレーム群）のみを提示して盲評価を実施。

## ラウンド推移と REJECT → 修正履歴

| Round | 独立盲レビュアー ID | 総合判定 | 主な REJECT 要因 | 実施した修正 |
| --- | --- | --- | --- | --- |
| R1 | `2e4f41ff-f088-4370-acc7-e0ae77ce0ebc` | REJECT (7/7) | 左カラム（`Ae`/`Restro` 間隔不足・`AFTER EFFECTS` 切れ・`f290`/`f446` 漏れ・`f378→f379` スナップ）、A2 白塗り青枠の図解感、B `f157` 残線・`f152→f157` スケール跳ね・`s04Contours` ゴミ線・ピンク残像、C 市松模様・余白不足・静止カード、D `Decompose/Merge/Refine` ボタン露出・白 `筆` 重複・`f378` 空コマ、E 透明フェード残像・`中` の突起輪郭・`f446` 左カラム侵入 | `masterPatch.ts` で開状態 `P 5` の Y キーを `268→292` に下げ `Ae`/`Restro` に 24px クリアランス確保、`rig.ts`/`DescriptionPanel.tsx`/`LeftPanel.tsx` 整合・先行フェード、各カットの専用 worktree で `SceneA2/B/C/D/E.tsx` を全面改修 |
| R2 | `87208564-88b5-4814-b033-e0a9de640572` | REJECT (7/7) | A2 青枠半透明ボックスの残存と赤い斜画の浮き、A2→B `f102` 空フレーム、B `f130` グレー半透明フェードイン・`f152` プレーン復帰・白フチ、C 静止＋色替えに見える作例と非対称列幅、D `stroke-animate` の `invert` による黒文字化・上部黒余白・`f378` 残存、E `f381..389` 崩れと `f436` 飛散・`f442→f463` 未確認ギャップ | A2 を暗室カットアウェイ帯へ全面置換（青枠撤廃）、A2→B 重畳ハンドオフ化、B インセットを `opacity: 1` クリップワイプ化・白リム縮小・弾性フォロー維持、C を `299/299` 均等列＋高振幅ストローク運動化、D `invert` 撤廃・`f366..f377` 早期掃き出し、E 垂直軸統一・凝集スイープ化・`strip-e.webp` に `f446/f452` 追加 |
| R3 | `39050dfc-117c-481e-982f-a64103b8934c` | REJECT (5/7) — **Cut B・E PASS** | `AFTER EFFECTS` がステージ境界へ近接（0–2px）、`f371` 左カラム薄残像、A2 右端の `刀/牛` 断片・静止帯、A2→B `f102` 黒同士の衝突、C タイル中央クロスヘア線と冒頭 `筆` の断片感、D 重複タイムライン・無関係な市松 `Restro`・黒余白 | `masterPatch.ts` で開状態のみ layer 16（`AFTER EFFECTS PLUGIN`）を 86% 縮小（`f000`/`f479` は不変）、`LeftPanel.tsx` のフェードアウトを `f358..f365` に前倒し、A2 で `x0 >= 510` 断片除外・暗室帯の連続走査・`T_HANDOFF_BATON=102/T_FUDE_ENTER=103` 分離、C 中央クロスヘア削除・`L0-fude` 開始マスク緩和、D を単一ヒーロー `筆`（`refine-ui`）＋前景 `merge-ui` タイムラインの 2 層因果構成へ統合 |
| R4 | `4e996494-f428-4272-a266-86f8c9c3bc14` | **ALL PASS (7/7)** | なし（全 7 領域でブロッキング・品質欠陥 0 件） | 最終確定（`preview.mp4` レンダリング・全自動ゲート実行へ） |

## Round 4 領域別判定（`4e996494-f428-4272-a266-86f8c9c3bc14`）

| # | 領域 | 判定 | 主な確認フレーム / ストリップ |
| --- | --- | --- | --- |
| 1 | `Layer 1 (Left Column, Grid, Tokens, Typography, Loop)` | **PASS** | `f000`, `f045`, `f143`, `f178`, `f212`, `f260`, `f294`, `f348`, `f378`, `f418`, `f479` |
| 2 | `Cut A1 -> A2 (f000..f093)` | **PASS** | `strip-a.webp`, `f000`, `f044`, `f045`, `f062`, `f078` |
| 3 | `Cut A2 -> B (f094..f114)` | **PASS** | `strip-ab.webp`, `f102`, `f105`, `f111` |
| 4 | `Cut B (f111..f177)` | **PASS** | `strip-b.webp`, `f111`, `f143`, `f152`, `f157`, `f167` |
| 5 | `Cut C (f178..f289)` | **PASS** | `strip-c.webp`, `f178`, `f212`, `f260` |
| 6 | `Cut D (f290..f378)` | **PASS** | `strip-d.webp`, `f294`, `f348`, `f371`, `f378` |
| 7 | `Cut E1 -> E2 (f379..f479)` | **PASS** | `strip-e.webp`, `f385`, `f418`, `f436`, `f446`, `f452`, `f463`, `f479` |

## 提出証跡一覧

- コンタクトシート: `docs/verification/master/contact-sheet.webp`（18 コマ・6×3・43 ビート SSOT）
- 高密度モーションストリップ: `strip-a.webp`, `strip-ab.webp`, `strip-b.webp`, `strip-c.webp`, `strip-d.webp`, `strip-e.webp`（すべて `<= 512 KiB`）
- 統合検証ログ: `docs/verification/master/master-proof.txt` / `master-proof.json`
- 480f 動画: `docs/verification/master/preview.mp4`（`1080×1080`, `24fps`, `480f`, H.264 + AAC, `<= 5 MiB`）

---

## PR #27 監査（`#issuecomment-7917656623`）再判定ログ（Stage 1 初見記述 → Stage 2 照合）

独立盲レビュアー（`3388e725-6342-418a-8da9-8cda0d0f1824`）に対し、正本基準で指定された **2 段階盲評価** を実施した。

### Stage 1：映像単体・通常速度の初見自由記述（仕様書・説明非公開）

`preview.mp4`（音声付き・20 秒）のみを視聴させた結果、事前知識・意図説明なしで以下がすべて自発的に識別された：

1. **全体・音声**：AE プラグイン **Restro（筆画復元）** の 20 秒 PV。ビートに同期したカット切替・解析帯・分離・`BOOTH 販売中` 登場。
2. **#40/#41（`解/角` → `筆`）**：`筆` の暗室帯＋下部拡大で、右上 `⺮`（竹冠）の横画と交差する短い斜画・隠し頂点 2 点が強調され、帯除去後に **同じ竹冠斜画が青色で独立分離する様子と中央赤縦画（`S13`）の両方が連続して追跡可能** と回答。
3. **#42（作例グリッド）**：通常速度の連続スクロール上で、黒地抑制後のライト地タイルから **`筆`・`解`・`風`・`無`・`舞`・`織`・`書`・`露` の 8 作例と各作例の動く筆画・動き方の違い** を複数識別。
4. **#43（AE 実操作）**：`stroke-animate.mp4` の `Position` / `Rotation` キーフレームとタイムライン `STROKE_*` 選択により、`Restro` の **選択された筆画パーツだけが赤いベジェ軌道に沿って回転・移動し、残りの文字本体は静止したまま** であることを確認。
5. **#44（結末・ループ）**：`BOOTH 販売中` の筆画組み上がりから `解` へのループ復帰を確認。

### Stage 2：正本照合（`08-quality-assurance.md` + `SPEC.md` + 全ストリップ）

| 段階 | 判定 | 内容・対処 |
| --- | --- | --- |
| Stage 2 初回 | **REJECT (Cut D のみ)** | Layer 1 / Cut A1→A2 / Cut B / Cut C / Cut E1→E2 は **PASS**。Cut D で ①AE ビューアの `R` 左端切れと `o` パネル被り、②静止白文字と市松のコントラスト不足、③単一ブロック退場＋`f378` 空コマを指摘。→ `SceneD.tsx` を **3 層独立ウィンドウ（Comp Viewer 全幅 `roi: {x:472, y:164, w:636, h:346}`＋Properties＋Timeline）× 暗調グレーディング × `f360..f379` 3 層ウィップ退場** へ再構成して再レンダリング。 |
| Stage 2 再判定 | **ALL PASS (7/7)** | 更新 `preview.mp4`・`contact-sheet.webp`・`strip-d.webp` にて **`R..o` 非見切れ、静止文字と移動赤筆画の対比、3 層ウィップ退場（`f378` 空コマなし）** を含む全 7 領域で **ALL PASS（REJECT 0 件）**。 |


---

## Checkpoint（独立レビュー未完了・未受入）

- 位置づけ: 監督決定 #issuecomment-7939740296 に基づく **未受入 checkpoint**。動画対応レビュアーが個人クォータ上限（429）で使えないため、この候補に対する独立 2 段階レビューは **未完了**。上記の過去ラウンドの PASS はこの候補には引き継がない。
- 候補 MP4 SHA-256: `d33fdb2009143c56fb3c65ef1d8b26e6555ae6a0d9c5b5db62539efd72d0a51d`
- contact-sheet.webp SHA-256: `157de3ddbae27c6743a2cf102c2e0d08845ef7adf360c0b1a1f3ae28c8da77f9`
- 直前の独立 Stage 2（別候補）で指摘された 3 件を修正済み: Cut D の 3 窓退場の画面内残存とハードポップ（移動量拡大・スクリム先行退場）、Cut D 中段 Merge 窓の黒空白（窓縮小・録画位置調整・Properties 初期表示）、Cut C 終盤のスクロール失速と 4 作例同時静止（末尾ランプ縮小・作例の動作区間を入場時刻へ移動）。
- 実施済み検証: `master.ts`（ループ `diffPixels=0`・左カラム 8/8・6 境界 PASS）、`layout.ts` 9/9、`typecheck`、`oxlint` 0/0、`build:jsx`、`jsx:check`、`test:ae` 2/2、`bun test tests` 57/57。
- 未確認: 修正後候補に対する独立 Stage 1（初見自由記述）・Stage 2（SPEC / GOAL / QA 照合）、音声評価、実時間再生評価。
