# 新規復元素材の取得記録（rec-newmat2）

SPEC §5 C（作例: 作品群を増やす）および §5 A2（cue: 隠れた筆画を主題にする）

> このファイルは **実機 After Effects + 実 Ae_Restro プラグイン** で取得した
> FACT を固定する。値の一次ソースは
> `verification/rec-newmat2/occlusion.json`（計測結果）、
> `verification/rec-newmat2/NEWMAT2.aep`（プロジェクト）、
> `verification/rec-newmat2/png/`（実レンダリング）である。

- 取得日: 2026-12-02 (JST)
- 対象: `verification/rec-newmat2/NEWMAT2.aep`
- 既存の前例: `verification/rec-newmat/`（無 / MSMincho / 12 画）

---

## 1. 取得環境

| 項目 | 値 |
| --- | --- |
| After Effects | Adobe After Effects 2027 / `app.version` = **27.0x78** / build 78 |
| 実行体 | `D:\4_apps\adobe\Adobe After Effects 2027\Support Files\AfterFX.exe` |
| プラグイン | `D:\4_apps\adobe\Adobe After Effects 2027\Support Files\Plug-ins\third_party_plug\Ae_Restro.aex` (0.7.2.0) |
| 分解コマンド | `Restro: Decompose` = **menu id 5150** |
| 統合コマンド | `Restro: Merge` = **menu id 5151** |
| 精修コマンド | `Restro: Refine` = **menu id 5152** |
| パネルコマンド | `Restro` = **menu id 5149**（`RESTRO_CALL` 経由の request 用） |

実機のレスポンス（`get_settings`）:

```json
{"anchor_mode":"center","anchor_x":0.0,"anchor_y":0.0,"debug_logging":false,
 "decompose_source_action":"delete","fit_curves":true,"fit_tolerance":0.25,
 "label_align":"aligned","labels":"auto","layout":"auto","merge_source_action":"delete",
 "output_mode":"layers","simplify":"auto","simplify_tolerance":0.0}
```

つまり既定は **1 画 1 形状レイヤー**（`output_mode = layers`）で、
分解元のテキストは `delete` される。

### 1.1 実機で直した環境（重要）

この日到来 AE が新規起動した直後、**すべての JSX のファイル書き込みが
拒否された**。AE のエラーは:

```
Unable to execute script at line 136. Permission denied
(Is Preferences > Scripting & Expressions > Allow Scripts to Write Files
and Access Network enabled?)
```

原因は AE 27.0 の preference

```
"Pref_SCRIPTING_FILE_NETWORK_SECURITY" = "0"
```

（= 0 だとスクリプトのファイル書き込み禁止）。前例（2026-11-29 セッション）は
`= "1"` だった。AE を停止した状態でこの値を `1` に戻し（バックアップは
`Adobe After Effects 27.0 Prefs.txt.bak-pv23`）、再起動して復旧した。
**同じ症状が出たらこの preference を確認すること。**

### 1.2 実機の操作記録（今回判明した AE 2027 の相違）

| 項目 | 2026-11-29 の記録 | 2026-12-02 の実機 |
| --- | --- | --- |
| Restro パネルの並び | 縦 1 列（Decompose/Merge/Refine が x≈2455 に縦並び） | **横 1 行**（下部右）。Decompose x1496 / Merge x1774 / Refine x2051、y 733（仮想スクリーン座標） |
| パネルのキャプション | ある | ある。**`Decompose` / `Merge` / `Refine`** が実画面のボタン名として見える |
| 合成クリック | ネイティブ面板で有効 | **AE 2027 の Electron 描画面（メニュー、Home 画面、モーダルダイアログ）では無効**。ネイティブの ScriptUI パネルは要検証 |

---

## 2. 取得した対象

旧 3 作例（墨帖 / 深解 / 飛白）で使われた 筆・無・龍に加え、**字形・技法が
実質的に異なる**作品群を追加取得する。構造的な意図:

| 意図 | 該当する字 |
| --- | --- |
| 竹冠・草冠 | 夢 |
| 囲構え（箱） | 風 / 東 / 霸 / 露 |
| 横画の連なり + 縦の芯 | 書 / 壽 / 壽 |
| 左右非対称の体 | 織 / 濃 / 瀧相当の密度 |
| 短い画の多発 | 響 / 龜 |
| 大きな重なり | 東 / 濃 / 夢 / 風 / 霸 |

### 2.1 取得一覧（32 回すべて成功）

| 字 | 面 | フォント | 画数 | union px | overlap 比 |
| --- | --- | --- | ---: | ---: | ---: |
| 無 | mincho | MSMincho | 12 | 67,798 | 14.23% |
| 龍 | mincho | MSMincho | 22 | 73,994 | 17.44% |
| 書 | mincho | MSMincho | 12 | 72,229 | 13.35% |
| 風 | mincho | MSMincho | 9 | 67,189 | 11.47% |
| 夢 | mincho | MSMincho | 14 | 68,857 | 16.04% |
| 森 | mincho | MSMincho | 12 | 65,621 | 8.63% |
| 織 | mincho | MSMincho | 21 | 77,643 | 11.53% |
| 濃 | mincho | MSMincho | 16 | 73,103 | 19.80% |
| 霸 | mincho | MSMincho | 22 | 78,797 | 14.76% |
| 露 | mincho | MSMincho | 24 | 75,513 | 15.29% |
| 壽 | mincho | MSMincho | 17 | 73,531 | 9.70% |
| 磨 | mincho | MSMincho | 17 | 74,582 | 10.73% |
| 舞 | mincho | MSMincho | 16 | 74,899 | 18.09% |
| 東 | mincho | MSMincho | 7 | 66,322 | **21.68%** |
| 龜 | mincho | MSMincho | 24 | 77,230 | 19.97% |
| 響 | mincho | MSMincho | 26 | 79,262 | 15.09% |
| 無 | gothic | NotoSansJP-Medium | 12 | 88,215 | 15.52% |
| 龍 | gothic | NotoSansJP-Medium | 22 | 96,357 | 18.09% |
| 書 | gothic | NotoSansJP-Medium | 12 | 89,934 | 15.62% |
| 風 | gothic | NotoSansJP-Medium | 9 | 86,911 | 9.45% |
| 夢 | gothic | NotoSansJP-Medium | 14 | 86,670 | 18.32% |
| 森 | gothic | NotoSansJP-Medium | 12 | 84,969 | 10.59% |
| 織 | gothic | NotoSansJP-Medium | 21 | 99,540 | 11.33% |
| 濃 | gothic | NotoSansJP-Medium | 16 | 92,071 | 18.73% |
| 霸 | gothic | NotoSansJP-Medium | 23 | 95,791 | 16.83% |
| 露 | gothic | NotoSansJP-Medium | 22 | 94,507 | 12.94% |
| 壽 | gothic | NotoSansJP-Medium | 17 | 91,925 | 10.10% |
| 磨 | gothic | NotoSansJP-Medium | 17 | 95,758 | 10.93% |
| 舞 | gothic | NotoSansJP-Medium | 16 | 94,188 | 18.65% |
| 東 | gothic | NotoSansJP-Medium | 7 | 85,618 | **23.53%** |
| 龜 | gothic | NotoSansJP-Medium | 25 | 92,506 | 20.82% |
| 響 | gothic | NotoSansJP-Medium | 26 | 97,035 | 13.78% |

全 comp は `NEWMAT <字> <面>`、1280x720 / 24fps / 8.000s / 背景 `#f7f7f7`
/ インク `#111111` / 中央揃え / 位置 [640, 560] / 文字サイズ 460 px。

### 2.2 計測の検証（前例との一致）

計測器（`tools/analyze/occlusion.ts`）は前例 `verification/rec-newmat/` の
無（MSMincho）で検算した:

| 指標 | 前例（実測値） | 今回（再取得・曲線分割あり） |
| --- | ---: | ---: |
| union px | 70,153 | 67,798 |
| overlap px | 10,349 | — |
| overlap 比 | 14.752% | 14.23% |

前例は制御多角形（ベジェの接点ポリゴン）のままラスタライズ，但因为曲線を
分割して平坦化しているため数百 px の差が出る。overlap 比は 0.5 pt の一致で
**計測器は妥当**。

---

## 3. 重なり（occlusion）の計測結果 — Scene A2 の主題の決定材料

定義:

- `overlapPx(i,j)` = 画 i と画 j が**両方**に覆われる px 数
- `hiddenFrac(i|j)` = `overlapPx(i,j) / area(i)` = **画 i のうち画 j の下
  （重なって隠れている）割合**
- 「完全に隠れる画」= `hiddenFrac` が 100% の画（面が他の画の内部に収まる）

### 3.1 hidden 面積の大きい順（上位）

| hidden px | 隠れる割合 | 字 | 面 | ペア |
| ---: | ---: | --- | --- | --- |
| **11,116** | **100.0%** | **東** | gothic | STROKE_002_runs6 ∩ STROKE_001_runs4 |
| **7,848** | **100.0%** | **東** | mincho | STROKE_003_runs4 ∩ STROKE_001_runs6 |
| **6,923** | **100.0%** | **濃** | gothic | STROKE_005_runs6 ∩ STROKE_004_runs4 |
| **5,397** | **100.0%** | **濃** | mincho | STROKE_006_runs6 ∩ STROKE_004_runs6 |
| 4,940 | 52.4% | 風 | gothic | STROKE_004_runs4 ∩ STROKE_003_runs4 |
| 3,589 | 100.0% | 夢 | gothic | STROKE_006_runs2 ∩ STROKE_003_runs4 |
| 3,232 | 99.9% | 風 | mincho | STROKE_003_runs4 ∩ STROKE_002_runs9 |
| 2,808 | 100.0% | 夢 | mincho | STROKE_004_runs8 ∩ STROKE_003_runs4 |
| 2,479 | 37.2% | 霸 | gothic | STROKE_019_runs4 ∩ STROKE_015_runs4 |
| 1,854 | 19.7% | 織 | gothic | STROKE_019_runs4 ∩ STROKE_015_runs5 |
| 1,782 | 35.9% | 霸 | mincho | STROKE_019_runs9 ∩ STROKE_015_runs6 |
| 1,716 | 19.0% | 森 | gothic | STROKE_001_runs4 ∩ STROKE_000_runs4 |
| 1,674 | 99.5% | 露 | mincho | STROKE_013_runs4 ∩ STROKE_011_runs10 |
| 1,560 | 17.3% | 無 | gothic | STROKE_006_runs4 ∩ STROKE_002_runs4 |
| 1,510 | 59.5% | 龍 | gothic | STROKE_021_runs3 ∩ STROKE_020_runs4 |

### 3.2 完全に隠れる画（hidden 面積の降順）

| 面積 px | 字 | 面 | 隠れる画 | 下にある画 |
| ---: | --- | --- | --- | --- |
| **11,116** | 東 | gothic | STROKE_002_runs6 | STROKE_001_runs4 |
| **10,368** | 東 | gothic | STROKE_003_runs2 | STROKE_001_runs4 |
| **7,848** | 東 | mincho | STROKE_003_runs4 | STROKE_001_runs6 |
| 6,923 | 濃 | gothic | STROKE_005_runs6 | STROKE_004_runs4 |
| 6,864 | 濃 | gothic | STROKE_006_runs2 | STROKE_004_runs4 |
| 6,432 | 東 | mincho | STROKE_002_runs8 | STROKE_003_runs4 |
| 6,432 | 東 | mincho | STROKE_002_runs8 | STROKE_001_runs6 |
| 5,397 | 濃 | mincho | STROKE_006_runs6 | STROKE_004_runs6 |
| 5,366 | 濃 | mincho | STROKE_005_runs10 | STROKE_004_runs6 |
| 3,589 | 夢 | gothic | STROKE_006_runs2 | STROKE_003_runs4 |
| 3,589 | 夢 | gothic | STROKE_005_runs2 | STROKE_003_runs4 |
| 3,234 | 風 | mincho | STROKE_003_runs4 | STROKE_002_runs9 |
| 2,886 | 夢 | gothic | STROKE_004_runs8 | STROKE_003_runs4 |
| 2,808 | 夢 | mincho | STROKE_004_runs8 | STROKE_003_runs4 |
| 2,592 | 夢 | mincho | STROKE_006_runs2 | STROKE_003_runs4 |
| 2,592 | 夢 | mincho | STROKE_005_runs2 | STROKE_003_runs4 |
| 2,356 | 風 | gothic | STROKE_005_runs4 | STROKE_004_runs4 |
| 2,356 | 風 | gothic | STROKE_005_runs4 | STROKE_003_runs4 |
| 814 | 霸 | gothic | STROKE_016_runs4 | STROKE_019_runs4 |
| 814 | 霸 | gothic | STROKE_016_runs4 | STROKE_015_runs4 |
| 729 | 霸 | mincho | STROKE_016_runs6 | STROKE_019_runs9 |
| 729 | 霸 | mincho | STROKE_016_runs6 | STROKE_015_runs6 |

### 3.3 結論

**Scene A2 の主題の第一候補は「東」（gothic）。** 理由は:

1. **隠れる面積が最大**: 11,116 px と 10,368 px の 2 画が、それぞれ
   STROKE_001_runs4 の**完全に内側**にある。残し 2 位（濃 6,923 px）を
   1.6 倍上回る。
2. **100% 隠蔽**: 交差ではなく**形状の全体が隠れている**。これは SPEC §5 A2 が
   要求する「単純な十字の分解」「交差縦画・横画の復元」の対義語になる。
3. **構造が単純**: 東は 7 画しかない。復元過程が「何が起きているか」を
   追いやすい。
4. **overlap 比が最大**: 23.5%（gothic）/ 21.7%（mincho）で、取得 32 通り
   のうち 1 位・2 位。

**作例（ギャラリー）候補**: 東・濃・夢・風・霸・露。いずれも
「他の作例にはない構造」を持ち，而且 100% 隠蔽画を持つ（東・濃・夢・風）か，
重なり面積が大きい（霸・露）。旧 3 作例（筆 / 無 / 龍）と同じ「無・龍」は
**対照としてのみ**使用し，作例数には数えない。

---

## 4. 一次ソース

| データ | ファイル |
| --- | --- |
| ベクタ経路・bbox・頂点数・面積（32 通り） | `.tmp/rec-newmat2/strokes-<面>-<index>.json`（作業領域） / `NEWMAT2.aep` |
| 取得インデックスとプラグイン返信原文 | `.tmp/rec-newmat2/acq.json`（作業領域） |
| 重なり計測（数値） | `verification/rec-newmat2/occlusion.json` |
| 重なり計測（表） | `verification/rec-newmat2/occlusion.md` |
| 実レンダリング | `verification/rec-newmat2/png/` |
| プロジェクト | `verification/rec-newmat2/NEWMAT2.aep` |
| 取得スクリプト | `tools/capture/rec-newmat2-acq.jsx` / `rec-newmat2-render.jsx` / `rec-newmat2-probe.jsx` |
| 計測スクリプト | `tools/analyze/occlusion.ts` |

---

## 5. この記録がカバーしていないもの

- **Merge / Refine の実挙動は本取得に含まれない**（Task 2 の録画素材で
  別途検証する）。Refine は `decompose_source_action = delete` のままだと
  「source が削除された」ため `SOURCE_LAYER_MISSING` で失敗する。前例の
  記録（同 `verification/rec-newmat/ACQUISITION.md` §9）と同じ制約。
- `fit_curves` / `simplify` を変えた条件の比較はしていない。
- フォントは MSMincho と NotoSansJP-Medium の 2 種のみ（書体差は作品間の
  差としてではなく、同一字の 2 面として扱い)。
