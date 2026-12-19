const fs = require("fs");
const p = "verification/goal/README.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => {
  if (!b.includes(a)) { console.error("NF:", a.slice(0, 60)); process.exit(1); }
  b = b.replace(a, c);
};
rep("| b21 | `pv-r35.mp4` |",
    "| b22 | `pv-r36.mp4` | **盲レビュー**（同手順）: `sheets-r36/` 全 7 枚を 4 名が盲評価（`verification/goal/reviews-b22/`） | 約 9 件の指摘。**新たな実害は 0 件**。E 終盤の再設計（hold の push-in・end push 増幅・reprise 拡大）への直接の賞賛/否定はなく、指摘は既存軸の反復。処分は下の「b22 の指摘と対応」 |\n| b21 | `pv-r35.mp4` |");
rep("### 独立レビューが**示さなかった**もの（WITHIN SCOPE の残存リスク）",
`### 候補 r36 の盲レビュー（b22、Copilot CLI）が残した指摘の処分

r36 に対して 4 名が \`sheets-r36/\` を盲評価（\`verification/goal/reviews-b22/\`）。
r36 の変更は E の hold push-in・end push 増幅・reprise 拡大・分離の継続。

| # | 指摘（要約） | 対象 | 処分 |
| --- | --- | --- | --- |
| 104 | 「0:00–1.75 巨大な字片が右端で切れ、組み上がりに読めない」 | A1 | **仕様どおり＋素材**（行 91・未達 7–9 と同根拠。A1 は確定映像の保護対象） |
| 105 | 「2.0–3.5 赤い縦棒が黒い十字形に重なりほぼ不変、stroke 復元の実演に見えない」 | A2 | **仕様どおり**。交差 hold は G1 の設計で残留運動あり（A2 運動率 1.000）。知覚評価はオーナー連続視聴へ |
| 106 | 「3.75 タイトル級の字形が解析レイアウトにゴーストで重なり、ブレンド途中の失敗に見える」 | A1→B 境界 | **既記載**（行 68・未達 10 と同根拠。A2→B の handoff は意図的設計） |
| 107 | 「4.0–5.75 工程パネルが長くほぼ静止、step ラベルが小さく workflow が読みにくい」 | B | **仕様どおり＋残課題**（行 70・未達 10・行 245 と同根拠。SPEC の「情報が積み上がる」構造） |
| 108 | 「8.0–9.5s 作例 01 が約 1.5 秒ほぼ不変の static slide」 | C 作例 01 | **仕様どおり**（行 83/95・未達と同根拠。hold は完成形を読ませる設計） |
| 109 | 「11.75s plugin interface が faint overlay で product proof が visual mush」 | C→D | **残課題**（行 72・85・97・100 と同一事象。フェード量の知覚調整はオーナー判断へ） |
| 110 | 「12.0–13.0s plugin UI と Decompose が小さく soft で操作が追えない」 | D | **素材**（行 73・86・98 と同根拠。実機テイクの解像度制約） |
| 111 | 「15.25–15.5s 選択済み字が巨大グリフへ abrupt に切替、transition がない」 | D→E | **既記載・残課題**（行 75・100 と同根拠。位置一致は幾何で固定済み） |
| 112 | 「15.5–17.25s 巨大グリフが約 2 秒ほぼ不変の static poster」 | E hold | **r37 で再設計・検証待ち**。r36 の 5.5% push-in でも「static poster」と読まれたため、r37 で push を 11% へ倍増＋退場の spread/寿命を延長。知覚検証は b23 へ |
| 113 | 「17.5–17.75s グリフが ghost 化して tiny mark に collapse、stumble に読める」 | E 退場→reprise | **r37 で対応・検証待ち**。reprise を 0.50→0.54 へ拡大、退場を意図的な unravel へ（\`EXIT_SPREAD\` 0.30 / \`EXIT_DUR\` 0.26）。知覚検証は b23 へ |
| 114 | 「18.25–19.75s CTA が near-static poster、URL が小さく actionable detail を見逃す」 | E 終盤 | **r36 で対応済み・検証待ち**。end push を 12px/1.8% → 28px/6.5% へ増幅済み（r36）。b22 がまだ「parked」と読んだため、r37 の hold push 増幅と合わせて b23 で再評価 |

### 独立レビューが**示さなかった**もの（WITHIN SCOPE の残存リスク）`);
fs.writeFileSync(p, b);
console.log("done");
