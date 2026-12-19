const fs = require("fs");
const p = "verification/goal/README.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => {
  if (!b.includes(a)) { console.error("NF:", a.slice(0, 70)); process.exit(1); }
  b = b.replace(a, c);
};
// filenames / candidate identity
b = b.replaceAll("pv-r36", "pv-r37")
     .replaceAll("series-r36", "series-r37")
     .replaceAll("sheets-r36", "sheets-r37")
     .replaceAll("motion-r36", "motion-r37")
     .replaceAll("measurements-r36", "measurements-r37")
     .replaceAll("continuity-r36", "continuity-r37")
     .replaceAll("layout-verify-r36", "layout-verify-r37")
     .replaceAll("evidence-r36", "evidence-r37");
rep("| production SHA | `3d181d9`", "| production SHA | `1463b61`");
rep("| MP4 SHA-256 | `676fb5c51b19104da88feb31ed91824837a9ad61c90119ed85b04a033e834fb9` |",
    "| MP4 SHA-256 | `5e8d7dd468176df9803474d8f11c0891083e12e8b8da66b25e341b87250b3b3d` |");
rep("production SHA `da44f24` のツリーから候補を生成し", "production SHA `1463b61` のツリーから候補を生成し");
rep("過去の候補（r19〜r35）", "過去の候補（r19〜r36）");
rep("| カット（差 ≥ 1.5） | 203 |", "| カット（差 ≥ 1.5） | 202 |");
rep("**完全静止のフレーム対（差 < 0.005）** | **10 対 / 5 区間**。f1–f3（A1 開幕ホールド）、f186–187（= B→C の境界）、f236（Scene C の転換）、f288、f291–292・f294–295（Scene D のレイヤー行が 1 行ずつ現れる間）。**2 フレーム以上続く完全静止は f1–f3・f186–187・f291–292・f294–295 の 4 区間**（f1–f3 は意図した開幕ホールド、他は Scene D の実記録どおりの行出現と場面境界） |",
    "**完全静止のフレーム対（差 < 0.005）** | **10 対 / 6 区間**。f1–f3（A1 開幕ホールド）、f186・f236（場面境界）、f288、f291–292・f294–295（Scene D のレイヤー行が 1 行ずつ現れる間）。**2 フレーム以上続く完全静止は f1–f3・f291–292・f294–295 の 3 区間**（f1–f3 は意図した開幕ホールド、他は Scene D の実記録どおりの行出現） |");
// the r36 section -> r36-r37
rep("### r36 で変えた終盤の構成（E の「静的」指摘への再設計）", "### r36–r37 で変えた終盤の構成（E の「静的」指摘への再設計）");
rep("| hold がカメラワークになる | 15.7–17.3s、artwork 全体がステージ中心へ向かう低速 push-in（5.5%）を追加。hold が freeze ではなく移動になる | `SceneE.tsx` `heroTransform` の `push`（`eEntry` の origin/scale に合成、アンカーはステージ中心） |",
    "| hold がカメラワークになる | 15.7–17.3s、artwork 全体がステージ中心へ向かう push-in を追加。r36 で 5.5%、b22 の「still a static poster」再指摘を受け r37 で **11%** へ増幅。hold が freeze ではなく移動になる | `SceneE.tsx` `heroTransform` の `push`（`eEntry` の origin/scale に合成、アンカーはステージ中心） |");
rep("| reprise mark の大型化 | 0.42 → 0.50。", "| reprise mark の大型化 | 0.42 → 0.50 → **0.54**（r37、b22 の「tiny mark」再指摘）。");
rep("| reprise の分離が止まらない | settle 後も stroke ごとの sep が endAlive に応じて緩やかに拡大し続け、最後の構図が「動き続ける分離」になる | `SceneE.tsx` `repriseTransform` の `sep` |",
    "| reprise の分離が止まらない | settle 後も stroke ごとの sep が endAlive に応じて緩やかに拡大し続け、最後の構図が「動き続ける分離」になる | `SceneE.tsx` `repriseTransform` の `sep` |\n| 退場が「stumble」に読まれない | ink stroke の退場 spread を 0.22→0.30、各 stroke の寿命を 0.20→0.26s へ延長し、解体が意図的な unravel に読めるようにした（b22「scale drop reads as a stumble」） | `SceneE.tsx` `EXIT_SPREAD`/`EXIT_DUR` |");
rep("r36 に継続。r10/盲レビューで知覚を検証する", "r37 に継続。r10/盲レビューで知覚を検証する");
fs.writeFileSync(p, b);
console.log("done");
