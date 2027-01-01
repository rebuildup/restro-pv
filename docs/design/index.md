# Restro PV 設計資料の索引

現行の表現仕様は [SPEC.md](../SPEC.md)、Goal・Proof・停止条件は [GOAL.md](../GOAL.md)。実測資料・旧案・実装・過去の評価は現行仕様と区別する。

[改訂 #49](https://github.com/rebuildup/restro-pv/issues/49) を競合箇所で優先する。末尾の全編監督再判定が優先する。8dfe960 と 0615165 は全編不受入。旧判定や D の操作順・上窓退場時刻は引き継がない。その他の表現は SPEC、証拠と停止条件は GOAL に従う。

| 役割 | 文書 |
| --- | --- |
| 現行下位仕様：色・タイポ・線・面・イージング | [01-theme-tokens.md](01-theme-tokens.md) |
| 現行下位仕様：時間・空間・運動の関係 | [10-time-and-space-score.md](10-time-and-space-score.md) |
| 実測・参照：グリッド、親子リグ、投影 | [02-layout-and-grid.md](02-layout-and-grid.md) |
| 実測・参照：素材の出所と個別アセット | [03-assets-catalog.md](03-assets-catalog.md)、[data/index.md](../verification/design/data/index.md) |
| 実測・参照：元 AEP の時間構造 | [04-structural-timesheet.md](04-structural-timesheet.md) |
| 参照：旧アコーディオン・ストリップ・2窓の構造 | [05-cards-and-sheets.md](05-cards-and-sheets.md) |
| 参照：録画素材の監査と収録方法 | [06-audit.md](recordings/06-audit.md)、[09-scene-d-handoff.md](recordings/09-scene-d-handoff.md) |
| 実測・参照：元 AEP のイージング・ピボット、旧モーション案 | [07-motion-spec.md](07-motion-spec.md) |
| 現行検査方法の補足・履歴：旧検査方法（受入条件は GOAL） | [08-quality-assurance.md](08-quality-assurance.md) |

元 AEP の回収事実、導出・推定、過去の構想、実装時点の観測、未確定事項を区別する。旧案にある寸法・時刻・作品数・窓数・運動・評価閾値は現行の拘束ではない。実素材の出所・形状・ブランドと製品素材の区別は保全する。

各資料内の図版・実データ・リンクは保持する。旧索引の詳細な図版マニフェストは [改訂前索引](https://github.com/rebuildup/restro-pv/blob/1ccd5362ac5686133b3048c06a66ac2fc12c3101/docs/design/README.md) から参照できる。新設計の具体値・タイムシート・テンプレートは本索引の現行下位仕様と実装に整合させ、参照資料の旧案を書き換えて現行仕様に見せない。
