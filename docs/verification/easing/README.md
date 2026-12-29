# R22　1080px原寸でのAE比較

**対象3系列の全100枚で最大輪郭差0.25px。基準は0.5pxのまま。** TypeScriptで計算した動きをAEでプリレンダーし、RemotionのCompViewで合成した結果。SVG単独の合格でも、完成MP4の全画素がAEと同一という意味でもない。

R21の「旧1080pxは全面黒」を撤回する。透明な部分のRGBだけを見ていた。256段階のアルファを白に合成すると有効だった。旧540pxのf018の29.26pxは文字の移動量ではない。原寸の[SVG単独](native/svg.json)ではf018が0.354px、最大はf020の7px（527.5, 541.75）、26/36枚が超過した。[修正前の差分](native/svg-difference.png)

| 全対象層の比較（24fps） | 最大値の例：f、座標 | 重心差最大 / 速度差最大 | 差分 |
| --- | --- | --- | --- |
| [hero 16層 f000–035](native/hero.json) | f000 (504.5, 223.25) | 0 / 0 | [画像](native/hero-difference.png) |
| [Baseline 13層 マスクなし f160–191](native/position.json) | f160 (1018.75, 298.75) | 0.009 / 0.009 | [画像](native/position-difference.png) |
| [Baseline 13層 マスクあり f160–191](native/ink.json) | f160 (985, 938.5) | 0.007 / 0.004 | [画像](native/ink-difference.png) |

両側とも1080×1080、フレーム時刻はf/24。輪郭は4倍補間した格子上の双方向最大距離。サイズ違い、白地や墨のない画像、欠番は合格にしない。全面黒を入れた負例はf000で拒否した。Baselineは両側とも複製上で8秒まで延長、不透明度を100%に固定して移動区間を検査した。これはB本編の置換ではない。画像の初回描画ではink f179の下部が欠けたため、フレームごとに画像要素を作り直し同期デコードを指定。全系列を再出力し、f179も0.25pxだった。

[評価値](parity.json) は親NullのX/Y回転144値、最大差0。旧採取の欠損を同じAEPの[AE実測系列](../master/motion.json)で補った。補完なしでは比較0・欠損144で失敗する。全層の全プロパティ144値という意味ではない。[境界の既測値](boundaries.json) は740点、超過0。形状・親子投影・マスクはAEの機能を共有し、移植側は各層XYとheroのZ回転を別コンポに設定する。24fps格子外や対象の一部だけを描く場合はSVGに戻る。

## 追試

1. `bun tools/verify/easing/plates.ts probe` でハッシュ照合済みのコピーを作り、空のAEで `.tmp/runs/probe/plates.jsx` を実行する。result.txtの6系列とcompleteを確認。ae-* は元の動き、port-* は移植側の計算値を使う。画像を更新するときはport-* のみを assets/motion/系列/g⌊f÷8⌋/f番号.png に配置する。
2. `bun tools/sync-assets.ts` の後に `node tools/verify/easing/native.ts browser` を実行する。probe、browserは未使用の名前を選ぶ。
3. 以下で評価と輪郭を別々に検証する。旧pixel-parity-*.jsonは比較条件の異なる過去資料。

~~~sh
bun tools/verify/easing/parity.ts --reference docs/verification/easing/ae-reference.json --motion docs/verification/master/motion.json --out .tmp/runs/probe/parity.json
for s in hero position ink; do
  bun tools/verify/easing/pixels.ts --native-set "$s" --ae-dir ".tmp/runs/probe/ae-$s" --ae-glob 'f*.png' --port-dir ".tmp/runs/browser/$s" --port-glob 'element-*.png' --out ".tmp/runs/browser/$s.json" || exit 1
done
~~~

## R21の調査記録（旧540px比較）

`pixel-parity-hero.json` の突出誤差（f018: 29.26 px、f020: 25.53 px、f011: 15.35 px）は、runs4–6 群でベクター上ほぼ接する隣接フィルの共有辺で、約 0.3–0.5 px の縁位置差が距離変換で増幅されたものと特定した。以下の切り分けを実機 AE isolate レンダーで行った（`.tmp/r20/`）。

- **単層形状は AE と一致**: master f018 で全16シェイプ層（index 239–254）を AE・ポート双方で単層 isolate レンダーし、インクマスクの chamfer 距離を比較。全層で最大 1.0 px・平均 ≤0.012 px（ほぼ画素一致）。l249 は f001/004/005/006/013/018/024/025/030 の9フレームでも同様に一致。幾何評価（静的頂点＋トランスフォーム）に系統的な誤りはない。
- **欠落レイヤーなし**: f018 の継ぎ目点 (704.5, 398) を全層の評価済みパスに対して走査し、どの層の塗りもその点を含まないことを確認（符号付き winding で検証）。union fill の結合パスでも同一点で winding=0 であり、ルール混在による相殺穴もない。
- **継ぎ目の実体**: 層250（nonzero）の右辺 x≈703.58 と層249（evenodd）の左辺 x≈704.91 の間に約 1.3 px の実ベクター隙間が AEP データ上に存在する。AE 側も同じ隙間を持つが、両側の辺の AA 被覆が重なって見かけ上埋まる。ポート側では 249 の縁が AE より約 0.4–0.5 px 右にあり（単層 isolate の輝度プロファイルで確認: x704 列の被覆 AE≈24% / port≈0.4%）、両側の AA 寄与が不足して白く残る。この 0.4–0.5 px は単層 chamfer では検出限界以下の局所的な縁差で、トランスフォーム評価・ラスタライザ AA の差が複合した残差と判断する。
