const fs = require("fs");
let b = fs.readFileSync(".probe/prbody.md", "utf8");
const oldTbl = `| 候補映像 | [\`verification/pv-r33.mp4\`](https://github.com/rebuildup/restro-pv/blob/23/verification/pv-r33.mp4) |
| production SHA | [\`ea80770\`](https://github.com/rebuildup/restro-pv/commit/ea80770) |
| MP4 SHA-256 | \`a7fc2811cec40dd533dc2ed4a4926bb23e1d0811a56876407076e96a11ab5ea9\` |`;
const newTbl = `| 候補映像 | [\`verification/pv-r34.mp4\`](https://github.com/rebuildup/restro-pv/blob/23/verification/pv-r34.mp4) |
| production SHA | [\`0baba12\`](https://github.com/rebuildup/restro-pv/commit/0baba12) |
| MP4 SHA-256 | \`48283efccfdf8643746ab4df52c408721289310b93f8abef6e22e981fa2d5de1\` |`;
if (!b.includes(oldTbl)) { console.error("table not found"); process.exit(1); }
b = b.replace(oldTbl, newTbl);
const marker = "- 残る開いた論点: E 終盤の「静的/inert」評価（5 系統のレビューが反復、G4 の節度との兼ね合いでオーナー判断）、C の牛退出運動、B のヘアライン枠/グリッド重なり。";
const add = marker + `

---

## 2026-12-02 ラウンド（pv-r34）

- **r34 の実装対応**: Scene C 深解（\`SceneC.tsx\` StageCell）のカメラ drift（\`camRX/camRY\`）を hold 開始に合わせて s2 0.50–0.72 で 0 まで減衰。分離した構造が頁のターン前に静止へ落ち、未達 3「牛が画面外へ抜けて止まらない」へ対応（production \`0baba12\`）。
- **証拠**: \`series-r34\` / \`sheets-r34\` / \`motion-r34\`（cuts 184、frozen 8 対/4 区間、D 運動率 0.956）/ \`measurements-r34\`（black 0）/ \`continuity-r34\` / \`layout-verify-r34\`（9/9 SSIM 1.000000）/ \`evidence-r34.json\`。音楽同期は不変（onset RMS 81.6ms / pulse 67.6ms）。
- **盲レビュー b20（pv-r34、Copilot CLI 画像対応モデル、全 7 シート・4 名）**: 約 10 件の指摘、**新たな実害 0 件**。r34 の変更区間への直接の苦情なし。全件を索引の処分表（行 79–90）で処分。sheet07 末尾の「1 秒の黒」はシート生成の EOF 複写で、動画に黒 1 秒は存在しない（blackdetect 0 件）ことを明記。
- 残る開いた論点: E 終盤の「静的/inert」評価（b20 で 6 系統目）、C→D の faint overlay の知覚十分さ、B のヘアライン枠/グリッド重なり、#4 の実機記録解像度制約。Codex r10 は Dec 7 リセット後に \`sheets-r34/\` を対象に実行予定（retry 武装済み）。`;
b = b.replace(marker, add);
fs.writeFileSync(".probe/prbody-new.md", b);
console.log("ok", b.length);
