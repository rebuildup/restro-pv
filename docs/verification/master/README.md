# Restro PV R22 — 選択した筆画の統合と原寸比較

[20秒の本編](preview.mp4) ・ [全編一覧](contact-sheet.webp) ・ [独立初見](review-log.md) ・ [再生記録](playback.json) ・ [品質ゲート](gates.md)

**監督再監査用。受入未確定。** R19・R20の説明を訂正する。旧テイクの赤いバーは背景にもあり、13画の選択を示さない。新しい実機収録では下段の名前列で4行が明るくなり、1行にまとまる。追加の連続画像では対象を特定できたが、初見で上下に視線が分かれる点は残る。

## P0　候補の識別

制作変更 [05724b2](https://github.com/rebuildup/restro-pv/commit/05724b248278af237ef98450746366711b94a19b) ・ [素材の同期結果](../render-assets.json)。本編は3,786,923 B、H.264、1080×1080、24fps、480枚、AAC 48kHzステレオ。SHA-256 は `173d3df25deb215671a365131fc195952791a7291e2301ecb0561b5127f28db5`。評価対象はこのMP4。出力後、同じPNGを8枚ずつまとめるパス変更が入ったため、制作コミットから再出力したものとは区別する。[確認範囲](gates.md)

再現はリポジトリ直下で `bun install --frozen-lockfile` → `bun tools/sync-assets.ts`。続いて video ディレクトリで `node ../node_modules/@remotion/cli/remotion-cli.js render src/index.ts PV-Master ../.tmp/preview.mp4 --codec=h264 --audio-codec=aac --concurrency=3 --bundle-cache=false` を実行する。

## P1・P2　全編と構図（G1・G2・G3・G4）

表とストリップは提出MP4の復号画像。左上から右へ4列×3行、4f 間隔。退場は別途2f間隔。[一覧](contact-sheet.webp) は同じ構成から別途描画した18枚の6×3シート。

| 区間 | 証拠 |
| --- | --- |
| [000–044](view-01.webp)・[048–092](view-02.webp) | A1「解」→A2「角」の押し込みと一致カット |
| [096–140](view-03.webp)・[144–188](view-04.webp) | A2→B。「筆」の分解と B 前半 |
| [192–236](view-05.webp)・[240–284](view-06.webp) | B 後半→C 作品群の上送り |
| [288–332](view-07.webp)・[336–380](view-08.webp)・[358–380 退場](exit.webp) | C→D 実機2窓→E 退場 |
| [384–428](view-09.webp)・[432–476](view-10.webp) | E1 組上げ・保持・退場・冒頭構図への帰還 |

モーションストリップ: [A1→A2](strip-a.webp)・[A2→B](strip-ab.webp)・[B](strip-b.webp)・[B 隠れ先端の充填](strip-b2.webp)・[C1](strip-c1.webp)・[C2](strip-c2.webp)・[C3](strip-c3.webp)・[D 分解](strip-d1.webp)・[D 統合の選択→結果](strip-d0.webp)・[D 統合保持・退場](strip-d2.webp)・[D 退場](strip-d3.webp)・[E](strip-e.webp)。


## P3　製品操作と運動

上段は [Decompose](../../../assets/rec/decompose-drag.mp4)、下段は [Mergeの全尺](merge-take.mp4) と [採用素材](../../../assets/rec/merge-selection.mp4)。上下は別操作。各窓内の字形と一覧は同じ時刻。全尺は実機AE 2027の録画を24fps化した1,230枚で、個人パスが映る上端44pxだけを除いた。採用素材は全尺f360–779。選択の合成はない。

| 本編 | 採用素材 | 全尺 | 下段の名前列 |
| --- | --- | --- | --- |
| f314 | 24 | 384 | 4行の選択前 |
| f315–339 | 25–367 | 385–727 | STROKE_012/011/010/009 が明るく、008以下は暗い |
| f340 | 369 | 729 | 作成途中の Shape Layer 1 |
| f342–358 | 372–388 | 732–748 | Ae_Restro merged shape の下に STROKE_008 以下が残る |

[本編の対応](../../../video/src/scenes/SceneD.tsx) は選択中の待ち時間を短縮している。実機では REC-FUNC のコピーでID 215–212の選択を再確認してコマンド5008を実行。全15層から12層へ変わり、対象外の9画、SOURCE 筆、BGが残った。録画時、操作許可が下りなかった後に別経路でスクリプトエラーダイアログを閉じた。以降の操作は作業用コピーに限定した。

A2は「角」の一画、Bは交差部を補ってから分離する「筆」、Cは画ごとの作例。[原寸比較と再生成手順](../easing/README.md) にAE評価値、投影後の輪郭、SVG単独との差を分けて記載した。

## P4　等速再生と視覚評価

音量35、WASAPI、音声同期で全編を1倍再生。起動込み21.197秒、音声時計0.10–19.96秒、A/V差の絶対値は最大43ms、終端2ms。ドロップ1。別途測った音声ピークは−1.82dB、−40dB以下が0.5秒以上続く区間はなかった。スピーカーの実音、聴感上のバランスや音とカットの気持ちよさは未確認。

[独立初見評価](review-log.md) は映像の復号画像を使った。製品の主旨と部分統合は伝わったが、画数の識別には追加確認を要した。音声付きの連続視聴による判定ではなく、視線の競合が解消したとは判定しない。
