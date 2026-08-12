# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Factorio 2.0 + Space Age の素材比率計算 SPA。Vite + React 18 + TypeScript + Tailwind CSS v4。
コード内コメント・UI 文言・ドキュメントは日本語。既存の書き方に合わせる。

## コマンド

```bash
npm run dev      # http://localhost:5180
npm run build    # tsc -b（型チェック）+ vite build
npm run verify   # 計算エンジンの検算（node --experimental-strip-types scripts/verify.ts）
npm run preview
```

- Node は `^20.19.0 || >=22.12.0`（Vite 8 要件）。
- テストフレームワーク・ESLint・Prettier は未導入。品質ゲートは `npm run build`（strict + noUnusedLocals）と `npm run verify` の2つのみ。
- `verify.ts` は単一スクリプトで個別ケース実行の仕組み無し。特定ケースだけ見たい時は `npm run verify | grep ...` か、スクリプト末尾に一時ブロック追加。**calc.ts / dataset.ts / logistics.ts / blueprint.ts / release.ts を触ったら必ず `npm run verify`（全 110 件 pass、fail 時 exit 1）**。`src` 配下の表示文言を触った時も同様（末尾に直書き検出がある）。

## アーキテクチャ

### データ層

`public/data/spa/` は FactorioLab（MIT）からコピーした生データ。手書きしない。
更新は FactorioLab の `public/data/<mod>/` から `data.json` / `icons.webp` / `i18n/ja.json` を上書きコピー。
`i18n/ja-extra.json` のみ当リポジトリ独自（Space Age 未訳分の有志訳）。`ja.json` が優先、不足分を `ja-extra.json` が補う。

`src/lib/dataset.ts` の `loadDataset()` が `fetch('./data/spa/...')` で読み、索引（`itemRec` / `recipeRec` / `iconRec` / `producersOf`）と `defaultRecipe` を持つ `Dataset` を返す。
`Dataset` はメソッド付きのプレーンオブジェクト（クラスではない）。

**既定レシピの決定ロジック**（`dataset.ts`）は3段構え。挙動が想定と違う時はここを見る:

1. `RECIPE_PREFERENCE` — アイテムIDごとの手動固定（Nauvis 標準プレイ想定。例: 石油ガス → 高度な石油処理）
2. `isExcludedByDefault()` — recycling / technology / burn / バレル空け / spoil / reprocessing を既定候補から除外（手動選択は可）
3. `scoreRecipe()` — 残り候補のスコア降順。この並び順は UI のレシピ候補順にも使う

### 計算層 `src/lib/calc.ts`

`Config` → `adjustRecipe()` → `buildTree()` → `summarize()` の一本道。

- `adjustRecipe()` — 効果倍率（speed / productivity / consumption / pollution）と1台あたりの秒数・産出量を算出。**計算順序は FactorioLab と一致させている**（機械 baseEffect → モジュール → ビーコンで `trunc(v * modules * effectivity, 4)` → `round(perBeacon * factor, 4)`）。この trunc/round を崩すと `verify.ts` のビーコン期待値が落ちる。
- 下限 `MIN_FACTOR = 0.2`（speed / consumption / pollution）、上限 `MAX_PRODUCTIVITY = 4`（`mining` フラグは対象外）。
- catalyst 付きレシピは超過分にのみ生産性を適用。
- `buildTree()` は再帰。`path` で循環検出し `status: 'cycle'` で打ち切る（コバレックス等）。`cfg.raw` / `cfg.maxDepth` も打ち切り条件。各ノードの `rate` / `machines` / `byproducts` は**そのブランチ分のみ**で、UI はこれを直接読まない。`duplicate` は同じアイテムの 2 回目以降の出現に立つ（ツリーの DFS 順で判定）。
- `summarize()` が `recipeId` でキー集約して初めて全体の台数・電力になる。台数は小数のまま持ち、電力の drain / ビーコンは `Math.ceil(machines - 1e-9)`（実際に建てる台数）で計上する — 稼働電力は小数台数のまま。
- `indexTotals(totals)` が返す `GlobalIndex` が、ツリーの行から全体解を引く唯一の経路（ADR-0003）。`ok` の行は `produced` / `perRecipe`、打ち切りの行は `raw` を引く。ツリーの数値表示を変える時は `TreeNode` のフィールドではなくここを直す。

### ブループリント層 `src/lib/blueprint.ts`

`planBlueprint()`（同期・除外と台数の集計）→ `buildBlueprintJson()`（配置）→ `encodeBlueprintString()`（非同期・zlib deflate + base64）の3段。`Config` には何も足していないので設定3点同期は不要。

- レシピIDと機械IDは Factorio のプロトタイプ名と一致するので変換不要。ただし採掘レシピ12件は合成名（`iron-ore-mining` 等）で実在しないため、入力の無いレシピごと BP から除外する。
- `RECIPE_SETTABLE` に無い機械（炉・リサイクラー・ボイラー等）には `recipe` を付けない。未知の機械は付けない側に倒す。
- **`MODULE_INVENTORY` の `defines.inventory` 番号は公式ドキュメントに数値が無く、1.1 の値を仮定した定数。** 2026-08-11 に実機で取り込めることを確認済みだが、全機械種別を網羅した確認ではない。貼った機械にモジュールだけ入らない場合はここを疑う。
- `src/lib` 内の実行時 import は `./calc.ts` のように拡張子を付ける（verify.ts が node で直接ロードするため）。

### リリースとバージョン `scripts/release.ts`

バージョンの正体は **git のタグと履歴**。`package.json` の `version` は使わない（ADR-0008）。

- `appVersion()` / `collectReleases()` を `vite.config.ts` の `define` が呼び、`__APP_VERSION__` / `__RELEASES__` としてビルド時に埋め込む。型は `src/vite-env.d.ts` に手で写してある（scripts 側は node の型が要るため src から import できない）。
- CLI は `next-version`（採番。該当が無ければ**何も出力しない**）と `notes <version>`（Release 本文）。ワークフローはこの空文字でリリースの有無を分岐する。
- 採番は PR タイトル（squash merge の件名）で決まる。`feat` → minor / `fix`・`perf` → patch / `!`・`BREAKING CHANGE` → major。それ以外だけならタグを作らない。
- ローカルビルドは最新タグの番号を名乗る。git が無ければ `0.0.0-dev`。
- 既読バージョンは `factorio-ratio-calc/seen-version`（設定の `factorio-ratio-calc/v1` とは別キー）。

### 設定の一元管理と上書き優先順位

`Config`（`calc.ts`）がアプリ状態のほぼ全て。`App.tsx` が単一の `useState` で保持し、`set(patch)` を各パネルへ渡す。

上書きの優先順位は `cfg.perRecipe[recipeId]` > グローバル `cfg`。
**`moduleId` / `beaconModuleId` は3値**: `undefined` = グローバル設定に従う、`null` = 明示的にモジュール無し、文字列 = そのID。`??` で潰さず `!== undefined` で判定する（既存コード参照）。
`recipeProductivity` も `undefined` = グローバルに従う扱いで、同じく `!== undefined` で判定する（0% の明示指定と区別するため）。

`Config` にフィールドを追加する時は3か所を揃える:

1. `App.tsx` の `defaultConfig()`
2. `scripts/verify.ts` の `baseCfg`（型エラーで気付ける）
3. localStorage の復元はスプレッド合成（`{ ...defaultConfig(ds), ...p.cfg }`）なので旧保存データは自動で既定値が入る。`Set` や `Map` を追加する場合は `Persisted` 型と `raw` と同様のシリアライズ変換を追加

localStorage キーは `factorio-ratio-calc/v1`。保存形式に後方非互換な変更を入れるならキーを上げる。

### verify.ts の fetch シム

`scripts/verify.ts` は `globalThis.fetch` を `public/` 配下のファイル読み込みに差し替えてブラウザ用コードをそのまま実行する（`{ ok, json() }` だけを実装した最小モック）。
`loadDataset()` の URL 組み立てや fetch の使い方（`response.text()` を使う等）を変えるとここが壊れる。

### 多言語対応 `src/i18n/`（ADR-0005）

対応言語は日本語・英語・韓国語・中国語（簡体字）（`Lang`、`src/lib/types.ts`）。UI 文言とアイテム名の**2系統**が同時に切り替わる。

- **UI 文言** — `src/i18n/<lang>.ts` の辞書。`ja.ts` が型の基準（`export type Dict = typeof ja`）で、他言語は `const en: Dict = {...}` で受けるため、キーの漏れも補間引数の食い違いもビルドで落ちる。
- **アイテム名・レシピ名** — `loadDataset(lang)` が `LOCALE_FILES`（`dataset.ts`）に従って `public/data/spa/i18n/` を読む。英語は `data.json` に名前があるので追加ファイル無し。言語を変えると App がデータセットを読み直す。

UI に出る文字列は**すべて辞書に置く**。JSX やコンポーネントに直書きしない（コメントは日本語のままでよい）。

- 辞書はネストしたオブジェクトを直参照する。`const t = useT()` して `t.summary.drain` / `t.settings.beaconDecay(count, pct)` のように使う。補間ありの項目は関数値。
- キーは画面パネル単位（`app` / `picker` / `settings` / `tree` / `summary` / `blueprint` / `release`）。複数パネルで使う語だけ `common`。
- **助数詞は個数を受け取る関数**（`t.common.unitMachines(count)`）。日本語は全部「台」だが英語は対象ごとに語が変わり、1 のときだけ単数形になる。複数形の判定は各辞書の中に閉じる。
- **計算層は表示文字列を持たない。** `Adjusted.notes` は `Note`（判別可能ユニオン）で、文字列化は `TreeView.noteText()` の網羅 switch。`code` を増やすとここと辞書の両方が型で落ちる。
- 対象外: 更新履歴の本文（git のコミット件名がそのまま出る）。
- 言語の選択は `factorio-ratio-calc/lang`（設定の `v1` とは別キー）。保存が無ければ `navigator.language` から推定し、未対応なら英語。
- 言語を足す時に触るのは `Lang` / `LOCALE_FILES` / `src/i18n/<lang>.ts` / `DICTS` と `LANG_LABEL`（`src/i18n/index.tsx`）。UI コンポーネントは触らない。
- `zh.json` はレシピ名の 9% が未収録で、その分は `data.json` の英語名が出る（FactorioLab 側の欠落）。
- 直書きが残ると `npm run verify` の末尾が fail する（コメントを除いた `src` 配下を走査。`src/i18n` は対象外）。日本語以外の辞書に未翻訳が残っていないかも同時に見る（禁止する字種は言語ごとに違う。中国語は漢字を共有するのでかなだけを見る）。

### UI 層

`src/components/` は presentational 寄り。データ取得も計算も `App.tsx` の `useMemo` に集約し、各パネルは `d` / `cfg` / `set` / `rate` を props で受ける。ライブラリによる状態管理は無し。

- `ui.tsx` — `Field` / `Row` / `Btn` / `Chip` / `Card` / `cx` とテーブルセルの class 定数（`td` / `tdNum` / `th` / `thNum`）。繰り返す見た目はここに足す。
- `ItemIcon.tsx` — `icons.webp` の 64px スプライトを background-position で切り出す。シート寸法（`SHEET_W` / `SHEET_H`）はハードコードなので、`icons.webp` を差し替えたら実寸を確認して更新する。

### スタイル方針

Tailwind CSS v4 を `@tailwindcss/vite` で読み込む（設定ファイル無し）。

- 配色・フォントは `src/index.css` の `@theme` の CSS 変数。`bg-panel` / `text-muted` / `border-line` などのクラス名は変数名から自動生成される。新色は必ず `@theme` に足してから使う。
- `input` / `select` / `button` の既定見た目は `@layer base`。マークアップ側にはレイアウトのユーティリティだけ書く。
- `@apply` の多用は避け、繰り返す見た目は `ui.tsx` のコンポーネントに切り出す方針。

## 既知の制限（仕様であってバグではない）

- 副産物は自動で消費先に回さない。目的の産出物基準で台数を出し、残りは「副産物」表示。
- 循環レシピは同アイテム再登場で打ち切り、原料扱い + 警告表示。
- ツリーの各行は枝按分せず系全体の総量を出すため、子の合計は親と一致しない（ADR-0003）。
- ビーコンは共有を考慮しない上限値（機械ごとに専用ビーコン）で表示。
- Quality モジュールの品質計算は未対応（`quality` 効果は明示的にスキップしている）。
- `recipeProductivity` は生産性が許可された全レシピへの一律加算。レシピ固有の研究は `perRecipe[recipeId].recipeProductivity` で上書きするが、どのレシピに研究があるかを判別する仕組みは無い（`data.json` の技術レシピは効果の対象を持たない）。
