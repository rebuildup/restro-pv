# B. 構造レイアウト設計（グリッド・親リグ・3D空間・確定境界）

> **参照・履歴資料（現行の制作仕様ではない）**：回収したグリッド・親子関係・投影の実測資料。旧左領域の画素固定は Description のタイポ改善を制約しない。現行の配置・変更範囲は SPEC §2・4。
> 以下は改訂前の記録。旧本文中の「正本」「確定」「必須」は記録時点の位置づけであり、上記の現行仕様に従う。

> ← [設計パッケージ目次へ戻る](./index.md)
> 参照図版: layout-kg-grid-overlay.png (`./assets/layout-kg-grid-overlay.png`) ／ 02-layout-parent-rig.png (`./diagrams/02-layout-parent-rig.png`) ／ background-grid-plane.png (`./assets/background-grid-plane.png`) ／ 3d-projection-check.png (`./verification/3d-projection-check.png`)

| グリッド＆`P`ノード実測オーバレイ | 親子変換リグ＆空間構造図 |
|---|---|
| `kg_LayoutGrid Overlay` (`./assets/layout-kg-grid-overlay.png`) | `Layout Parent Rig` (`./diagrams/02-layout-parent-rig.png`) |

---

## 1. 元 AEP のグリッド正体（`kg_LayoutGrid` 12×24 + ガター交点リグ `P`）

`[回収事実 / 実測値]` 元制作のレイアウトは任意のピクセル数値を手打ちしたものではなく、`05-master.ts` の2枚の基準レイヤーで全座標が生成されている。

1. **基準グリッド定義**: `[188] Adjustment Layer 5`（無効化参照、効果 `kg_LayoutGrid`）および `[187] GRID kg-clone (guide)`（ガイドシェイプ、38グループ：`col 0..11` ＋ `row 0..23`）。
   - **コンポ寸法**: `1080 × 1080`
   - **列（Columns）**: `12列`、左右マージン `32px`、ガター `12px` → **1列幅 `73.6667px`**、**列ピッチ `85.6667px`**
   - **行（Rows）**: `24行`、上下マージン `80px`、ガター `12px` → **1行高 `26.8333px`**、**行ピッチ `38.8333px`**
2. **ガター交点マーカー `P n` と4隅子ノード `P-a..d`**:
   - `[20..160]` に配置された `P 1`〜`P 23` の Null はすべて **`Anchor Point = [50, 50, 0]`**、**`Scale = [12, 12, 100]`** を持つ。
   - 100×100px の Null を `12%` に縮めると **正確に `12 × 12px` のガター交差点正方形**になる。
   - 各 `P n` は4つの子 Null（位置・アンカー `[0,0]`/`[100,0]`/`[0,100]`/`[100,100]`）を持ち、親 `P` 中心から **`±6px` 離れた4つの隣接セル角座標**（左列端 `x=32` や右列端 `x=448.33` 等）へ厳密スナップするアンカーとして機能する。
   - **`[導出・推定]` スケール打ち消し法則**: `Scale=12%` の `P` 階層下に `Logo [18]` や `Heading [15]` を直接ペアレントしたため、子コンポ側では **`Scale = [833.3333, 833.3333, 100]`**（$= 100 / 0.12$）を指定して実寸（`100%`）を復元している。新規リグ設計（後述 **§6**）では `12% / 833%` の二重結合を解消し、`1:1` 純粋アンカー階層へ分離再構成する。

---

## 2. 左カラム確定領域の実測導出（Col 0..4, `x = 32..448` / 境界 `x = 460`）

`[回収事実 / 実測値]` [docs/issue30-recovery.md](../issue30-recovery.md) で保護された左カラム各要素の `05-master.ts` 上での実空間ボックスは次の通り：

| 要素 (master index) | サイズ / 親チェーン | タイトル・結末時 (`0..3.88s`, `16.17..20s`) | 解説時 (`4.50..15.50s`) | 変化幅・連動機構 |
|---|---|---|---|---|
| **Ae.png** `[17]` | `240×234` × `330%`×`P-11` (`12%`) | `x = 38.0..130.7`, `y = 187.3..280.0` | 不変（固定） | `P 1/2` Row 3..4 上端アンカー |
| **AFTER EFFECTS PLUGIN** `[16]` | テキスト / 親 `P-6` | `pos0 ≈ (172.3, 227.2)` | 不変（固定） | 同上、バッチ右隣 |
| **Logo** `[18]` | `416×260` / 親 `P 5` | **`y = 435..695`** | **`y = 280..540`** | **`-155px` 上方シフト**（`P 5/6/7/8` 移動） |
| **description** `[10]` | `416×298` / `pos=[32, 585]` | マット閉 (`h=27px`・不可視) | **マット開 (`y=546..883`, `h=337px`)** | `Linked Quad 3 [184]` → `Shape Layer 2 [8]` Alpha Matte |
| **Heading** `[15]` | `416×66` / 親 `P-33` | **`y = 746..812`** (`Logo` と `51px` 隙) | **`y = 901..967`** | **`+155px` 下方シフト**（`P 9/10/11/12` 移動） |

### `[確定事項と現行Remotion実装の乖離]`（左カラム挙動）

1. **`LeftCopy.tsx` の固定座標と無関係な二重コピー**: 現行 `video/src/layout/LeftCopy.tsx` は Scene D/E の文言を `top: 648` / `706` へ静的表示しており、元 AEP の `P 5..12` × `Linked Quad 3` による「`Logo` と `Heading` が上下に開いて中央に `description` を迎える」構造的な伸縮と無関係に重なる。
2. **`masterPatch.ts` による `Heading` 早期消去**: 現行 `masterPatch.ts` は `t ≥ 15.44s` で `[15] Heading` を無効化し、`LeftCopy.tsx` の `hideBrandLockupForEndCard` は `t ≥ 17.35s` で左ブランド群を消去している。元 AEP (`05-master.ts`) では `Ae.png`・`AFTER EFFECTS PLUGIN`・`Logo`・`Heading` は全編 `20.00s` 通して維持され、`15.50..16.167s` で中央タイトル位置へ美しく再収束するのが正構造である。
3. **`Heading` 本文のバージョン差（`pv-8495026` vs `pv-2dc99e1`）**: 参照画像 verification/beats/ (`../../verification/beats/`) (`pv-8495026.aep`) では `Heading` がシーンごとに切り替わっていたが、最新 AEP ダンプ（`43-Heading.ts`, `pv-2dc99e1.aep`）では固定キャッチ文「文字の輪郭から、筆画ごとのシェイプへ。」1本へ整理されている（詳細は [04-structural-timesheet.md](./04-structural-timesheet.md) で扱い、A1保護は `43-Heading.ts` 準拠）。

---

## 3. 背景 3D 空間 vs 2D 平面の分離構造

`3D Perspective Grid Plane` (`./assets/background-grid-plane.png`)

> **`[回収事実 / 実測値]`（2026-11 訂正・サムネ実照合済）** `background-grid-plane.svg/.png` は旧版の手描き遠近図（左右反転）を廃止し、`05-master.ts [257]` の実パラメータ（`Position=[540,540,+245]`, `Y Rotation=+20°`, Grid `Anchor=[540,540]`, `Width=54`, `Border=2`, `#303030`）を `worldMatrix`＋ピンホールカメラ行列（`video/src/ae/layer.tsx` と同一：eye `[540,540,-1500]`, `fov=39.59725°`（＝AE 既定の50mm/36mm・焦点距離1500px）, `up=[0,-1,0]`）で全格子線を解析投影した実幾何書き出しへ置き換えた。検証：画面上の縦格子線間隔は左→右へ `32.9px→54.2px` と単調増加し、**右側が手前**（確定サムネイル・元AEPと整合）。`tools/design/verify-3d-space.ts` (`../../tools/design/verify-3d-space.ts`) で確定サムネイル（`assets/images/samune-v1-master.png`）へ同一カメラ行列を重畳照合した結果は `verification/3d-projection-check.png` (`./verification/3d-projection-check.png`) に保存済み（`runs4EdgeHitRateOnInk = 0.618`, `gridIntersectionHitRate = 0.3582`）。再生成：`bun tools/design/render-grid.ts`。

`[回収事実 / 実測値]`＋`[導出・推定]` 右側コンテンツ設計で絶対に混同してはならない空間規則：

- **空間 A：傾いた 3D 製図空間（背景 `grid-solid` と A1〜A3 巨大「解」）**
  - AE デフォルトカメラ（`fov = 39.59725°`（50mm/36mm）, 焦点距離 1500px, 位置 `[540, 540, -1500]`）に対し、`[257] grid-solid` は `Position = [540, 540, +245]`, `Y Rotation = +20°`。
  - `[238] Null 3 (runs4)` および `[214] Null 3 (runs5)`・`[196] Null 3 (runs6)` は同じく `Y Rotation = +20°` でありながら **`Position = [764, 540, -96]`**（背景グリッドより **`341px` 手前**）に浮遊している。
  - `[232] bunkai` は `Position = [780.7, 495.1, 0]` に加え `X=-20°, Y=+22°, Z=+2°` の3軸回転を持ち、A2 終盤から A3 へ空間をねじる。
- **空間 B：平面直交 2D レイヤー（Left Chrome・B カード・C 窓・D 操作窓・E 着地）**
  - 左カラム・`STEP 1..4 card`（`[264..267]`）・`PV reel C`・`PV ops`・`PV end` は 3D カメラ回転を受けない純 2D コンポ平面上に乗る。
- **`[導出・推定]` 右側ステージの基準寸法**: 右側の Col 6..11（`x = 546..1048`）が構造基準 **`502px` 幅**（`y = 191..967`、`P 15..23` 管理）であり、さらに A1/A2/E の巨大文字は左安全帯 **`x = 460..480`** を超えない範囲で右端・上下端（`x=1080`, `y=0/1080`）への意図的なブリードを許す（`[233] Shape Layer 1` / `PV reel C` 等では `x = 480..1080`, `y = 60..1020` を使用）。

---

## 4. 上位決定 → 下位座標の因果導出鎖（数値の「由来」正本）

`[導出・推定]` 後続の制作・改修で「なぜこのピクセル値なのか」を失わないため、主要要素について **表現目的 → 上位構造 → 局所構造 → 実測値** の連鎖を明示する。

1. **左カラム上下開閉（`Logo` `y=435 ↔ 280`, `Heading` `y=746 ↔ 901`, `description` `h=27 ↔ 337`）**:
   - **表現目的**: タイトル（A）・結末（E）ではブランド標章とキャッチを中段へ寄せて右主役を引き立て、説明区間（B/C/D）だけ中央に十分な解説欄を開く。
   - **上位構造**: `kg_LayoutGrid` Col `0..4`（左右マージン `32px` 基準幅 `416.33px`）と、左ガター `x=26` / 右ガター `x=454` に跨ぐ親リグ `P 5..12`。
   - **局所構造**: `Logo [18]`・`Heading [15]` は `P`（`Scale=12%`）を `Scale=833.33%` で打ち消して `y` キー移動のみを継承する。`description [10]` は動かず、背後の `Linked Quad 3 [184]` → `Shape Layer 2 [8]` が上下エッジのみ伸縮して Alpha Matte を開閉する。
   - **結果値**: `P 5/6` 上昇 `-155px` ＋ `P 9..12` 下降 `+155px` により、`Logo` 下端 `y=540` と `Heading` 上端 `y=901` の間に解説空間 `361px`（うちマット可視域 `y=546..883`, **`h=337px`**）が競合ゼロで生まれる。
2. **巨大「解」と背景格子の遠近差（`Z=-96` vs `Z=+245`）**:
   - **表現目的**: 主役の漢字を製図台（背景グリッド）と同じ傾き世界へ置きつつ、地面に貼り付けず空気層を隔てて浮き上がらせる。
   - **上位構造**: デフォルトカメラ（`f=1500px`, `Z=-1500`）＋基準角 `Y Rotation = +20°`。
   - **局所構造**: `grid-solid [257]` と `Null 3 (runs4) [238]` の両方に `Y=+20°` を与え、Z 深度だけを分離する。`bunkai [232]` はこの直交関係から一時的に `X=-20°, Y=+22°, Z=+2°` へねじれを加え、空間上昇のきっかけを作る **局所的芸術判断** である。
   - **結果値**: 背景面（`1500+245 = 1745`）に対する主役面（`1500-96 = 1404`）の投影拡大比は $\approx 1.24\times$ となり、右奥へ遠ざかりながらも前面存在感を保つ。
3. **Scene B カード列幅 `502.08px` と展開高さ `660px`**:
   - **表現目的**: 左解説帯の解説本文と対比しながら、4段階の内部処理が同一空間上で順序通りに展開・蓄積することを示す。
   - **上位構造**: 左安全帯（Col `0..4`）＋ガター間隔 Col `5`（遊び帯）を隔てた **Col `6..11`** と **Row `3..22`**。
   - **局所構造**: 親 `P 15..23`（左右 `x=540..1086`, 6列ピッチ基準）に対し、`Linked Quad 7..10` が上下タブ高さ `38〜39px` を差し引いた残りを稼働スロットに割り当てる。
   - **結果値**: `colW×6 + gutter×5 = 73.6667×6 + 12×5 = 502.0px`（AEP実測 `502.08px`）、全高 `967 - 191 = 776px` から非稼働 3タブ分（約 `116px`）を引いた **`660px`** が常に稼働領域として保証される。

---

## 5. 確定 Chrome 復元範囲と現行 Remotion 実装の差分整理

> **重要境界**: Issue #32 現段階では `video/src/*` のコード編集には着手しない。本節は、次期実装フェーズで **Issue #30 確定レイアウト＋元 AEP の動的開閉構造を復元する際の正確な修正範囲と根拠** を整理したものである。

`Chrome 復元範囲図` (`./diagrams/07-chrome-reconciliation.png`)

### 5.1 維持すべき Remotion 基盤（壊してはならないガード）

- [`video/src/layout/Chrome.tsx`](../../video/src/layout/Chrome.tsx): **`PvChromeBase` → `PvStage` → `PvLeftGuard` → `PvChromeOverlay`** の3平面合成構造と `PROTECTED_MASTER_LAYERS = {8, 10, 15, 16, 17, 18}`・`BACKGROUND_MASTER_LAYERS = {257, 258, 260, 261, 262}` による左カラムピクセル保護機構（および `tests/pv-layout-contract.test.ts` (`../../tests/pv-layout-contract.test.ts`) の不変契約）。
- [`video/src/layout/Stage.tsx`](../../video/src/layout/Stage.tsx) ＋ [`zones.ts`](../../video/src/layout/zones.ts): 右ステージ演出が `Stage.tsx` 経由でのみ供給され、Scene コンポーネントが左カラム・背景・ブランドを直書きしない責務分離。

### 5.2 確定レイアウト復元に向けた修正スコープ一覧

| 対象ファイル・箇所 | 現行 Remotion の挙動（乖離実態） | 元 AEP / Issue #30 上の正本 | 復元時の最小修正範囲と根拠 |
|---|---|---|---|
| **`masterPatch.ts` L472–484**<br>`hideBrandLockupForEndCard()` | `t >= 17.35s` で `[15 Heading, 16 Plugin, 17 Ae, 18 Logo]` の Opacity を `0%` へ消去 | 左ブランド・`Heading` は `0.00..20.00s` 全編維持され、`15.50..16.167s` に中央へ戻る | **撤去対象**。右カード内の重複 `Logo` を排除すれば左ブランド消去の理由が消滅し、サムネ対称の終着が復元される |
| **`masterPatch.ts` L315–327**<br>`Heading` 早期カット | `Heading` / `overlay` 内のキャッチコピーを `outPoint = 15.44s` で強制終了 | `[15] Heading`（`43-Heading.ts`）は `0.00..20.00s` 生存し E で `y=746..812` に復帰 | **撤去対象**。E の左コピー重複を避けるなら E 側文言・役割整理（左キャッチ保持＋右 CTA）で解決する |
| **`masterPatch.ts` L158–235** ＋ **`LeftCopy.tsx` L1–87** | `03-description.ts` の D/E 域をゼロ尺化し、`LeftCopy.tsx` が HTML 固定 `top: 648 / 706` を上書き描画 | `description [10]` が `Shape Layer 2 [8]` マット（`Linked Quad 3 [184]`）内で `4.50..15.50s` の間だけ開門・表示 | **役割整理対象**。Scene D 左説明は `03-description.ts [26..29]`（416px 自動フィット済み）を優先経路として復活させ、Scene E では `15.50..16.167s` 閉鎖構造に従い `LeftCopy.tsx` 固定文字を出さない |
| **`masterPatch.ts` L437–446**<br>`dimGridForWindows()` | A2/A3 で `45%`、B で `35%`、D で `30%` に全画面背景格子を一括減光 | `grid-solid` は `100%` 空間連続性。混線箇所のみ局所白カード/マットで保護 | **調整対象**。共通背景の連続性を損なわないよう、一律減光ではなく必要箇所のみ最小限の抑えへ見直す |
| **`SceneA2.tsx` / `SceneB.tsx`** 色定数 | 赤アクセントに `#d64520`（朱色系）を使用 | `samune-v1-master.png` / `46-Logo.ts` 実測 **`#e51515`** | **色修正対象**。ブランド整合のため `#e51515` へ統一する |
| **`masterPatch.ts` L330–420** `HERO_SHIFT (+130)` 等 | `239..254` を `+130px` シフトし左カラム侵入を回避（A1 beat 一致に影響） | `PvLeftGuard` が `x < 460` を防護しつつ、A1 (`beat-001..004`) の構図バランスを保持 | **要検証対象**。`HERO_SHIFT` は確定左保護を壊さない前提で、`beat-001..004` の視覚基準と左右安全帯（`x=460..480`）の両立値を検証のうえ最小値化する |
| **`masterPatch.ts` L520–565** `B/C/D/E_HIDDEN` | 右ステージ系コンポ（`PV reel C`, `PV ops`, `PV end`, B タブ/カード, A2 残骸）を非表示化し `Stage.tsx` 側で代替描画 | 元 AEP の問題箇所（C 同文字反復、D 4窓分散、E 左衝突等）を含む | **維持＋中身刷新対象**。`Stage.tsx` 境界を保つためこれら右ステージ乗っ取り機構自体は維持し、`SceneA2..SceneE` の中身を本設計パッケージ（05/06/07）へ刷新する |

---

## 6. 4層分離リグ再設計（元 AEP `P 12%` 結合からの構造刷新）`[理想的表現構想]`

元 AEP の `P n (Scale=12%)` × `833.33%` 相殺ハックおよび `Linked Quad` の密結合をそのまま次期 Remotion 実装へ持ち込まず、表現設計上の自由度（例：左開閉カーブ変更、Scene B 660px アコーディオン、Scene A2 安全境界付き交差抜け）を壊さずに上位→下位へ導出できるよう、リグ構造を次の4層へ分離定義する（02-layout-parent-rig.png (`./diagrams/02-layout-parent-rig.png`) 下段参照）。

| 階層 | 責務（単一関心事） | 入出力・契約 | 元 AEP からの分離・刷新点 |
|---|---|---|---|
| **L1. `GridRef`（参照格子）** | `1080×1080` 上の 12列×24行スロット座標と安全帯定数を純粋値として供給 | Col `0..4` (`x=32..448.33`), Safety (`460..480`), Col `6..11` (`w=502`) | ハードコード pixel (`top: 648/706` 等) を禁止し、全座標を論理グリッド参照から算出 |
| **L2. `AnchorRig (1:1)`（純粋骨格・開閉）** | `Scale=[1,1]` の純粋平行移動・矩形境界のみを計算（`openProgress ∈ [0..1]`） | `Logo(y=435↔280)`, `Heading(746↔901)`, `descMatte(h=27↔337)` | **`12% / 833.33%` の二重スケール逆転を完全廃止**。子要素の描画線幅・サイズを親変位から独立 |
| **L3. `LocalStageSpace`（場面別局所空間）** | 右ステージ内の各シーン固有空間変換・投影制約を担う | A: 3D(`Z=-96, Y=+20°`) / B・D: 2D(`w=502`) / C: 3作例独立空間 | `1:4` 曲線や `55.6%` 縮小など単一場面定数が隣接場面へ漏洩するのを防止 |
| **L4. `SemanticDeps`（意味的依存関係）** | 表現因果に基づく「原因要素→追従要素」制約を宣言的に解決 | A2: `015↑/017↓` 開門窓→赤 `016` 露出 / B: `activeTab`→`660px` 不変 / D: 主窓→副図解 | 無意味な階層ペアレントに頼らず、意図の1箇所変更が全従属へ一貫伝播 |

- **局所運動とリグ不変量の定量検証（`tools/design/verify-local-motion.ts` (`../../tools/design/verify-local-motion.ts`) → `verification/local-motion-check.json` (`./verification/local-motion-check.json`)）**:
  - **左カラム開閉掃引（`openProgress ∈ {0, 0.25, 0.5, 0.75, 1.0}`）**: 全5点で `allRigStatesValid: true`（`gapBetweenLogoAndHeading = 51..361px`、`matteVisibleHeight = 27..337px`、上下衝突ゼロ）。
  - **Scene A2 本番経路検証（`sceneA2ProductionCheck`、2026-11 改訂）**: 旧設計モデル（`SCENE_A2_DESIGN` の `Δx=-28` クランプ等）は廃止し、`compStrokes → createA2Choreo → toScreen` の本番評価経路で `crossingFullyVisible` / `holdUnionInsideFrame` / `leftColumnClear` / `peelMonotonic` / `fadeComplete` / `postFitHoldStable` の6項目を検証（全て `true`）。ホールド後の上方ブリッジは Scene B へのハンドオフとして `masterPatch` 側で扱う。
  - **グリッド伝播の実証（`gridPropagationProof`）**: `gutter 12→16` 摂動で Scene B ステージ幅が `502→500px` とグリッド差分と厳密一致（`widthPropagated: true`）、`marginX 32→48` 摂動で左カラム子孫の world rect が **全てちょうど `+16px`** 平行移動（`childWorldRectsTrackGrid: true`）。座標が `GridRef` 出力の純粋関数であり固定 pixel 補間でないことを、実親子 Mat4 木の評価結果で確認済み。
- **リグの実装正本（2026-11 追加）**: 4層分類を実コード化した `video/src/design/` がリグの正本。`rig.ts`（`GridRef` / `evaluateRigTree` による実 Mat4 親子木評価・AE 既定カメラ `AE_DEFAULT_CAMERA` とその `RenderCtx` 導出 `AE_RENDER_CAMERA`・`buildLeftChromeRig` / `buildSceneBAccordionRig` / `buildSceneCShowreelRig`）、`choreography.ts`（`SCENE_A2`+`createA2Choreo` を正本とする場面別運動仕様の単一ソース。`SceneA2.tsx`・検証・図版・ラスタ試作が同一経路を共有）、`assetRegistry.ts`（個別素材の登録座標・参照空間・SVG 再構成の正式経路。ブラウザセーフで Node 検証と Remotion 試作が同一レジストリを共有）。個別素材の書き出しは `tools/design/export-individual-assets.ts` が `*.composition.json` の登録情報から生成し、読み取り検査（SVG 目視）と登録関係を保持した再構成検証（`verify-assembly.ts` / `svg-registered-*-diff.png`）を区別する。
- **共通レイアウト境界のリグ接続（2026-11 追加）**: `video/src/layout/zones.ts` の `LEFT_COLUMN_MAX_X`（460）と `STAGE_MIN_X`（480）はリテラルではなく `GridRef(MASTER_GRID).safetyZone`（`gapLeft≈460.33` / `stageMinX=480`）から導出され、グリッド変更がレイアウト境界へ同一評価経路で伝播する。`Chrome.tsx` / `SceneE.tsx` の `RenderCtx.camera` は `AE_RENDER_CAMERA`（`AE_DEFAULT_CAMERA` 導出）を参照し、`SceneA2` の左カラムクリップ・`SceneD` ビューポート・`SceneE` ヒーロー配置は `zones.ts` 定数を参照する。Scene 内部のステージインセット（B `VIEW.x=468`、C `WIN_X=490`）は列境界ではなくコンテンツ配置として各 Scene が所有する。
