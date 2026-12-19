const fs = require("fs");
const p = "verification/goal/README.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => {
  if (!b.includes(a)) { console.error("NOT FOUND:", a.slice(0, 70)); process.exit(1); }
  b = b.replace(a, c);
};
rep(`| b20 | \`pv-r34.mp4\` | **盲レビュー**（b16–b19 と同手順）: \`sheets-r34/\` 全 7 枚を 4 人の独立レビュー担当が盲評価（\`verification/goal/reviews-b20/\`） | 約 10 件の指摘。**新たな実害は 0 件**。r34 の変更区間（C 深解の hold）への直接の苦情は出ず、指摘はすべて既存の処分・未達項目の反復。処分は下の「b20 の指摘と対応」 |`,
`| b20 | \`pv-r34.mp4\` | **盲レビュー**（b16–b19 と同手順）: \`sheets-r34/\` 全 7 枚を 4 人の独立レビュー担当が盲評価（\`verification/goal/reviews-b20/\`） | 約 10 件の指摘。**新たな実害は 0 件**。r34 の変更区間（C 深解の hold）への直接の苦情は出ず、指摘はすべて既存の処分・未達項目の反復。処分は下の「b20 の指摘と対応」 |
| b21 | \`pv-r35.mp4\` | **盲レビュー**（同手順）: \`sheets-r35/\` 全 7 枚を 4 人の独立レビュー担当が盲評価（\`verification/goal/reviews-b21/\`） | 約 13 件の指摘。**新たな実害は 0 件**。r35 の変更区間（B のカード枠とグリフの前後関係）への直接の苦情は出ず、指摘はすべて既存の処分・未達項目の反復。処分は下の「b21 の指摘と対応」 |`);
rep(`| 90 | 「20.00–21.00s 全面黒が 1 秒続く」 | シート末尾 | **シート生成の仕様＋実フレーム**。\`goal-evidence.ts\` は sheet07 を \`-ss 18 -t 3\` で切り出すが候補は 20.01s で終わるため、末尾 4 コマは終端フェード後の実フレーム（黒）を複写する。動画自体に 1 秒の黒は存在しない（\`blackdetect\` 0 件）。プロンプトの時刻対応が 21s までを仮定するための読み違い |

### 独立レビューが**示さなかった**もの（WITHIN SCOPE の残存リスク）`,
`| 90 | 「20.00–21.00s 全面黒が 1 秒続く」 | シート末尾 | **シート生成の仕様＋実フレーム**。\`goal-evidence.ts\` は sheet07 を \`-ss 18 -t 3\` で切り出すが候補は 20.01s で終わるため、末尾 4 コマは終端フェード後の実フレーム（黒）を複写する。動画自体に 1 秒の黒は存在しない（\`blackdetect\` 0 件）。プロンプトの時刻対応が 21s までを仮定するための読み違い |

### 候補 r35 の盲レビュー（b21、Copilot CLI）が残した指摘の処分

r35 に対して 4 人の独立レビュー担当が \`sheets-r35/\` 全 7 枚を盲評価した
（\`verification/goal/reviews-b21/\`）。r34 からの差分は Scene B の拡張カード
outline の描画順のみ。

| # | 指摘（要約） | 対象 | 処分 |
| --- | --- | --- | --- |
| 91 | 「0–1.75s brand lockup と巨大グリフがほぼ不変の held poster」 | A1 | **仕様どおり＋素材**（行 68・未達 8/9 と同根拠。A1 は確定映像の保護対象、開幕ホールドは意図的） |
| 92 | 「2.0–3.5s stroke-crossing が abrupt で長い hold が static diagram に読める」 | A2 | **仕様どおり**。交差解析の hold は G1 の「交差へ寄り込む」設計で、\`CROSS_RESID\` の残留運動が継続（運動率 A2 = 1.000）。知覚評価はオーナー連続視聴へ |
| 93 | 「3.75–5.75s analysis card が flat UI schematic で lens が strokes を隠し mockup に見える」 | B | **仕様どおり**（行 70・未達 10 と同根拠。SPEC §5 B 絶対保護の解析構造。lens の配置は r6 で調整済みの確定値） |
| 94 | 「6.0–6.75s magnifier と青い解析印が crowded な輪郭の上に重なり annotation clutter」 | B | **既記載・残課題**。lens の被覆は行 93 と同根拠。r32 未達の lens 関連指摘と同軸で、配置変更は確定レイアウトとの兼ね合いでオーナー判断へ |
| 95 | 「8.0–9.5s 作例 01 の傾いた紙が 1.5 秒ほぼ不変の static mockup」 | C 作例 01 | **仕様どおり**（行 83 と同根拠。hold は完成形を読ませる設計） |
| 96 | 「9.5–10.0s paper artwork が上で切れ dark tile が右から入り cramped な handoff」 | C 転換 | **既記載**（行 71・84 と同根拠。ページターン途中形は意図的設計） |
| 97 | 「11.75s plugin interface が faint で controls/timeline が小さく washed out」 | C→D | **残課題**（行 72・85 と同一事象。フェード量の知覚調整はオーナー判断へ） |
| 98 | 「12.0–12.5s Decompose splash 上の footage が dead setup time」 | D p1 | **素材**（行 73・86 と同根拠。実機テイクの実タイミング） |
| 99 | 「12.75–14.75s 赤い選択ハンドルと layer stack が支配し restored brushwork が読めない」 | D | **素材＋残課題**（行 74・87・未達 4 と同根拠） |
| 100 | 「15.0–15.25s software view が oversized artwork へ abrupt に切替、transition がない」 | D→E | **既記載・残課題**（行 75 と同根拠。位置一致は幾何で固定済み、知覚の連続性はオーナー判断へ） |
| 101 | 「15.0–17.25s 同じ字＋赤 stroke の構成が 2 秒以上ほぼ不変、CTA なしの paused end card」 | E hold | **仕様どおり＋残課題**。E hold の残留運動は r28 で強化済み（運動率 0.963）。CTA 未出現区間の「間延び」読みは行 78・89 の終盤 inert 指摘と同軸でオーナー判断へ |
| 102 | 「17.5–17.75s 字が gray のずれた bar に崩れ tiny glyph に snap、scale/contrast が崩壊」 | E 退場 | **既記載**（行 76・88 と同根拠。書き順退場→mark の書きの設計） |
| 103 | 「20.00–21.00s 末尾 4 コマが完全な黒」 | シート末尾 | **行 90 と同じ**（シート生成の EOF 複写。reviewer 自身も「export の一部なら欠陥、runtime 外なら非欠陥」と但し書き） |

### 独立レビューが**示さなかった**もの（WITHIN SCOPE の残存リスク）`);
fs.writeFileSync(p, b);
console.log("done");
