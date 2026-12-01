# 最終候補の評価記録 — `pv-final-redesign.mp4`

- **制作コミット**: `1d8b21c`（branch `23` / PR #27 Draft）
- **レンダー**: `verification/pv-final-redesign.mp4`（1080×1080 / 24fps / 20.01s / h264+aac）。入力は `verification/render-assets.json` に記録
- **設計正本**: `docs/design/10-time-and-space-score.md`（時間・空間）と `video/src/design/tokens.ts`（色・文字・線・面）
- **総覧**: `verification/round-2026-11-29d/overview.png`（全編 17 サンプル）

## 評価（作品としての統一と連続性）

- **時間**: A1 の字 → A2 の交差 → B の四工程 → C の三作例 → D の実操作 → E の帰還と購入導線、という流れは一続き的东西として読める。B の工程が赤→緑→青→黄で積み上がり（解析層が退潮し分割がその上に描かれる）、C が三つの異なる空間を持ち（紙／室／野）、D が「ボタンを押す→層が現れる→画が動く」という因果で読める。
- **空間**: 左の確定グリッドが全編を通して連続し、右ステージは平面だが場面ごとに別の空間（交差の寄り、紙、室、野、窓、墨）を持つ。三作例の配置は中央寄せから解けた。
- **音楽**: 映像のイベントは楽曲の最強アクセントの 80〜100ms 手前に着地している（`tools/check-music-sync.ts`、格子は映像のカット位置を使わず onset 列のみから決定）。Scene D の開始は AEP 自身の境界 11.708s に戻し、アクセントの 92ms 手前に着地するようになった。
- **未実施**: SPEC §16.3 に列挙（Scene C の地面の作り直し、D→E の幾何学的な受け渡し、Scene E の終盤プレートの形、トークン適合の残りと Scene A2→B の受け渡し）。

## 検証

`bun run typecheck` pass / `bun test` 41 pass・0 fail / 音声は -14.5 LUFS・-1.8 dBTP（変更なし）。
