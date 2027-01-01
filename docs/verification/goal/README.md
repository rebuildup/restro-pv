> [全編再構成版の本編と検証記録](revision/README.md) を参照。以下は #49 で不受入となった 0615165 の記録。

# Restro PV｜一画の復元から、作品と実機操作へ

改訂 #49 の再評価を同じ映像で追試できるよう、本編・復号画像・実測記録を一緒に保存する。

[音付き本編・20秒](film.mp4) ｜ [改訂 #49](https://github.com/rebuildup/restro-pv/issues/49) ｜ [SPEC](../../SPEC.md) ｜ [GOAL](../../GOAL.md)

**Draft #27・独立初見と精査を実施。音付き等速での知覚は未確認。** 別の評価者が仕様を読む前に4工程、10字、分解と統合、販売先を挙げた。初見は静止画40枚で、各作品の動きや音との関係をすべて追えたわけではない。受入済みとはしない。

## P0｜制作版と再現手順

[制作 f6b3795](https://github.com/rebuildup/restro-pv/commit/f6b37958cfe9f4b3bf021667258bf6a0fcd97ba7) から書き出した [PV-Master](film.mp4) が初見・精査・測定の共通対象。SHA-256 は `629475f1fc5d8a8a54749c47133baefa6912f331cbb78c1c9304accf4dc70838`。[映像と音声](streams.json) は1080×1080、24fps、480f、H.264、AAC 48kHzステレオ。映像20.000秒、音声20.011秒。[同期記録](../render-assets.json) は178点。Windows、Remotion 4.0.544、Chrome for Testing、IPv4で描画した。証拠の追加は制作版の後続コミット。

```sh
bun install --frozen-lockfile
bun tools/sync-assets.ts
cd video
node ../node_modules/@remotion/cli/remotion-cli.js render src/index.ts PV-Master ../.tmp/review.mp4 --codec=h264 --audio-codec=aac --concurrency=2 --bundle-cache=false
```

## P4｜独立初見で伝わったこと（G1〜G5）

仕様や制作意図を渡さず、[前半](blind-01.webp) と [後半](blind-02.webp) を順に提示した。各面は左上から横に4枚×5行、f000から12fおき。以下は照合前の回答の要旨。

- 0〜4秒：「解」の左上が離れ、重なっていた部分が赤くなる。先端だと分かったのは後の工程を見てから。
- 4.5〜7.5秒：輪郭を解析、輪郭線を延長、隠れた先端を推定、一画として再構成。「筆」の短い赤い画が青い横画の奥まで形を持って取り出される。
- 8〜12秒：「無・東・森・夢・風・露・織・書・舞・筆」を列挙。青い円の中で「風」の内側が回る。全作品の個々の動きまでは追えなかった。
- 12.5〜15.5秒：元の字から複数の STROKE レイヤーができ、選んだ画を Restro: Merge でまとめて右下に動かせる。アニメーションまで自動かどうかは不明だった。実際には作例の動きは制作者が付けている。
- 16〜19.5秒：「中」の赤い縦画から告知が組み上がり、BOOTH 販売中と読める。「解」に戻る。価格と購入URLは見えなかった。

## P1・P2｜同じ評価者による正本照合と原寸確認（G1〜G3）

初見回答を固定してから仕様を開示した。以下の各面は本編を3f間隔で復号し、左上から横に4枚×4行、1枚540px。括弧内の f は原寸画像へのリンク。

| 連続画像 | 精査で見えたことと限界 |
| --- | --- |
| [0〜2秒](strips/strip-01.webp)・[2〜4秒](strips/strip-02.webp) | 立体の「解」から左上へ寄る。[f072](reference/f072.webp) の赤い斜めの端は横画と斜画の重なり。単純な十字ではない。「筆」への問いはコピーが支える。 |
| [4〜6秒](strips/strip-03.webp)・[6〜8秒](strips/strip-04.webp) | 黒で既出工程、赤で現在工程を示す。[f139](reference/f139.webp) の推定範囲が [f148](reference/f148.webp) で一画になる。本体とルーペは同じ先端。延長線から頂点を決める規則までは読めない。[f182](reference/f182.webp) は「筆」の端と工程名が抜ける途中で、新旧の赤が一瞬重なる。 |
| [8〜10秒](strips/strip-05.webp)・[10〜12秒](strips/strip-06.webp) | 「無」の点が並び「東」の縦画と払いが開く。[f216](reference/f216.webp) では「森」の枝と「夢」の畳まれた層が展開。[f244](reference/f244.webp) は「風」の回転と「露」の雨冠・下部の移動。「織」の色糸と「書」の横画が動き、「舞」の左右が開く。9.13〜9.50秒付近は送りが目立つ。 |
| [12〜14秒](strips/strip-07.webp)・[14〜16秒](strips/strip-08.webp) | [f294](reference/f294.webp) の「筆」の赤いまとまりが [f295](demo/f295.webp) から下窓で扱う対象。視線は先に上窓へ移る。[f306](demo/f306.webp) の実機 Decompose、レイヤー生成、[f329](demo/f329.webp) の上下の選択を確認。[f335](demo/f335.webp) で下窓が1層に変わり、再選択後に移動。[f372](demo/f372.webp) は上の横画が残り、下は4画が一体で移動。上は竹冠に寄るため、字全体と各選択点の軌道を同時には追いにくい。 |
| [16〜18秒](strips/strip-09.webp)・[18〜20秒](strips/strip-10.webp) | 「中」を組み上げ、[f405](demo/f405.webp) で販売告知と製品名が並ぶ。実演から告知へは別素材へのカット。赤い縦画を残して「解」が戻る。[冒頭](reference/f000.webp)・[末尾](reference/f479.webp)・[確定サムネ](../../../assets/images/samune-master.png) で左ロゴ、格子、右の字の傾きと見切れを比較できる。圧縮後の画素一致は主張しない。 |

## P3｜実素材と運動の対応（G2・G4・G5）

- [解の交差](../../../video/src/scenes/SceneA2.tsx) は kai-zoom の #13 と #19 が元の姿勢で重なる部分だけを赤くした。外形だけでは見えない端であり、他製品との性能比較ではない。[筆の解析](../../../video/src/scenes/SceneB.tsx) は [処理中間データ](../../../pv/generated/g04/c040.ts) の輪郭・延長・推定領域と S05/S06 を使う。「無」へ渡す赤は別の画で、同一形状の変形ではない。
- r50 の墨帖・深解・飛白の3作例に対し、[10作品の素材と画数](../../../video/src/design/sceneCworks.ts) は上段が無・森・風・織・舞、下段が東・夢・露・書・筆。[各画の演出](../../../video/src/scenes/SceneC.tsx) と送りを分け、f186〜294は上10.5、下9.5px/fで左へ移動。右端の再登場は数えない。[検査](../../../tests/scene-c_staging.test.ts) は両端が入る公称サイズと動作指定区間で同時展開が過半かを確認する。変形後の全画素や等速での認識率の測定ではない。
- [分解](../../../assets/rec/decompose-drag.mp4) は素材f0〜320、[統合](../../../assets/rec/merge-take38.mp4) はf105〜380の別収録。[編集点](../../../video/src/scenes/SceneD.tsx) は各窓内のビューアとレイヤーで共通。上は複数の斜画を選んで動かし、下は4画を統合後に選び直し、残り9画を動かさない。[収録ログ](take38.txt) の selected 4 と、AEで実行したコマンド名 Restro: Merge は編集字幕。下窓のボタンクリックを撮影したものではない。[告知](../../../video/src/scenes/SceneE.tsx) は BOOTH と販売中の実復元データ。
- [元の運動と式](../master/motion.json)・[合成前の連続輪郭](../easing/native/opening.json) は変更していない3D素材の実測。[本編での再照合](opening.json) はf000〜053とf082〜098の71枚。右側暗部の重なり率は最低0.8854（f036）。f082〜098のAE実測との差はスケール最大9.0×10⁻¹²ポイント（f084）、位置8.0×10⁻¹¹px、回転2.5×10⁻¹¹度未満（いずれもf095）。[共通の色・書体](../../../video/src/design/tokens.ts) と [時間曲線](../../../video/src/design/easing.ts) を使い、森は枝の根元、舞は左右の足元を支点とした。AEと共用する投影と新規演出の区別は [比較条件](../easing/README.md) を参照。

## 全層版と音の比較（P4・G5）

[元AEP全層・元音声](../master/original.mp4)（SHA-256 `1c2709a3dda2c4bfc06b02c7b85d8c81ebc2c05e0804ea8dfa9b88ff06172bf7`）の [20fごとの画像](reference/original-grid.webp) では、色が切り替わる「筆」に工程が積み上がり、その後も「筆」の縦送りが続く。本編は交差に色を絞り、作品群を二段で横へ送る。最後は元の大きな「筆」ではなく、告知の画を解いて冒頭の「解」に戻す。

FFmpeg 9.0.2 の `-re -af ebur128=peak=true -f null -` で両方を全編復号した。[元音声](source-audio.txt) は−12.1 LUFS、真のピーク+3.5 dBTP。[本編](film-audio.txt) は−14.6 LUFS、−1.8 dBTP。瞬間ラウドネスは統合後の14.1秒で−18.3 LUFS、告知へ切り替わった15.7秒で−11.2 LUFS、末尾で−27.2 LUFS。音量の変化であり、個々の操作に効果音が付いた証拠ではない。

P0 は PROVED。P1〜P3 は記載した画像・実測範囲で確認。P4 は IN_PROGRESS。等速入力での復号はスピーカー出力や連続した視聴・聴取に代わらない。音と動きの一体感、等速時の読みやすさは未判定。型検査と作例テスト5件は制作版で成功。全52件は直前の `3b537d4` で成功し、制作版の lint はエラー0、警告35件。
