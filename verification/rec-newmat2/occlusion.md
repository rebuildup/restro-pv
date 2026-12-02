# 実復元筆画の重なり（occlusion）計測表

生成: 2026-12-02T07:40:17.967Z

方法: プラグインのベクタ経路（comp 座標, 1 px = 1 comp px）をベジェ曲線
から 24 分割で多角形化し、非ゼロ winding でラスタライズした。
overlap = 2 枚以上の画に覆われる px / 1 枚以上の画に覆われる px。
hiddenFrac(i|j) = pair の共通 px / 画 i の面積 = 画 i が画 j の下に隠れる割合。

## 全体（hidden 面積の降順）

| 字 | 面 | 画数 | union px | overlap | 最大の hidden 面積 | そのペア | 隠れる割合 | 完全に隠れる画 |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | --- |
| 東 | gothic | 7 | 85618 | 23.53% | 11116 | STROKE_002_runs6 ∩ STROKE_001_runs4 | 100.0% | STROKE_002_runs6 (11116px), STROKE_003_runs2 (10368px) |
| 東 | mincho | 7 | 66322 | 21.68% | 7848 | STROKE_003_runs4 ∩ STROKE_001_runs6 | 100.0% | STROKE_003_runs4 (7848px), STROKE_002_runs8 (6432px), STROKE_002_runs8 (6432px) |
| 濃 | gothic | 16 | 92071 | 18.73% | 6923 | STROKE_005_runs6 ∩ STROKE_004_runs4 | 100.0% | STROKE_005_runs6 (6923px), STROKE_006_runs2 (6864px) |
| 濃 | mincho | 16 | 73103 | 19.80% | 5397 | STROKE_006_runs6 ∩ STROKE_004_runs6 | 100.0% | STROKE_006_runs6 (5397px), STROKE_005_runs10 (5366px) |
| 風 | gothic | 9 | 86911 | 9.45% | 4940 | STROKE_004_runs4 ∩ STROKE_003_runs4 | 52.4% | STROKE_005_runs4 (2356px), STROKE_005_runs4 (2356px) |
| 夢 | gothic | 14 | 86670 | 18.32% | 3589 | STROKE_006_runs2 ∩ STROKE_003_runs4 | 100.0% | STROKE_006_runs2 (3589px), STROKE_005_runs2 (3589px), STROKE_004_runs8 (2886px) |
| 風 | mincho | 9 | 67189 | 11.47% | 3232 | STROKE_003_runs4 ∩ STROKE_002_runs9 | 99.9% | STROKE_003_runs4 (3234px) |
| 夢 | mincho | 14 | 68857 | 16.04% | 2808 | STROKE_004_runs8 ∩ STROKE_003_runs4 | 100.0% | STROKE_004_runs8 (2808px), STROKE_006_runs2 (2592px), STROKE_005_runs2 (2592px) |
| 霸 | gothic | 23 | 95791 | 16.83% | 2479 | STROKE_019_runs4 ∩ STROKE_015_runs4 | 37.2% | STROKE_016_runs4 (814px), STROKE_016_runs4 (814px) |
| 織 | gothic | 21 | 99540 | 11.33% | 1854 | STROKE_019_runs4 ∩ STROKE_015_runs5 | 19.7% | — |
| 霸 | mincho | 22 | 78797 | 14.76% | 1782 | STROKE_019_runs9 ∩ STROKE_015_runs6 | 35.9% | STROKE_016_runs6 (729px), STROKE_016_runs6 (729px) |
| 森 | gothic | 12 | 84969 | 10.59% | 1716 | STROKE_001_runs4 ∩ STROKE_000_runs4 | 19.0% | — |
| 露 | mincho | 24 | 75513 | 15.29% | 1674 | STROKE_013_runs4 ∩ STROKE_011_runs10 | 99.5% | — |
| 無 | gothic | 12 | 88215 | 15.52% | 1560 | STROKE_006_runs4 ∩ STROKE_002_runs4 | 17.3% | — |
| 龍 | gothic | 22 | 96357 | 18.09% | 1510 | STROKE_021_runs3 ∩ STROKE_020_runs4 | 59.5% | — |
| 舞 | gothic | 16 | 94188 | 18.65% | 1440 | STROKE_006_runs4 ∩ STROKE_002_runs4 | 23.4% | — |
| 磨 | gothic | 17 | 95758 | 10.93% | 1408 | STROKE_015_runs4 ∩ STROKE_013_runs6 | 26.4% | — |
| 書 | gothic | 12 | 89934 | 15.62% | 1364 | STROKE_003_runs4 ∩ STROKE_001_runs4 | 12.2% | — |
| 壽 | gothic | 17 | 91925 | 10.10% | 1276 | STROKE_001_runs4 ∩ STROKE_000_runs4 | 31.5% | — |
| 露 | gothic | 22 | 94507 | 12.94% | 1204 | STROKE_003_runs4 ∩ STROKE_001_runs6 | 18.4% | — |
| 龜 | gothic | 25 | 92506 | 20.82% | 1140 | STROKE_021_runs4 ∩ STROKE_015_runs4 | 29.5% | — |
| 響 | gothic | 26 | 97035 | 13.78% | 1085 | STROKE_010_runs4 ∩ STROKE_002_runs5 | 35.4% | — |
| 織 | mincho | 21 | 77643 | 11.53% | 1024 | STROKE_019_runs8 ∩ STROKE_014_runs9 | 15.1% | — |
| 森 | mincho | 12 | 65621 | 8.63% | 870 | STROKE_006_runs8 ∩ STROKE_004_runs6 | 16.0% | — |
| 磨 | mincho | 17 | 74582 | 10.73% | 864 | STROKE_002_runs5 ∩ STROKE_001_runs4 | 37.8% | — |
| 無 | mincho | 12 | 67798 | 14.23% | 841 | STROKE_006_runs4 ∩ STROKE_002_runs12 | 11.6% | — |
| 龍 | mincho | 22 | 73994 | 17.44% | 809 | STROKE_015_runs3 ∩ STROKE_014_runs3 | 60.2% | — |
| 舞 | mincho | 16 | 74899 | 18.09% | 780 | STROKE_012_runs9 ∩ STROKE_010_runs7 | 15.0% | — |
| 龜 | mincho | 24 | 77230 | 19.97% | 754 | STROKE_023_runs3 ∩ STROKE_013_runs7 | 41.3% | — |
| 書 | mincho | 12 | 72229 | 13.35% | 736 | STROKE_006_runs5 ∩ STROKE_003_runs12 | 8.7% | — |
| 壽 | mincho | 17 | 73531 | 9.70% | 713 | STROKE_001_runs6 ∩ STROKE_000_runs6 | 23.0% | — |
| 響 | mincho | 26 | 79262 | 15.09% | 648 | STROKE_010_runs5 ∩ STROKE_001_runs3 | 25.0% | — |

## 画が他の画の完全に内側にあるもの（hidden 面積の降順）

| 面積 px | 字 | 面 | 隠れる画 | 下にある画 |
| ---: | --- | --- | --- | --- |
| 11116 | 東 | gothic | STROKE_002_runs6 | STROKE_001_runs4 |
| 10368 | 東 | gothic | STROKE_003_runs2 | STROKE_001_runs4 |
| 7848 | 東 | mincho | STROKE_003_runs4 | STROKE_001_runs6 |
| 6923 | 濃 | gothic | STROKE_005_runs6 | STROKE_004_runs4 |
| 6864 | 濃 | gothic | STROKE_006_runs2 | STROKE_004_runs4 |
| 6432 | 東 | mincho | STROKE_002_runs8 | STROKE_003_runs4 |
| 6432 | 東 | mincho | STROKE_002_runs8 | STROKE_001_runs6 |
| 5397 | 濃 | mincho | STROKE_006_runs6 | STROKE_004_runs6 |
| 5366 | 濃 | mincho | STROKE_005_runs10 | STROKE_004_runs6 |
| 3589 | 夢 | gothic | STROKE_006_runs2 | STROKE_003_runs4 |
| 3589 | 夢 | gothic | STROKE_005_runs2 | STROKE_003_runs4 |
| 3234 | 風 | mincho | STROKE_003_runs4 | STROKE_002_runs9 |
| 2886 | 夢 | gothic | STROKE_004_runs8 | STROKE_003_runs4 |
| 2808 | 夢 | mincho | STROKE_004_runs8 | STROKE_003_runs4 |
| 2592 | 夢 | mincho | STROKE_006_runs2 | STROKE_003_runs4 |
| 2592 | 夢 | mincho | STROKE_005_runs2 | STROKE_003_runs4 |
| 2356 | 風 | gothic | STROKE_005_runs4 | STROKE_004_runs4 |
| 2356 | 風 | gothic | STROKE_005_runs4 | STROKE_003_runs4 |
| 814 | 霸 | gothic | STROKE_016_runs4 | STROKE_019_runs4 |
| 814 | 霸 | gothic | STROKE_016_runs4 | STROKE_015_runs4 |
| 729 | 霸 | mincho | STROKE_016_runs6 | STROKE_019_runs9 |
| 729 | 霸 | mincho | STROKE_016_runs6 | STROKE_015_runs6 |
