const fs = require("fs");
const p = "verification/goal/README.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => {
  if (!b.includes(a)) { console.error("NF:", a.slice(0, 60)); process.exit(1); }
  b = b.replace(a, c);
};
rep("| b22 | `pv-r36.mp4` |",
    "| b23 | `pv-r37.mp4` | **盲レビュー**（同手順）: `sheets-r37/` 全 7 枚を 4 名が盲評価（`verification/goal/reviews-b23/`）。初回は Copilot CLI の credential timeout で失敗、`COPILOT_GITHUB_TOKEN` で再実行 | 約 12 件の指摘。**新たな実害は 0 件**。E 終盤への指摘は r36/r37 の再設計後も同軸で残る（知覚残課題）。新規の実質指摘は「深解の分離が stroke ではなく部首に見える」（行 116）。処分は下の「b23 の指摘と対応」 |\n| b22 | `pv-r36.mp4` |");
rep("### 独立レビューが**示さなかった**もの（WITHIN SCOPE の残存リスク）",
`### 候補 r37 の盲レビュー（b23、Copilot CLI）が残した指摘の処分

r37 に対して 4 名が \`sheets-r37/\` を盲評価（\`verification/goal/reviews-b23/\`）。
r37 の変更は hold push 11%・reprise 0.54・退場 spread/寿命の延長。

| # | 指摘（要約） | 対象 | 処分 |
| --- | --- | --- | --- |
| 115 | 「0.0–1.75s 巨大な字片が右端で切れ、方眼が説明文と競合」 | A1 | **仕様どおり＋素材**（行 91・未達 7–9。A1 は確定映像の保護対象） |
| 116 | 「2.0–3.5s 赤い縦棒と黒い横棒がほぼ同じ位置で止まる」 | A2 | **仕様どおり**（交差 hold は G1 設計、A2 運動率 1.000） |
| 117 | 「4.0–5.75s 手順パネルがほぼ静止、拡大表示が文字に重なるだけで stroke 復元が追いにくい」 | B | **仕様どおり＋残課題**（行 70・未達 10） |
| 118 | 「6.0–7.75s highlighted diagram で stroke-by-stroke の cause/effect がない」 | B | **仕様どおり＋残課題**（同上） |
| 119 | 「9.75–10.75s 深解の分離が stroke ではなく部首（radicals）に見え、売る能力と違うことを示唆」 | C 作例 02 | **要オーナー判断**。深解の分離は実 Restro 出力の stroke 群（\`scene-c-stroke-semantics.test.ts\` が 13 piece を固定）だが、画面上は部首単位の大きな塊に読める。素材の分解能に起因し、PV 側で stroke を増やすことはできない（G5: 実出力のみ）。表現の強調方法はオーナー判断へ |
| 120 | 「11.5–11.75s translucent UI が faint で legible な operational proof がない」 | C→D | **残課題**（行 72・85・97・100・109 と同一事象） |
| 121 | 「12.0–12.5s Decompose が blurry で大きな空パネル」 | D | **素材**（行 73・86・98・110 と同根拠） |
| 122 | 「12.75–15.25s layer rows と選択ハンドルが密集し proof が埋もれる」 | D | **素材＋残課題**（行 74・87・99 と同根拠） |
| 123 | 「15.5–17.25s 返ってきた字と赤 stroke が約 1.75 秒ほぼ同じ pose で frozen hero frame」 | E hold | **残課題（8 系統目）**。r36/r37 で push-in・分離継続・退場延長を実施したが知覚は変わらず。これ以上の定数増量は G4（階層の揺れを増やさない）と衝突するため、hold の短縮など構成変更はオーナー判断へ |
| 124 | 「17.5–17.75s ghost fragments → 小さく回転した stack へ abrupt、readable transition なし」 | E 退場 | **残課題**。r37 で退場を延長済み。mark への遷移の知覚は b22/b23 で改善が見られない — オーナー連続視聴で判断 |
| 125 | 「18.25–19.75s end card が almost unchanged で parked、motion finish がない」 | E 終盤 | **残課題（8 系統目）**。end push 6.5%・reprise 分離継続を実装済みだが知覚は残る。最終構成の評価はオーナー判断へ |

### 独立レビューが**示さなかった**もの（WITHIN SCOPE の残存リスク）`);
fs.writeFileSync(p, b);
console.log("done");
