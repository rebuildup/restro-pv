const fs = require("fs");
const p = ".probe/prbody.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => { if (!b.includes(a)) { console.error("NF:", a.slice(0, 60)); process.exit(1); } b = b.replace(a, c); };
rep("| 候補映像 | [`verification/pv-r35.mp4`](https://github.com/rebuildup/restro-pv/blob/23/verification/pv-r35.mp4) |",
    "| 候補映像 | [`verification/pv-r37.mp4`](https://github.com/rebuildup/restro-pv/blob/23/verification/pv-r37.mp4) |");
rep("| production SHA | [`da44f24`](https://github.com/rebuildup/restro-pv/commit/da44f24) |",
    "| production SHA | [`1463b61`](https://github.com/rebuildup/restro-pv/commit/1463b61) |");
rep("| MP4 SHA-256 | `aab5bb7db0861269033e2ff4e8268b0ca456b4498f8ccdcf9c211995f84d29fc` |",
    "| MP4 SHA-256 | `5e8d7dd468176df9803474d8f11c0891083e12e8b8da66b25e341b87250b3b3d` |");
rep("Codex r10 は quota リセット（Dec 7）後に `sheets-r35/` を対象に実行予定",
    "Codex r10 は quota リセット（Dec 7）後に `sheets-r37/` を対象に実行予定");
b += `
## 2026-12-02 ラウンド（pv-r36 / pv-r37）

- **E 終盤の再設計**（8 系統の独立レビューが「inert/静的」と読み続けたため、定数調整ではなく構成を変更）: r36 で hero hold にステージ中心への push-in・end push を 12px/1.8%→28px/6.5%・reprise mark 0.42→0.50・分離の継続を実装。b22 でなお「static poster」と読まれたため r37 で push を 11% へ倍増、reprise 0.54、退場 spread/寿命を延長（production \`1463b61\`）。
- **証拠**: \`series/sheets/motion/measurements/continuity/layout-verify/evidence-r37\`。E 運動率 0.963→0.972（105/108）、E dead pair 4→3、終盤静止区間 f443–f446 消失。layout-verify 9/9 SSIM 1.000000、音楽同期不変（RMS 81.6ms）。
- **盲レビュー b22（r36）/ b23（r37、Copilot CLI、全 7 シート・各 4 名）**: 計約 21 件の指摘、**新たな実害 0 件**。E 終盤の「静的」知覚は再設計後も残り、8 系統の反復指摘として索引でオーナー判断の残課題に整理。新規の実質指摘として「C 作例 02 の分離が stroke ではなく部首に見える」（実 Restro 出力由来・G5 の制約）を記録。
- 残る開いた論点: E 終盤の知覚（hold 短縮などの構成変更はオーナー判断）、C→D faint overlay、深解の分解能、#4 の実機記録解像度制約。Codex r10 は quota リセット後に最新候補を対象に実行予定。
`;
fs.writeFileSync(p, b);
console.log("ok");
