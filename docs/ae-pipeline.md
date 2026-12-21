# AE パイプライン運用（Issue #6）

TypeScript 正本 → 単一 JSX → 実機 AE → 完成 AEP → 検証 の経路と、
`@ido-bata/ae-a8n` / `ae-devtools-cli` / `ae-test` の役割分担を記録する。

## コマンド対応表

| 段階 | コマンド | 実体 | 実機 AE |
| --- | --- | --- | --- |
| 診断 | `bun run doctor` | `tools/doctor.ts`（Bun/AE/依存/所有権/成果物 + `ae-devtools doctor` 委譲） | 不要 |
| 型検査 | `bun run typecheck` / `bun test` | tsc / bun test | 不要 |
| JSX 静的検査 | `bun run jsx:check` | `tools/check-jsx.ts`: types-for-adobe 型検査（runtime 抽出）+ `jsx-toolchain lint/check`（ES5/ES3・AE API 名）+ `tools/lib/es3-check.ts`（Babel helper・`&&`/`||` 混在）+ catch 連結スキャン | 不要 |
| ビルド | `bun run build:jsx` | `tools/build-jsx.ts` → `dist/pv.jsx`（ASCII-only） | 不要 |
| 生成 | `bun run generate` | `tools/generate.ts` → `AfterFX.exe -r` + レポート待機 | **必要** |
| 構造検証 | `bun run verify` | `tools/verify.ts`（出力同一性 → 再ダンプ → `compare-aep`） | 必要（ダンプ時） |
| プレビュー | `bun run render:beats` | `tools/render-pv-beats.ts`（生成 AEP が既定） | 必要 |
| ベースライン | `bun run render:baseline` | 同上、`legacy/pv-2dc99e1.aep` 固定 | 必要 |
| リリース検証 | `bun run release-verify` | `tools/release-verify.ts`（全フレーム + mp4 + beats） | 必要 |
| ae-test | `bun run test:ae` | fake ホストの runner 契約 spec | fake のみ |

## TS → JSX の変換と静的解析

`pv/` の TypeScript が正本で、`tools/build-jsx.ts` が spec をリテラル化して
`pv/runtime/aeRuntime.ts`（ExtendScript 互換の ES3 記法で書かれた実行時）と
結合し、ASCII-only の単一 JSX を `dist/` に出力する。`types-for-adobe` は
AE DOM の型定義として使い、`check-jsx` が生成物に対して次を offline で検査する:

1. 抽出した runtime を `typescript` + `types-for-adobe/AfterEffects/24.6` で型検査
   （API 名・引数形状の誤りを検出）
2. `jsx-toolchain lint/check` による ES5/ES3 構文と AE API 名の lint
3. `tools/lib/es3-check.ts` による AST 走査（Babel/helper 由来 identifier、
   `&&`/`||` の非明示的混在を拒否）と acorn による catch 連結スキャン

この構成は `rebuildup/Aulymo_v04` の AE スクリプト pipeline（types-for-adobe +
ES5/ES3 変換 + 静的解析）を参考にしたもので、変換器ではなく「TS 正本 →
決定的 JSX 生成 → 生成物の静的 gate」という責務分担を採る。

生成中はランタイムが `.tmp/pv-progress.log` に
`epochMs<TAB>経過ms<TAB>メッセージ` を逐次追記し、`generate` が live 表示する
（コンポ開始/終了・大規模コンポのレイヤー刻み・AEP 保存時間が分かる）。
実測のボトルネックは master 系チェックポイントコンポ（1本あたり最大 ~66 秒）。

## パッケージの役割と検証済み事実

- `@ido-bata/ae-a8n@0.4.0`（bun registry、旧 git pin `b70f329` = 0.1.0-alpha.1 から更新）
  - `AfterEffects.launch()` / `ScriptInvocationTransport` / `openProject` / `comp.renderFrame`
  - `dist/testing` の `FakeApplication` + `runHostScript` で生成 JSX を JS エンジン内 ES3 環境で実行可能（`tests/pv-fake.test.ts`）
  - あいまいだった所有権を `HostOwnership`（owned/attached/unknown）と launch provenance で明示
- `@ido-bata/ae-devtools-cli@0.5.0`
  - `ae-devtools doctor|discover|inspect|execute|verify|diagnose`、`jsx-toolchain check|lint|resolve`
  - `discover` の 97 op は現状 **fake/mock 検証のみ**（realHostVerified: 0）
  - `doctor` の `aeInstalls` 検出は macOS `/Applications` のみ → Windows では常に 0 件（既知のプラットフォーム差）
  - `verify`/`execute` は `--consent grant` が必要。session 既定は `fake`
- `@ido-bata/ae-test@1.1.0`
  - Playwright 風 runner。fake ホストで CI 可能（`.config/ae-test.json` 済）
  - **real-host は現バージョンで Windows 非対応**: ae-a8n が Windows で「自分が起動した AE」を証明できず、ae-test は非所有セッションを拒否する（README 明記）。実機検証は generate/verify/render-pv-beats 経路を使う

## 依存の単一化

`ae-devtools-cli@0.5.0` と `ae-test@1.1.0` は内部で `ae-a8n@0.2.0` を完全一致 pin する。
`package.json` の `overrides` で `@ido-bata/ae-a8n: 0.4.0` に統一する。
`doctor` の `deps.ae-a8n.dedup` が `node_modules` を走査して単一インスタンスを監視する
（`bun pm ls` の JSON 出力は安定契約ではないため直接走査）。

## AE 実行の所有権

Windows の `AfterFX.exe` はシングルインスタンスで、`-r` は起動中の AE へ委譲される
（ae-a8n script-invocation の仕様どおり）。したがって:

- AE 未起動 → `generate` が spawn し、そのインスタンスは我々のもの
- AE 起動中 → 既定で **拒否**（`refused-ae-running`）。`--allow-running-ae` は
  ae-a8n で attach して開いているプロジェクトが空（`itemCount === 0`）であることを
  確認した場合のみ許可。attach には `close()` を呼ばない（ユーザープロジェクトを閉じないため）
- `hostMutation`（`tools/lib/host-retry.ts`）は stall 時に **絶対に再実行しない**。
  結果不明は `HostOutcomeUnknownError` として報告し、状態読み戻しを要求する
- 読み取り・冪等処理のみ `hostCall`/`hostQuery` が 1 回だけ retry する

## タイムアウトと二重実行

- `generate` は `.tmp/pv-report.json.done` を spawn 前に削除し、**fresh な marker**
  （mtime > 起動時刻）だけを成功とみなす。stale `.done` は証拠にならない
- タイムアウトは `unknown-timeout`：JSX がまだ AE 内で走っている可能性があるため
  **自動再 spawn しない**。AE と `.tmp/pv-report.json*` を人間が確認してから再開する
- `verify` は `generate-run.json` の `output.sha256` と実 AEP のハッシュを照合し、
  別ビルドの成果物や手作業の AEP を誤って検証しない
- `compare-aep` のコンポ対応付けは **名前 + 構造シグネチャ**（`S4 REC container`
  のような同名コンポはシグネチャ順で決定的にペア化）。AE の `project.items`
  順はプロジェクト間で安定しない（生成側は名前順に並ぶ）ため、ダンプ連番では
  突き合わせない。Position 系プロパティは軸ごとの実効トラック（キー時刻＋値、
  定数キーは静的値に畳み込み）で比較する — 分離位置のキーは AE の版・履歴により
  `ADBE Position` と `ADBE Position_N` のどちらに載るかが変わるが、評価結果は同一

## 失敗時の証跡

- `.tmp/generate-run.json`: jsx sha256/bytes、git HEAD/dirty、AE 実行ファイル、
  spawn pid、添付プロジェクト情報、report の warn/err 一覧、出力 AEP の sha256
- `.tmp/pv-report.json`: ランタイムが書く warnings/errors（上限各200件）
- `.tmp/verify-report.json` / `.tmp/release-report.json`: 検証判定
- `ae-devtools` の runs dir（`%TEMP%/ae-devtools-cli-runs`）と consent audit

## JSX のエンコーディング

生成 JSX は **ASCII のみ**（`pv/emit/spec-literal.ts` が非 ASCII を `\uXXXX` 化）。
ExtendScript は BOM 無し UTF-8 の非 ASCII を誤パースするため（`evalFile` で
"Unterminated string constant" を実測）。

## 既知の制約・未検証事項

- `ae-test --real-host` は Windows では動かない（上記）。macOS での実機 spec は未作成
- `ae-devtools execute/verify` の real dispatch は未検証（consent・session 方針の検討が先）
- 分離位置（Position_X/Y/Z）は keys/expression の有無で判定。キー無しの静的分離は
  現状検出できず、非分離側として処理される（発生時は convert-warnings ではなく
  実行時エラーとして顕在化する想定）
- hidden プロパティ（point text の path options、variable font spacing、
  不適用 effect 引数など、レイヤー設定上 AE が値の書き込みを拒否するもの）は
  実行時に検出して warning に落とす。ソース AEP でも同じく設定不可の休眠値であり、
  表示状態には影響しない。error に残るのは missing property・型不一致・
  addProperty 失敗など実害のあるものだけ
- 初回全量生成（73 comps）では errors=43,399 を記録。内訳はほぼ全て
  hidden プロパティへの setValue 拒否で、timeRemapEnabled の能力/状態混同
  （全レイヤーで time remap を有効化してしまう dump バグ）も判明・修正済み。
  再ダンプ（`.tmp/aep-tree/pv-2dc99e1-v2`）で `L.timeRemapEnabled` の
  実状態を取得し、pv-2dc99e1.aep では **全レイヤー timeRemap 無効** と確定

---

## 9. 作業環境の容量管理（2026-11-29 追加）

実機 AE の操作・録画・Remotion レンダリングは、1回の実行で数百MB〜数GB を書く。C: ドライブが満杯になると AE プロセスが落ち、Remotion のフレーム出力も書けなくなる（2026-11-28 の収録失敗は、この容量不足と AE のクラッシュが重なったため）。**実機作業を始める前に容量を確認し、書き先は C: 以外に置く。**

### 9.1 現在の配置（worktree `restro-pv-23`）

| 用途 | 場所 | 備考 |
| --- | --- | --- |
| 作業スクラッチ | `D:\pv-tmp\restro-pv-23-tmp` | worktree の `.tmp` は**この場所へのジャンクション**（`mklink /J`）。既存のパスを変えずに C: を消費しない |
| 録画の生フレーム | `D:\pv-tmp\rec-d\takeN\` | WGC の連番 JPEG はここへ。製品物（mp4）のみ `assets/rec/` へ戻す |
| Remotion の一時 | `%TEMP%` | レンダー時は `TEMP` / `TMPDIR` を `D:\pv-tmp\render` に向ける |
| AE のキャッシュ | `AppData\Roaming\Adobe` | AE 自身の管理範囲。作業後に巨大化していれば `Common` を確認 |

### 9.2 作業前・作業後の手順

```sh
# 作業前: 空き容量を確認する（C: が 10% を切っていたら先に確保する）
df -h /c

# レンダー: 一時を D: に向ける
TEMP=/d/pv-tmp/render TMPDIR=/d/pv-tmp/render \
  bunx remotion render video/src/index.ts PV-Master <out>.mp4 --codec=h264

# 作業後: 生成物をリポジトリへ移し、スクラッチを片付ける
```

### 9.3 消してよいもの／消してはいけないもの

- **消してよい**: `AppData\Local\Temp` の `DiagOutputDir` 等の診断出力、`%TEMP%` の作業用フレーム、`D:\pv-tmp` 配下の生フレーム（製品物へ移した後）。
- **消してはいけない**: `pv/generated/`（ダンプ正本）、`verification/` の証跡、`assets/` の素材、`.tmp` 内の**未使用の成果物**（実機収録の生フレームなど、移す前に必ず `D:\pv-tmp` へ退避する）。作業中に落ちた AE の成果は `verification/rec-*/` に退避してから掃除する。

### 9.4 レンダーのキャッシュ（2026-11-29 追記）

Remotion の webpack キャッシュは `video/node_modules/.cache` に溜まり、**一回のレンダーで 6.4GB まで肥大化する**（C: を 100% まで圧迫し、レンダーが `screenshotTask` で落ちる原因になった）。この worktree では `node_modules/.cache` を `D:\pv-tmp\nm-cache` へのジャンクションにして、C: を消費しない構成にした。

同様に `public/assets` は**実体のコピーでなければならない**（Remotion の bundler はジャンクションを `symlink` できず `EISDIR` で失敗する）。コピーのままだと `assets/` を更新しても反映されないので、**レンダー前に実体を同期**すること。今回は BGM マスターを更新して、それだけ古い BGM が焼き込まれた。

- 確認: `ls public/assets/audio` の更新時刻が `assets/audio` と一致すること。
