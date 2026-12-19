const fs = require("fs");
const p = "verification/goal/README.md";
let b = fs.readFileSync(p, "utf8");
const rep = (a: string, c: string) => {
  if (!b.includes(a)) { console.error("NOT FOUND:", a.slice(0, 70)); process.exit(1); }
  b = b.replace(a, c);
};
rep("この索引の候補は `verification/pv-r34.mp4` 一本に絞ってある。P0〜P4 と G1〜G5 の\nすべての行はこの候補の測定値と実フレームを指す。過去の候補（r19〜r33）は参考で",
    "この索引の候補は `verification/pv-r35.mp4` 一本に絞ってある。P0〜P4 と G1〜G5 の\nすべての行はこの候補の測定値と実フレームを指す。過去の候補（r19〜r34）は参考で");
rep("| production SHA | `0baba12`（branch `23`、remote push 済み。候補を生成した production commit） |",
    "| production SHA | `da44f24`（branch `23`、remote push 済み。候補を生成した production commit） |");
rep("| 候補 MP4 | `verification/pv-r34.mp4` |", "| 候補 MP4 | `verification/pv-r35.mp4` |");
rep("| MP4 SHA-256 | `48283efccfdf8643746ab4df52c408721289310b93f8abef6e22e981fa2d5de1` |",
    "| MP4 SHA-256 | `aab5bb7db0861269033e2ff4e8268b0ca456b4498f8ccdcf9c211995f84d29fc` |");
rep("bunx remotion render video/src/index.ts PV-Master verification/pv-r34.mp4 \\",
    "bunx remotion render video/src/index.ts PV-Master verification/pv-r35.mp4 \\");
rep("production SHA `0baba12` のツリーから候補を生成し", "production SHA `da44f24` のツリーから候補を生成し");
rep("`verification/goal/series-r34/f001.png`〜`f080.png`（0.25s 刻み、\nf001 = t 0.0s、pv-r34 から抽出）。拍ごとの代表静止画: `verification/goal/frames-beat/`。\n接触シート: **本候補の** `verification/goal/sheets-r34/sheet01..07.png`（3s × 12 コマ）。",
    "`verification/goal/series-r35/f001.png`〜`f080.png`（0.25s 刻み、\nf001 = t 0.0s、pv-r35 から抽出）。拍ごとの代表静止画: `verification/goal/frames-beat/`。\n接触シート: **本候補の** `verification/goal/sheets-r35/sheet01..07.png`（3s × 12 コマ）。");
rep("### 運動プロファイル（`verification/goal/motion-r34.json`）", "### 運動プロファイル（`verification/goal/motion-r35.json`）");
rep("| カット（差 ≥ 1.5） | 184 |", "| カット（差 ≥ 1.5） | 178 |");
rep("| **完全静止のフレーム対（差 < 0.005）** | **8 対 / 4 区間**。f1–f3（A1 開幕ホールド）、f186–187（= B→C の境界）、f288、f291–292（Scene D のレイヤー行が 1 行ずつ現れる間）。**2 フレーム以上続く完全静止は f1–f3・f186–187・f291–292 の 3 区間**（うち f1–f3 は意図した開幕ホールド、残り 2 区間は Scene D の実記録どおりの行出現） |",
    "| **完全静止のフレーム対（差 < 0.005）** | **8 対 / 5 区間**。f1–f3（A1 開幕ホールド）、f186（= B→C の境界）、f236（Scene C の転換）、f288、f292–293（Scene D のレイヤー行が 1 行ずつ現れる間）。**2 フレーム以上続く完全静止は f1–f3・f292–293 の 2 区間**（f1–f3 は意図した開幕ホールド、f292–293 は Scene D の実記録どおりの行出現） |");
rep("| 実質静止のフレーム対（差 < 0.12） | 61 対 / 20 区間。うち 4 対以上続くのは 7 区間（下表） |",
    "| 実質静止のフレーム対（差 < 0.12） | 61 対 / 20 区間。うち 4 対以上続くのは 7 区間（下表） |");
b = b.replaceAll("series-r34/f", "series-r35/f");
rep("### 境界ごとの連続性（`verification/goal/continuity-r34.json`）", "### 境界ごとの連続性（`verification/goal/continuity-r35.json`）");
rep("### 静止区間の一覧（`motion-r34.json` の `deadIntervals`、4 フレーム以上のみ）", "### 静止区間の一覧（`motion-r35.json` の `deadIntervals`、4 フレーム以上のみ）");
rep("`layout-verify-r34.json`", "`layout-verify-r35.json`");
rep("`verification/goal/layout-verify-r34.json`", "`verification/goal/layout-verify-r35.json`");
rep("刻みの全 480 フレームの抽出列（`series-r34/`）", "刻みの全 480 フレームの抽出列（`series-r35/`）");
rep("完全静止は 8 対 / 4 区間（f1–f3 は意図した開幕ホールド、f186–187 は場面境界、f288・f291–f292 は Scene D の実記録どおりの行出現） |",
    "完全静止は 8 対 / 5 区間（f1–f3 は意図した開幕ホールド、f186/f236 は場面境界、f288・f292–f293 は Scene D の実記録どおりの行出現） |");
fs.writeFileSync(p, b);
console.log("done");
