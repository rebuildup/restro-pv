const fs = require("fs");
const p = "verification/goal/README.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => {
  if (!b.includes(a)) { console.error("NOT FOUND:", a.slice(0, 70)); process.exit(1); }
  b = b.replace(a, c);
};
// unmet #3: r34 added the camera settle
rep("牛の退出運動は残課題 |",
    "牛の退出運動は **r34 で対応**: 深解のカメラ drift（`camRX/camRY`）を hold 開始とともに s2 0.50–0.72 で 0 まで減衰させ、構造が頁のターン前に静止へ落ちるようにした（`SceneC.tsx` StageCell）。分離運動そのものは作品の本体なので維持。残るのは bleed の知覚判断のみ |");
// unmet #2/#6: carried into r34
rep("r33 で工程カードの outline/fill ink を `cardInkFor(k)` のクロスフェードに変え、青→黄土の 1 フレーム反転を解消した（`SceneB.tsx`）。r10 レビューで知覚を検証する |",
    "r33 で工程カードの outline/fill ink を `cardInkFor(k)` のクロスフェードに変え、青→黄土の 1 フレーム反転を解消した（`SceneB.tsx`）。r34 に継続。r10/盲レビューで知覚を検証する |");
rep("r33 で Scene C の `sceneOpacity` ランプを `1 - seg(rel, 3.8, 3.96)` に変え、入ってくる D の窓が確立してから gallery が減衰する順序にした（`SceneC.tsx`）。r10 レビューで知覚を検証する |",
    "r33 で Scene C の `sceneOpacity` ランプを `1 - seg(rel, 3.8, 3.96)` に変え、入ってくる D の窓が確立してから gallery が減衰する順序にした（`SceneC.tsx`）。r34 に継続。r10/盲レビューで知覚を検証する |");
rep("は r33 で減衰順序を修正し検証待ち — 同一事象 |",
    "は r33–r34 で減衰順序を修正し検証待ち — 同一事象 |");
// P2 status line
rep("ただし盲レビューが、Scene B の解析パネルと Scene C の作品画面がフレーム外へ出る件を挙げている（未達 1・3）。余白と見切れの設計として未達。",
    "ただし盲レビューが、Scene B の解析パネルと Scene C の作品画面がフレーム外へ出る件を挙げている（未達 1・3）。未達 1 は r33 実測で再現せず、未達 3 の bleed は意匠的見切れか crop かの知覚判断、牛の退出は r34 で静止化に対応。余白と見切れの設計として未達。",
);
// bottom status
rep(`状態: **IN_PROGRESS** — 候補 r32 の盲レビューで **12 件の未達**が残った。現候補
r33 で **#2・#6 に実装対応**（r10 検証待ち）、**#1・#5・#7 は r33 実測で再現せず/
仕様どおりと確認**、**#3・#8・#9・#10・#11 は一部実測・既存処分表で仕様/素材/
保護対象と整理**。実質的に開いたままの未達は **#4（実機記録の解像度制約）・
#12 の残部（ヘアライン枠・グリッド重なり）・#3 の牛退出運動** と、#2/#6 の
知覚検証。PROVED 判定はこれらが解消されるまで据え置く。`,
`状態: **IN_PROGRESS** — 候補 r32 の盲レビューで **12 件の未達**が残った。現候補
r34 で **#3 の牛退出（カメラ drift の減衰）に実装対応**、r33 で **#2・#6 に実装対応**
（r34 に継続、r10/盲レビュー検証待ち）、**#1・#5・#7 は実測で再現せず/仕様どおりと
確認**、**#8・#9・#10・#11 は既存処分表で仕様/素材/保護対象と整理**。実質的に
開いたままの未達は **#4（実機記録の解像度制約）・#12 の残部（ヘアライン枠・
グリッド重なり）・#3 の bleed 知覚判断** と、#2/#3/#6 の知覚検証。PROVED 判定は
これらが解消されるまで据え置く。`);
fs.writeFileSync(p, b);
console.log("done");
