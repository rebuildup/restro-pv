const fs = require("fs");
const p = ".probe/prbody.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => { if (!b.includes(a)) { console.error("NF:", a.slice(0,60)); process.exit(1); } b = b.replace(a, c); };
rep("| 候補映像 | [`verification/pv-r34.mp4`](https://github.com/rebuildup/restro-pv/blob/23/verification/pv-r34.mp4) |",
    "| 候補映像 | [`verification/pv-r35.mp4`](https://github.com/rebuildup/restro-pv/blob/23/verification/pv-r35.mp4) |");
rep("| production SHA | [`0baba12`](https://github.com/rebuildup/restro-pv/commit/0baba12) |",
    "| production SHA | [`da44f24`](https://github.com/rebuildup/restro-pv/commit/da44f24) |");
rep("| MP4 SHA-256 | `48283efccfdf8643746ab4df52c408721289310b93f8abef6e22e981fa2d5de1` |",
    "| MP4 SHA-256 | `aab5bb7db0861269033e2ff4e8268b0ca456b4498f8ccdcf9c211995f84d29fc` |");
rep("Codex r10 は Dec 7 リセット後に `sheets-r34/` を対象に実行予定",
    "Codex r10 は Dec 7 リセット後に `sheets-r35/` を対象に実行予定");
b += `
## 2026-12-02 ラウンド（pv-r35）

- **r35 の実装対応**: Scene B の拡張カード outline を glyph の背面へ移動（\`SceneB.tsx\`）。bleed する画と枠線の交差で「パネル枠が 1px ヘアラインで文字を切る」読みを解消。未達 12 の残部へ対応（production \`da44f24\`）。
- **証拠**: \`series-r35\` / \`sheets-r35\` / \`motion-r35\`（cuts 178、frozen 8 対/5 区間、dead 61 対/20 区間、E 運動率 0.963）/ \`measurements-r35\`（black 0）/ \`continuity-r35\` / \`layout-verify-r35\`（9/9 SSIM 1.000000）/ \`evidence-r35.json\`。音楽同期は不変（onset RMS 81.6ms / pulse 67.6ms）。
- **盲レビュー b21（pv-r35、Copilot CLI、全 7 シート・4 名）**: 約 13 件の指摘、**新たな実害 0 件**。r35 の変更区間（B のカード枠とグリフの前後関係）への直接の苦情なし。全件を索引の処分表（行 91–103）で処分。
- 残る開いた論点: E 終盤の「静的/inert」評価（b21 で 7 系統目）、C→D の faint overlay、グリッドがカード下に透ける仕様の知覚、#4 の実機記録解像度制約。Codex r10 は quota リセット（Dec 7）後に \`sheets-r35/\` を対象に実行予定（retry 武装済み）。
`;
fs.writeFileSync(p, b);
console.log("ok");
