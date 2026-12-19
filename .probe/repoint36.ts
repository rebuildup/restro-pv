const fs = require("fs");
const p = "verification/goal/README.md";
const lines = fs.readFileSync(p, "utf8").split("\n");
// current-candidate region = lines 1..378 (1-based); review-history sections start ~379
const head = lines.slice(0, 378).join("\n");
let h = head;
const rep = (a: string, c: string) => {
  if (!h.includes(a)) { console.error("NF(head):", a.slice(0, 70)); process.exit(1); }
  h = h.replace(a, c);
};
rep("`verification/pv-r35.mp4`", "`verification/pv-r36.mp4`");
rep("| production SHA | `da44f24`", "| production SHA | `3d181d9`");
rep("| MP4 SHA-256 | `aab5bb7db0861269033e2ff4e8268b0ca456b4498f8ccdcf9c211995f84d29fc` |",
    "| MP4 SHA-256 | `676fb5c51b19104da88feb31ed91824837a9ad61c90119ed85b04a033e834fb9` |");
rep("verification/pv-r35.mp4 \\", "verification/pv-r36.mp4 \\");
rep("過去の候補（r19〜r34）", "過去の候補（r19〜r35）");
h = h.replaceAll("pv-r35", "pv-r36")
     .replaceAll("series-r35", "series-r36")
     .replaceAll("sheets-r35", "sheets-r36")
     .replaceAll("motion-r35", "motion-r36")
     .replaceAll("measurements-r35", "measurements-r36")
     .replaceAll("continuity-r35", "continuity-r36")
     .replaceAll("layout-verify-r35", "layout-verify-r36")
     .replaceAll("evidence-r35", "evidence-r36");
// metrics
rep("| カット（差 ≥ 1.5） | 178 |", "| カット（差 ≥ 1.5） | 203 |");
rep("**完全静止のフレーム対（差 < 0.005）** | **8 対 / 5 区間**。f1–f3（A1 開幕ホールド）、f186（= B→C の境界）、f236（Scene C の転換）、f288、f292–293（Scene D のレイヤー行が 1 行ずつ現れる間）。**2 フレーム以上続く完全静止は f1–f3・f292–293 の 2 区間**（f1–f3 は意図した開幕ホールド、f292–293 は Scene D の実記録どおりの行出現） |",
    "**完全静止のフレーム対（差 < 0.005）** | **10 対 / 5 区間**。f1–f3（A1 開幕ホールド）、f186–187（= B→C の境界）、f236（Scene C の転換）、f288、f291–292・f294–295（Scene D のレイヤー行が 1 行ずつ現れる間）。**2 フレーム以上続く完全静止は f1–f3・f186–187・f291–292・f294–295 の 4 区間**（f1–f3 は意図した開幕ホールド、他は Scene D の実記録どおりの行出現と場面境界） |");
rep("| 実質静止のフレーム対（差 < 0.12） | 61 対 / 20 区間。うち 4 対以上続くのは 7 区間（下表） |",
    "| 実質静止のフレーム対（差 < 0.12） | 63 対 / 20 区間。うち 4 対以上続くのは 7 区間（下表） |");
rep("| 場面ごとの運動率 | A1 0.822 / **A2 1.000** / B 0.678 / C 0.822 / D 0.956 / **E 0.963** |",
    "| 場面ごとの運動率 | A1 0.822 / **A2 1.000** / B 0.678 / C 0.822 / D 0.922 / **E 0.972** |");
// static interval table rows: update frame ranges for r36
rep("| f183–f187 | 7.65–7.81 | B→C の直前の 5 フレーム |", "| f183–f187 | 7.63–7.79 | B→C の直前の 5 フレーム |");
rep("| f213–f216 | 8.90–9.02 | C の 1 ページ目の書き終端と押しの開始 |", "| f213–f216 | 8.88–9.04 | C の 1 ページ目の書き終端と押しの開始 |");
rep("| f236–f239 | 9.85–9.98 | C の転換 1 の静止点（f236 は完全静止） |", "| f236–f239 | 9.83–9.99 | C の転換 1 の静止点（f236 は完全静止） |");
rep("| f443–f446 | 18.48–18.60 | E 終盤、購入プレート 3 行目の着地直後の settle（mark 書き終わり → CTA 行到着の lead-lag の終端） |",
    "| f291–f295 | 12.13–12.29 | Scene D のレイヤー行出現（実記録どおりの 1 行ずつの提示） |");
rep("r35 に継続。r10/盲レビューで知覚を検証する", "r36 に継続。r10/盲レビューで知覚を検証する");
// audio peak -1.8 -> -1.7
h = h.replaceAll("-1.8 dBTP", "-1.7 dBTP");
const tail = lines.slice(378).join("\n");
fs.writeFileSync(p, h + "\n" + tail);
console.log("done");
