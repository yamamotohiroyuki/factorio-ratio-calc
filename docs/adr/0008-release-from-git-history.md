# バージョンとリリースノートを git の履歴から組み立てる

利用者は Pages に配信された1つの URL を見るだけなので、いま自分が触っているのがどの版で何が変わったのかを知る手段が無い。
そこで main への squash merge をリリースの単位とし、conventional commits の種別から採番して GitHub Release を作り、同じ履歴から作った更新履歴をアプリ内にも表示する。
バージョンの正体は git のタグと履歴だけとし、`package.json` の `version` も `CHANGELOG.md` も持たない。

## Considered Options

- **release-please** — 実績があり保守も要らないが、main へのマージで直接リリースされず「リリース PR」を挟むため、マージが常に2回になる。1人で開発している間はこの承認点が価値を持たない。
- **semantic-release** — マージ即リリースができるが、npm へ公開しない静的 SPA に対してプラグイン群で devDependencies が十数個増える。品質ゲートを build と verify の2つに保つ方針（ADR-0007）と釣り合わない。
- **`package.json` と `CHANGELOG.md` をワークフローがコミットバック** — リポジトリを見れば現行バージョンが分かるが、bot が main へ push するため CI の自己再帰を止める仕掛けが要り、リリースごとに `chore(release)` コミットが履歴へ混ざる。
- **アプリ内の更新履歴を GitHub Releases API から実行時に取得** — リリース本文を後から手直しできるが、外部通信と未認証のレート制限（60 req/h/IP）を持ち込み、バックエンドを持たない前提（ADR-0007）から外れる。

## Consequences

- 採番の判定・GitHub Release の本文・アプリ内の更新履歴が `scripts/release.ts` の1実装を通る。3者の食い違いが起きない代わりに、GitHub 上でリリース本文を手直ししても、ビルド時に埋め込まれたアプリ内の表示は変わらない。
- **PR タイトルが採番を決める。** squash merge の既定コミットメッセージを「PR タイトル」に設定してある。conventional commits の形（`feat:` / `fix:` / `perf:` / `!` / `BREAKING CHANGE`）でないタイトルは無視され、リリースが静かに起きない。
- `feat` / `fix` / `perf` が1件も無いマージではタグを作らず、Pages の更新だけ行う。表示上のバージョンは据え置かれ、その間の変更は更新履歴に出ない。
- タグと Release はデプロイが成功してから作る。build か verify が落ちれば実体の無いバージョンがタグとして残らない。
- `package.json` の `version` は参照しない。ローカルでビルドすると最新タグの番号が出るため、未リリースの変更を含んだ手元のビルドは1つ前の番号を名乗る。git が無い環境では `0.0.0-dev` になる。
- 更新履歴はビルド時にバンドルへ埋め込む。リリースが増えるほど初期バンドルが増えるが、1件あたり数百バイトで、外部通信もオフライン時の失敗表示も持たずに済む。
- 既読バージョンは `factorio-ratio-calc/seen-version` に持ち、設定（`factorio-ratio-calc/v1`）とは分ける。不具合報告用の設定 JSON に既読状態を混ぜないため。
