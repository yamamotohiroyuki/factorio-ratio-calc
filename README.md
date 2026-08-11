# Factorio 素材比率計算機（2.0 + Space Age）

目標の生産レートから、必要な機械台数・素材量・電力・ベルト本数を計算する Web アプリです。
Vite + React + TypeScript + Tailwind CSS v4 で作られています。

**公開版: https://yamamotohiroyuki.github.io/factorio-ratio-calc/**

Wube Software とは無関係の非公式なファン製作物です。

不具合の報告・改善要望は [Issues](https://github.com/yamamotohiroyuki/factorio-ratio-calc/issues/new/choose) へ。
計算結果に関する報告には設定 JSON が必要です。画面下部の「設定をコピー」ボタンで取得できます。

## 起動

Node.js は `^20.19.0` または `>=22.12.0` が必要です（Vite 8 の要件）。

```bash
cd factorio-ratio-calc
npm install
npm run dev      # http://localhost:5180 が開きます
```

その他のコマンド:

```bash
npm run build    # 型チェック + 本番ビルド（dist/）
npm run preview  # ビルド結果をローカル配信
npm run verify   # 計算エンジン・ブループリント・リリース採番を検算（86 項目）
```

## 機能

- **生産ツリー** — 目標アイテムと生産レートを指定すると、素材を再帰的に展開して各段の必要機械台数を表示
- **モジュール / ビーコン** — 生産力・生産速度モジュール、ビーコン台数（2.0 の減衰プロファイル対応）で再計算
- **ベルト・インサータ本数** — 各アイテムのスループットから必要な本数・台数を換算
- **電力・原料集計** — 総電力（稼働／待機／ビーコン）、公害、必要な原料・資源、レシピ別内訳
- **ブループリント出力** — 必要台数の機械をレシピごとに並べ、レシピとモジュールを設定したブループリント文字列をコピー
- **レシピ / 機械の個別変更** — 各行の ⚙ から、そのアイテムのレシピや機械、モジュール、ビーコン数を個別に上書き
- **ここで打ち切る** — 「鉄板は既に量産済み」といった場合に、そのアイテムを原料扱いにして展開を止める
- **更新履歴** — フッタのバージョン表記から、リリースごとの変更をモーダルで表示（未読は NEW 表示）
- 設定と目標は localStorage に自動保存されます

## 計算の考え方

1 台の機械あたりの生産レートは次式で求めています（FactorioLab と同じ計算順序）。

```
効果倍率  speed / productivity / consumption
  = 1 + 機械の基礎効果 + モジュール効果 × 個数 + ビーコン効果
ビーコン効果 = モジュール効果 × ビーコンのモジュール数 × 効率(effectivity)
                × ビーコン台数 × 減衰プロファイル[台数]

1 クラフトの秒数 = レシピ時間 ÷ 機械速度 ÷ speed
1 クラフトの産出 = レシピ産出量 × productivity
1 台のレート     = 産出 ÷ 秒数
必要台数         = 目標レート ÷ 1 台のレート
```

- 下限: speed / consumption / pollution は 0.2 倍が下限
- 上限: 生産性は 4.0 倍が上限（採掘は対象外）
- 触媒（catalyst）を持つレシピは、超過分にのみ生産性を適用
- インサータのスループットは `速度(度/秒) ÷ 360 × 手の容量`
- 電力は「稼働時 = 台数 × 消費」「待機 = 切り上げ台数 × ドレイン」で計上

検算済みの代表値（`npm run verify`）:

| 内容 | 値 |
| --- | --- |
| 電気炉 鉄板 | 0.625 /秒 |
| 組立機3 電子基板 | 2.5 /秒 |
| 鋳造所 鋳造:鉄板（基礎生産性 +50%） | 3.75 /秒 |
| 電気掘削機 鉄鉱石 | 0.5 /秒 |
| 大型掘削機 鉄鉱石 | 2.5 /秒 |
| 石油精製所 高度な石油処理・石油ガス | 11 /秒 |
| 組立機3 + 生産速度モジュール3×4 | 速度 ×3.0 |
| 生産力3×4 + ビーコン8台（速度3×2） | 速度 ×4.642 |

## 制限事項

- **副産物は自動で消費先に回しません。** 高度な石油処理のように複数を産出するレシピでは、目的の産出物だけを基準に台数を計算し、残りは「副産物」として表示します。重油・軽油のクラッキングなどは、レシピを切り替えるか副産物の量を見ながら手で調整してください。
- **循環レシピ**（コバレックス濃縮、バクテリア培養、小惑星の再処理など）は無限ループを避けるため、同じアイテムが再登場した時点で打ち切って原料扱いにします。ツリー上部に警告が出ます。
- ツリーの各行は「そのブランチだけ」で必要な量です。同じ素材が複数の枝で使われる場合の実際の合計台数は「レシピ別内訳」を参照してください。
- ビーコンは共有を考慮しない上限値（機械ごとに専用ビーコンを建てた場合）で台数・電力を表示します。
- 品質（Quality）モジュールの品質計算には未対応です。
- 「レシピ生産性」は生産性が許可された全レシピに一律加算する簡易値です（アイテムごとの生産性研究を個別に指定する機能はありません）。
- 既定レシピは Nauvis 標準プレイを想定して自動選択しています（例: 石油ガス → 高度な石油処理）。惑星別の構成にする場合は各行の ⚙ から切り替えてください。
- **ブループリントは機械だけを並べたもので、レイアウトは生成しません。** ベルト・パイプ・インサータ・電柱・ビーコンは含まず、台数比は正しいものの効率を最適化した配置ではありません。採掘機・汲み上げ機は資源パッチや水辺の上でしか成立しないため除外し、炉・リサイクラーなど入力からレシピが決まる機械にはレシピを設定しません（含まれない台数は画面に表示します）。機械が 3000 台を超える場合は生成しません。

## データの出典

- レシピ・機械データ、アイコン: [FactorioLab](https://github.com/factoriolab/factoriolab)（MIT License / `public/data/spa/LICENSE-factoriolab.txt`）
  - Factorio 2.0.77 + Space Age (elevated-rails, quality) 相当
- 日本語名: FactorioLab 同梱の `ja.json` を使用。Space Age 追加分で訳が無いものは
  `public/data/spa/i18n/ja-extra.json` に有志訳を追加しています（公式訳と異なる場合があります）。
- ゲームアイコン（`public/data/spa/icons.webp`）の著作権は Wube Software に帰属します。

## ライセンス

- 本リポジトリのソースコードは [MIT License](LICENSE)。
- `public/data/spa/` のレシピ・機械データは FactorioLab 由来で、同じく MIT
  （`public/data/spa/LICENSE-factoriolab.txt`）。
- `public/data/spa/i18n/ja-extra.json` は当リポジトリ独自の有志訳で、MIT の対象に含みます。
- **ゲームアイコンは上記いずれのライセンスの対象でもありません。** 著作権は Wube Software に
  帰属し、本プロジェクトは非公式のファン製作物としてこれを同梱・配信しています。
  権利者からの削除・変更のご要望は [Issues](https://github.com/yamamotohiroyuki/factorio-ratio-calc/issues)
  までお願いします。速やかに対応します。

ファイル単位の内訳は [NOTICE](NOTICE) を参照してください。

## 公開とデプロイ

`main` への push で GitHub Actions が `npm run verify` と `npm run build` を実行し、
両方通った場合のみ GitHub Pages へ配信します（[.github/workflows/pages.yml](.github/workflows/pages.yml)）。
検算が落ちた変更は公開されません。

バージョンとリリースノートは git のタグと履歴から自動で組み立てます
（`package.json` の `version` は使いません。詳細は [ADR-0008](docs/adr/0008-release-from-git-history.md)）。

- PR は **squash merge**。**PR タイトルがそのままリリースの採番に使われます**
- `feat:` → マイナー / `fix:` `perf:` → パッチ / `!` または `BREAKING CHANGE` → メジャー
- `docs:` `chore:` などだけの変更ではタグを作らず、Pages の更新だけ行います
- デプロイが成功してからタグと GitHub Release を作ります（壊れたビルドにタグが残りません）
- 同じ履歴からアプリ内の「更新履歴」も作られ、ビルド時にバンドルへ埋め込まれます

主要な設計判断の経緯は [docs/adr/](docs/adr/) に、ドメイン用語は [CONTEXT.md](CONTEXT.md) にあります。

## 構成

```
public/data/spa/       レシピデータ・アイコンスプライト・日本語辞書
src/index.css          Tailwind の読み込み・カラーテーマ(@theme)・要素の既定スタイル
src/lib/dataset.ts     data.json の読み込み・索引・既定レシピの選択
src/lib/calc.ts        効果倍率・機械台数・生産ツリー・集計
src/lib/logistics.ts   ベルト / インサータ / 表示フォーマット
src/lib/blueprint.ts   ブループリントの機械配置・文字列化
src/components/ui.tsx  Field / Row / Btn / Chip / Card などの共通パーツ
src/components/        UI（ツリー・設定・サマリー・アイテム選択）
scripts/verify.ts      計算エンジン・リリース採番の検算スクリプト
scripts/release.ts     git のタグと履歴から採番・更新履歴を組み立てる
```

### スタイルについて

- Tailwind CSS v4 を `@tailwindcss/vite` プラグインで読み込んでいます（設定ファイル不要）。
- 配色は `src/index.css` の `@theme` に定義した CSS 変数で管理しています。
  `--color-accent` などを変えるだけで全体のトーンが変わります。
  使えるクラス名は `bg-panel` `text-muted` `border-line` のように変数名から自動生成されます。
- `input` / `select` / `button` の既定スタイルは `@layer base` にまとめてあるので、
  マークアップ側ではレイアウトのユーティリティだけを書いています。
- 繰り返し使う見た目は `src/components/ui.tsx` の小さなコンポーネントに切り出しています
  （`@apply` の多用は避ける方針）。

レシピデータを新しいバージョンに更新したい場合は、FactorioLab の
`public/data/<mod>/` から `data.json` / `icons.webp` / `i18n/ja.json` を
`public/data/spa/` に上書きコピーしてください（2.1 系にしたい場合は `2x1` を使用）。
