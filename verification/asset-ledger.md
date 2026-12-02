# 素材台帳（r51 候補）

GOAL P3 の要求: 実際の出所・機能・作品・収録区間・採用先を対応させる。
「収録区間」は元動画のフレーム範囲（24fps）。「採用先」は
`video/src/` のどの scene / work がその素材を使うか。

## 実機収録（After Effects 2027 + Ae_Restro 0.7.2.0）

| 素材 | 出所 | 機能 | 収録区間 | 採用先 |
| --- | --- | --- | --- | --- |
| `assets/rec/ae-decompose-ui.mp4` | REC-FUNC とは別の既存テイク（403f） | Decompose 実操作 | 全編 | Scene D `W_DECOMPOSE` の旧素材（現在は take2 を使用） |
| `assets/rec/ae-decompose-take2.mp4` | `verification/rec-func/run_func_take.py` mode=decompose、`REC-FUNC.aep` | Decompose | rc=0 の全編 | Scene D `W_DECOMPOSE`（viewer ROI + layer-list ROI） |
| `assets/rec/ae-merge-ui.mp4` | 同上 mode=merge（CMDS 5151） | Merge（13→1 層へ統合を reply で確認） | 全編 | Scene D `W_MERGE` |
| `assets/rec/ae-refine-ui.mp4` | 同上 mode=refine（CMDS 5152、初回 rc=3 のため再収録） | Refine（items=8 created=8 removed=4） | 全編 | Scene D `W_REFINE` |
| `assets/rec/ae-stroke-edit-ui.mp4` | 同上 mode=stroke（STROKE キーフレーム編集） | 筆画の独立編集（機能ではなく stroke 独立性の証明） | 全編 | Scene D `W_STROKE` |
| `assets/rec/ae-panel-ui.mp4` | 同上 mode=panel（CMDS 5149、Restro パネル呼出） | パネル表示 | 全編 | **未採用** — 収録時にパネルボタンが画面へ安定して写らず（audit-take.py で buttons=[]）、誤認防止のため Scene D の窓には使わない。キャプションはシーン側のラベル |

収録の事実関係（reply items/created/removed、canvas ROI、ボタン検出）は
`verification/rec-func/audit-take.py` の出力と `run_func_take.py` の
ログに固定。4 テイクはそれぞれ別のプラグインコマンドを実行した独立操作
であり、同一操作の別クロップではない。

## 実機分解（After Effects + Decompose、ダンプ済み CompSpec）

| 素材 | 出所 | 機能 | 採用先 |
| --- | --- | --- | --- |
| `pv/generated/` NEWMAT 系（`NEWMAT 無` idx74–75） | `verification/rec-newmat/` の実機分解ダンプ（初回取得、12 画） | Decompose | 「無 mincho」作例の名前解決先（NEWMAT2 の同名 comp より先勝ち） |
| `pv/generated/` NEWMAT2 系 32 comp（index 76–107、16 文字 × gothic/mincho） | `verification/rec-newmat2/NEWMAT2.aep` + `occlusion.json` | Decompose + 重なり計測 | Scene C 作例「夢」（idx81）と「龍」（idx104）に採用済み。「無 mincho」は同名 comp が rec-newmat 由来（idx75）と NEWMAT2（idx79）に重複し、`compByName` の先勝ちで idx75 が解決される（実害は軽微だが名称衝突として記録）。**A2 題材候補**として `verification/a2-subject/` に東の計測を固定 |
| `bunkai` runs4 | 元 AEP の既存分解 | Decompose | Scene C 作例「深解」（STAGE） |
| `PV glyph` FUDE S01..S13 | 元 AEP | — | Scene C 作例「墨帖」（SHEET） |

## その他

| 素材 | 出所 | 採用先 |
| --- | --- | --- |
| `assets/images/samune-v1-master.png` | 確定サムネイル（正本） | A1 冒頭・E 終着の構図正本 |
| `assets/audio/drums-and-somps-background-music-458414.mp3` | Pixabay | BGM（`verification/music-r44.json` で実測済み） |
