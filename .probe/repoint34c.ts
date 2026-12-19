const fs = require("fs");
const p = "verification/goal/README.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => {
  if (!b.includes(a)) { console.error("NOT FOUND:", a.slice(0, 70)); process.exit(1); }
  b = b.replace(a, c);
};
rep("完全静止は 11 対 / 5 区間（f1–f3 は意図した開幕ホールド、f186/f236 は場面境界、f288–289・f292–295 は Scene D の実記録どおりの行出現） |",
    "完全静止は 8 対 / 4 区間（f1–f3 は意図した開幕ホールド、f186–187 は場面境界、f288・f291–f292 は Scene D の実記録どおりの行出現） |");
rep(`| b16–b19 | \`pv-r33.mp4\` | **盲レビュー**: 4 人の独立レビュー担当に \`sheets-r33/\` 全 7 枚を見せ、作り手の情報を一切伝えずに評価（GitHub Copilot CLI の画像対応モデル、\`verification/goal/reviews-b16..b19/\`） | 約 15 件の指摘。**新たな実害（sliver・空フレーム・無断の静止）は 0 件**。指摘はほぼすべて既存の処分・未達項目と同じ軸。処分は下の「b16–b19 の指摘と対応」 |`,
`| b16–b19 | \`pv-r33.mp4\` | **盲レビュー**: 4 人の独立レビュー担当に \`sheets-r33/\` 全 7 枚を見せ、作り手の情報を一切伝えずに評価（GitHub Copilot CLI の画像対応モデル、\`verification/goal/reviews-b16..b19/\`） | 約 15 件の指摘。**新たな実害（sliver・空フレーム・無断の静止）は 0 件**。指摘はほぼすべて既存の処分・未達項目と同じ軸。処分は下の「b16–b19 の指摘と対応」 |
| b20 | \`pv-r34.mp4\` | **盲レビュー**（b16–b19 と同手順）: \`sheets-r34/\` 全 7 枚を 4 人の独立レビュー担当が盲評価（\`verification/goal/reviews-b20/\`） | 約 10 件の指摘。**新たな実害は 0 件**。r34 の変更区間（C 深解の hold）への直接の苦情は出ず、指摘はすべて既存の処分・未達項目の反復。処分は下の「b20 の指摘と対応」 |`);
rep(`| 78 | 「18.25–20.00s composition が virtually unchanged で static poster、inert な終わり」 | E 終盤 | **未解決の反復指摘**。r8・b1–b4・b13–b15・r9・b19 の 5 系統が同じ「終盤が静的/inert」と読んだ。r28–r33 で振幅・位相・bloom・push-and-drift を段階的に強化済みだが知覚評価は依然否定的。**これ以上の増幅は G4（表現の節度）と釣り合わない可能性があり、最終判断はオーナーの連続視聴に残す**のが誠実な処分（r9 #63 と同じ結論） |

### 独立レビューが**示さなかった**もの（WITHIN SCOPE の残存リスク）`,
`| 78 | 「18.25–20.00s composition が virtually unchanged で static poster、inert な終わり」 | E 終盤 | **未解決の反復指摘**。r8・b1–b4・b13–b15・r9・b19 の 5 系統が同じ「終盤が静的/inert」と読んだ。r28–r33 で振幅・位相・bloom・push-and-drift を段階的に強化済みだが知覚評価は依然否定的。**これ以上の増幅は G4（表現の節度）と釣り合わない可能性があり、最終判断はオーナーの連続視聴に残す**のが誠実な処分（r9 #63 と同じ結論） |

### 候補 r34 の盲レビュー（b20、Copilot CLI）が残した指摘の処分

r34 に対して 4 人の独立レビュー担当が \`sheets-r34/\` 全 7 枚を盲評価した
（\`verification/goal/reviews-b20/\`）。r33 からの差分は Scene C 深解の
カメラ drift 減衰のみで、シート上の見え方の差はその区間に限られる。

| # | 指摘（要約） | 対象 | 処分 |
| --- | --- | --- | --- |
| 79 | 「0:00–1:75 巨大な字形が chunk 状に跳び、右端 crop で poster layouts の連続に見える」 | A1 | **仕様どおり＋素材**（行 68 と同根拠。A1 は確定映像の保護対象） |
| 80 | 「3:00–4:00 cross がほぼ不変で hold、3:75 に ghosted glyph が重なり muddled」 | A2→B | **既記載・残課題**（行 69 と同根拠） |
| 81 | 「4:00–5:75 process panel が near-static で magnifier が対象を隠す。workflow を label するだけで restoration を示さない」 | B | **仕様どおり**（行 70・未達 10 と同根拠。実証明は Scene D の実テイクが担う） |
| 82 | 「6.0–7.75s process graphic がほとんど変わらず、blue→ochre へ jump。staged diagram states で lead-lag が読めない」 | B | **一部対応・残課題**。色の段差は r33 の \`cardInkFor\` クロスフェードで緩和済みだが、0.25s 刻みの接触シートでは fade が 1 コマに潰れて jump に見える。知覚の十分さは連続視聴（オーナー）に残す。図版の hold 自体は行 70 の設計どおり |
| 83 | 「8.0–9.25s 筆 artwork がほぼ不変の static card。stroke の独立運動が読めない」 | C 作例 01 | **仕様どおり**。書き運動は WRITE 区間（〜9.3s）にあり、hold は完成形を読ませる設計（\`SCENE_C_HOLDS.sheet\`）。連続視聴での判定に残す |
| 84 | 「9.5–10.0s notebook が hard-edged black panel に急に覆われ、2 枚のカードが衝突」 | C 転換 | **既記載**（行 71・r9 #58 と同根拠。ページターン途中形は意図的設計） |
| 85 | 「11.75–12.0s interface が washed-out overlay で重なり、input→result が読めない」 | C→D | **残課題**。未達 6・行 72 と同一事象。r33–r34 の減衰順序修正後も「faint overlay」と評価 — フェード量のさらなる調整は知覚のトレードオフでありオーナー判断へ |
| 86 | 「12.0–12.75s Decompose control が大きな空 panel 内の小さな icon で、click 後の応答が読めない」 | D p1 | **素材**（行 73 と同根拠。実機テイクの実タイミング） |
| 87 | 「12.75–15.25s split layout がほぼ同じで、層リストが小さく crop され cause→effect が読めない」 | D | **素材＋残課題**（行 74・未達 4 と同根拠） |
| 88 | 「17.0–17.75s 完成した字が tilted な半透明 bar に崩れ tiny mark に縮み、collapse に見える」 | E 退場 | **既記載**（行 76・r9 #64 と同根拠。書き順退場→mark の書きの設計） |
| 89 | 「18.25–20.00s CTA がほぼ不変で static poster、inert な終わり」 | E 終盤 | **未解決の反復指摘**（行 78 と同根拠。6 系統目の独立指摘。オーナー判断へ） |
| 90 | 「20.00–21.00s 全面黒が 1 秒続く」 | シート末尾 | **シート生成の仕様＋実フレーム**。\`goal-evidence.ts\` は sheet07 を \`-ss 18 -t 3\` で切り出すが候補は 20.01s で終わるため、末尾 4 コマは終端フェード後の実フレーム（黒）を複写する。動画自体に 1 秒の黒は存在しない（\`blackdetect\` 0 件）。プロンプトの時刻対応が 21s までを仮定するための読み違い |

### 独立レビューが**示さなかった**もの（WITHIN SCOPE の残存リスク）`);
fs.writeFileSync(p, b);
console.log("done");
