const fs = require("fs");
const p = "verification/goal/README.md";
const lines = fs.readFileSync(p, "utf8").split("\n");
const neu = [
"### r36 で変えた終盤の構成（E の「静的」指摘への再設計）",
"",
"r28/r29 の定数増量では収束しなかった（b16–b21 の 6 系統が「inert/静止した構図」と読み続けた）ため、r36 では**構成そのもの**を変えた:",
"",
"| 変更 | 内容 | 実装 |",
"| --- | --- | --- |",
"| hold がカメラワークになる | 15.7–17.3s、artwork 全体がステージ中心へ向かう低速 push-in（5.5%）を追加。hold が freeze ではなく移動になる | `SceneE.tsx` `heroTransform` の `push`（`eEntry` の origin/scale に合成、アンカーはステージ中心） |",
"| 終端ドリフトの増幅 | 18.62–19.95s の end push を 12px/1.8% → 28px/6.5% へ（従来は 1 フレーム約 0.5px で知覚閾値以下だった） | `PvVideo.tsx` `endPushCss` |",
"| reprise mark の大型化 | 0.42 → 0.50。「tiny glyph に snap」と読まれていた callback を筆と認識できる大きさへ | `SceneE.tsx` `REPRISE_SCALE` |",
"| reprise の分離が止まらない | settle 後も stroke ごとの sep が endAlive に応じて緩やかに拡大し続け、最後の構図が「動き続ける分離」になる | `SceneE.tsx` `repriseTransform` の `sep` |",
"",
"実測: E 運動率 0.963 → **0.972**（105/108）、E の dead pair 4 → 3、f443–f446 の終盤静止区間は消失。知覚評価は b22 盲レビュー（`reviews-b22/`）とオーナー連続視聴へ。",
"",
];
// replace lines index 77..91 (0-based) i.e. file lines 78-92
lines.splice(77, 15, ...neu);
fs.writeFileSync(p, lines.join("\n"));
console.log("done");
