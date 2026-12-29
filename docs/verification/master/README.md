# Restro PV R23 — 筆画を動かしてから、選んだ4画をまとめる

[20秒の本編](preview.mp4) ・ [全編一覧](contact-sheet.webp) ・ [独立初見](review-log.md) ・ [再生記録](playback.json) ・ [品質ゲート](gates.md)

**Dは上段の移動が終わってから、下段の選択が始まる。** [監督判定](https://github.com/rebuildup/restro-pv/pull/27#issuecomment-8187149108)で受け入れた2本の実機映像を使い、注目する窓を切り替えた。実際にどこまで読み取れたかは[初見記録](review-log.md)を参照。

## P0　候補の識別

PNG再配置とD修正を含む[制作版 0dbbc8f](https://github.com/rebuildup/restro-pv/commit/0dbbc8f7f2e42c897b6224fad51ce11692519c62)から全編を再出力した。[素材114点](../render-assets.json)は同期先とバイト一致。本編は3,428,316 B、H.264、1080×1080、24fps、480枚、AAC 48kHzステレオ。再生と初見評価に使ったMP4のSHA-256は `bc954a7181bbedba349400045b00e84967ed602ecf0ba0559baa6f2750a0d32f`。

再現はリポジトリ直下で `bun install --frozen-lockfile` → `bun tools/sync-assets.ts`。続いて video ディレクトリで `node ../node_modules/@remotion/cli/remotion-cli.js render src/index.ts PV-Master ../.tmp/preview.mp4 --codec=h264 --audio-codec=aac --concurrency=1 --bundle-cache=false` を実行する。

## P1・P2　全編と構図（G1・G2・G3・G4）

表とストリップは提出MP4の復号画像。左上から右へ4列×3行、4f 間隔。退場は別途2f間隔。[一覧](contact-sheet.webp) は同じ構成から別途描画した18枚の6×3シート。

| 区間 | 証拠 |
| --- | --- |
| [000–044](view-01.webp)・[048–092](view-02.webp) | A1「解」→A2「角」の押し込みと一致カット |
| [096–140](view-03.webp)・[144–188](view-04.webp) | A2→B。「筆」の分解と B 前半 |
| [192–236](view-05.webp)・[240–284](view-06.webp) | C 作品群の上送りと各作例の動き |
| [288–332](view-07.webp)・[336–380](view-08.webp)・[358–380 退場](exit.webp) | C→D 実機2窓→E 退場 |
| [384–428](view-09.webp)・[432–476](view-10.webp) | E1 組上げ・保持・退場・冒頭構図への帰還 |

モーションストリップ: [A1→A2](strip-a.webp)・[A2→B](strip-ab.webp)・[B](strip-b.webp)・[B 隠れ先端の充填](strip-b2.webp)・[C1](strip-c1.webp)・[C2](strip-c2.webp)・[C3](strip-c3.webp)・[D 分解](strip-d1.webp)・[D 統合の選択→結果](strip-d0.webp)・[D 統合保持・退場](strip-d2.webp)・[D 退場](strip-d3.webp)・[E](strip-e.webp)。


## P3　製品操作と運動

上段は [Decompose](../../../assets/rec/decompose-drag.mp4)、下段は [Mergeの全尺](merge-take.mp4) と [採用素材](../../../assets/rec/merge-selection.mp4)。上下は別操作。各窓内の字形と一覧は同じ時刻。全尺は実機AE 2027の録画を24fps化した1,230枚で、個人パスが映る上端44pxだけを除いた。採用素材は全尺f360–779。選択の合成はない。

上段はf290–302で文字から筆画の行が増え、f314–323で竹冠の一部が左上へ離れる（上段素材f293–320）。払いの先まで枠内に収め、移動後はその状態を保つ。f323–328で明るさの強弱を入れ替え、下段では正面から見た文字の下部と、選択された行を大きく見せる。

| 本編 | 採用素材 | 全尺 | 下段の名前列 |
| --- | --- | --- | --- |
| f327 | 24 | 384 | 4行の選択前 |
| f328–336 | 25–33 | 385–393 | STROKE_012/011/010/009 が明るく、008以下は暗い |
| f337–341 | 357–367 | 717–727 | 待ち時間を切って同じ4行を保持 |
| f343 | 369 | 729 | 作成途中の Shape Layer 1 |
| f346–358 | 372–384 | 732–744 | Ae_Restro merged shape の下に STROKE_008 以下が残る |

[本編の対応](../../../video/src/scenes/SceneD.tsx) は選択中の待ち時間を短縮している。実機では REC-FUNC のコピーでID 215–212の選択を再確認してコマンド5008を実行。全15層から12層へ変わり、対象外の9画、SOURCE 筆、BGが残った。録画時、操作許可が下りなかった後に別経路でスクリプトエラーダイアログを閉じた。以降の操作は作業用コピーに限定した。

A2は「角」の一画、Bは交差部を補ってから分離する「筆」、Cは画ごとの作例。R22からの制作差分はDのみ。[原寸比較](../easing/README.md)は監督が受領したAEプリレンダー併用の3系列100枚（最大0.25px）を参照する。SVG単独や全編の画素一致を意味しない。

## P4　等速再生と視覚評価

音量35、WASAPI、音声同期で全編を1倍再生。起動込み21.130秒、音声時計0.07–19.94秒、A/V差の絶対値は最大47ms、終端2ms。ドロップは1枚で、12–15秒の記録では増えていない。別途測った音声ピークは−1.82dB、−40dB以下が0.5秒以上続く区間はなかった。スピーカーの実音、聴感上のバランスや音とカットの気持ちよさは未確認。

[独立初見評価](review-log.md)では、上段の移動から下段の選択・統合へ進む順番が伝わった。縮小表示でも複数行が1行になる変化は見えたが、初見で4画を数えられたとは言えない。上下が別々の実演か、一続きの操作かは判別しにくいとの指摘もある。いずれも復号画像への回答で、等速での視認性は未確認。
