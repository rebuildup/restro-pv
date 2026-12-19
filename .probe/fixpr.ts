const fs = require("fs");
let b = fs.readFileSync(".probe/prbody.md", "utf8");
const oldTbl = `| 候補映像 | [\`verification/pv-r32.mp4\`](https://github.com/rebuildup/restro-pv/blob/23/verification/pv-r32.mp4) |
| production SHA | [\`44074e9\`](https://github.com/rebuildup/restro-pv/commit/44074e9) |
| MP4 SHA-256 | \`daac53d41d6942185e009d2243b648e56cca4184ec059e2b2b730edcc770ed22\` |`;
const newTbl = `| 候補映像 | [\`verification/pv-r33.mp4\`](https://github.com/rebuildup/restro-pv/blob/23/verification/pv-r33.mp4) |
| production SHA | [\`ea80770\`](https://github.com/rebuildup/restro-pv/commit/ea80770) |
| MP4 SHA-256 | \`a7fc2811cec40dd533dc2ed4a4926bb23e1d0811a56876407076e96a11ab5ea9\` |`;
if (!b.includes(oldTbl)) { console.error("table not found"); process.exit(1); }
b = b.replace(oldTbl, newTbl);
const marker = "**PR #27 は Draft のまま。** 連続視聴・実聴は未実施（索引の P4 に明記）。";
const add = marker + `

---

## 2026-12-02 ラウンド（pv-r33）

- **r33 の実装対応**: Scene B の工程カード ink を \`cardInkFor(k)\` クロスフェード化（r32 盲レビュー未達 2「青→黄土の 1 フレーム反転」）、Scene C の \`sceneOpacity\` ランプを \`1 - seg(rel, 3.8, 3.96)\` に変更し入ってくる D 窓が先に確立してから gallery が減衰（未達 6「AE パネルが 40% で重なり灰の塊」）。
- **証拠**: \`series-r33\` / \`sheets-r33\` / \`motion-r33\` / \`measurements-r33\` / \`continuity-r33\` / \`layout-verify-r33\`（9/9 SSIM 1.000000）/ \`evidence-r33.json\`。black 0、freeze は設計上のホールドのみ。
- **未達項目の実測処分**: 未達 1（B 右端 crop）は r33 実測で再現せず（ink 最大 x=1049 = パネル罫線）、未達 5（D 末尾静止）は diff 0.69–2.75 で静止でない、未達 7（A1 右端 crop）は \`SHOTS.title\` の意図的構図。未達 3・8–11 は既存の仕様/素材/保護処分へ整理。
- **盲レビュー b16–b19（pv-r33、Copilot CLI の画像対応モデル、全 7 シート）**: 約 15 件の指摘、新たな実害 0 件。全件を索引の処分表（行 68–78）で処分。Codex r10 は quota 切れ（Dec 7 リセット）で保留、retry は武装済み。
- 残る開いた論点: E 終盤の「静的/inert」評価（5 系統のレビューが反復、G4 の節度との兼ね合いでオーナー判断）、C の牛退出運動、B のヘアライン枠/グリッド重なり。`;
b = b.replace(marker, add);
fs.writeFileSync(".probe/prbody-new.md", b);
console.log("ok", b.length);
