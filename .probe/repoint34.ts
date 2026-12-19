const fs = require("fs");
const p = "verification/goal/README.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => {
  if (!b.includes(a)) { console.error("NOT FOUND:", a.slice(0, 60)); process.exit(1); }
  b = b.replace(a, c);
};
rep("この索引の候補は `verification/pv-r33.mp4` 一本に絞ってある。P0〜P4 と G1〜G5 の\nすべての行はこの候補の測定値と実フレームを指す。過去の候補（r19〜r32）は参考で",
    "この索引の候補は `verification/pv-r34.mp4` 一本に絞ってある。P0〜P4 と G1〜G5 の\nすべての行はこの候補の測定値と実フレームを指す。過去の候補（r19〜r33）は参考で");
rep("| production SHA | `ea80770`（branch `23`、remote push 済み。候補を生成した production commit） |",
    "| production SHA | `0baba12`（branch `23`、remote push 済み。候補を生成した production commit） |");
rep("| 候補 MP4 | `verification/pv-r33.mp4` |", "| 候補 MP4 | `verification/pv-r34.mp4` |");
rep("| MP4 SHA-256 | `a7fc2811cec40dd533dc2ed4a4926bb23e1d0811a56876407076e96a11ab5ea9` |",
    "| MP4 SHA-256 | `48283efccfdf8643746ab4df52c408721289310b93f8abef6e22e981fa2d5de1` |");
rep("bunx remotion render video/src/index.ts PV-Master verification/pv-r33.mp4 \\",
    "bunx remotion render video/src/index.ts PV-Master verification/pv-r34.mp4 \\");
rep("production SHA `ea80770` のツリーから候補を生成し", "production SHA `0baba12` のツリーから候補を生成し");
rep("`verification/goal/series-r33/f001.png`〜`f080.png`（0.25s 刻み、\nf001 = t 0.0s、pv-r33 から抽出）。拍ごとの代表静止画: `verification/goal/frames-beat/`。\n接触シート: **本候補の** `verification/goal/sheets-r33/sheet01..07.png`（3s × 12 コマ）。",
    "`verification/goal/series-r34/f001.png`〜`f080.png`（0.25s 刻み、\nf001 = t 0.0s、pv-r34 から抽出）。拍ごとの代表静止画: `verification/goal/frames-beat/`。\n接触シート: **本候補の** `verification/goal/sheets-r34/sheet01..07.png`（3s × 12 コマ）。");
rep("### 運動プロファイル（`verification/goal/motion-r33.json`）", "### 運動プロファイル（`verification/goal/motion-r34.json`）");
rep("| カット（差 ≥ 1.5） | 179 |", "| カット（差 ≥ 1.5） | 184 |");
rep("| **完全静止のフレーム対（差 < 0.005）** | **11 対 / 5 区間**。f1–f3（A1 開幕ホールド）、f186（= B→C の境界）、f236（Scene C の転換）、f288–289 と f292–295（Scene D のレイヤー行が 1 行ずつ現れる間）。**2 フレーム以上続く完全静止は f1–f3・f288–289・f292–295 の 3 区間**（うち f1–f3 は意図した開幕ホールド、残り 2 区間は Scene D の実記録どおりの行出現） |",
    "| **完全静止のフレーム対（差 < 0.005）** | **8 対 / 4 区間**。f1–f3（A1 開幕ホールド）、f186–187（= B→C の境界）、f288、f291–292（Scene D のレイヤー行が 1 行ずつ現れる間）。**2 フレーム以上続く完全静止は f1–f3・f186–187・f291–292 の 3 区間**（うち f1–f3 は意図した開幕ホールド、残り 2 区間は Scene D の実記録どおりの行出現） |");
rep("| 実質静止のフレーム対（差 < 0.12） | 53 対 / 20 区間。うち 4 対以上続くのは 8 区間（下表） |",
    "| 実質静止のフレーム対（差 < 0.12） | 61 対 / 20 区間。うち 4 対以上続くのは 7 区間（下表） |");
rep("| 場面ごとの運動率 | A1 0.822 / **A2 1.000** / B 0.678 / C 0.822 / D 0.922 / **E 0.963** |",
    "| 場面ごとの運動率 | A1 0.822 / **A2 1.000** / B 0.678 / C 0.822 / D 0.956 / **E 0.963** |");
b = b.replaceAll("series-r33/f", "series-r34/f");
rep("### 境界ごとの連続性（`verification/goal/continuity-r33.json`）", "### 境界ごとの連続性（`verification/goal/continuity-r34.json`）");
rep("### 静止区間の一覧（`motion-r33.json` の `deadIntervals`、4 フレーム以上のみ）", "### 静止区間の一覧（`motion-r34.json` の `deadIntervals`、4 フレーム以上のみ）");
rep("| f292–f295 | 12.19–12.31 | Scene D のレイヤー行が 1 行ずつ現れる生成区間（実テイクの STROKE 行出現と対応、完全静止を含む） |\n", "");
rep("`layout-verify-r33.json`", "`layout-verify-r34.json`");
rep("`verification/goal/layout-verify-r33.json`", "`verification/goal/layout-verify-r34.json`");
rep("刻みの全 480 フレームの抽出列（`series-r33/`）", "刻みの全 480 フレームの抽出列（`series-r34/`）");
fs.writeFileSync(p, b);
console.log("done");
