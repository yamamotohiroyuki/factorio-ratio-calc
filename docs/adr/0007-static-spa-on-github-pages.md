# 静的 SPA として GitHub Pages で配信し、バックエンドを持たない

`yamamotohiroyuki/factorio-ratio-calc` を public で作成し、GitHub Actions でビルドして GitHub Pages に配信する。
サーバ側の処理・保存・認証は持たない。状態はすべて `localStorage` に置く。

## Consequences

- **バックエンドを持たないことは制約として明示的に受け入れる。** これは既に判断に効いており、ブループリントのサイト内ギャラリー案（ADR-0004）はこの制約を理由に外している。今後「投稿を集める」「共有リンクをサーバで発行する」類の要望は、この前提ごと見直さない限り採らない。
- `vite.config.ts` は既に `base: './'` で、`loadDataset()` の fetch も相対パス。プロジェクトページの `/factorio-ratio-calc/` 配下でビルド設定を変えずに動く。
- CI は main への push で build と verify を通してからデプロイし、verify が落ちた場合は公開しない。pull request では build と verify のみを回す（fork からの PR は `GITHUB_TOKEN` が read-only でデプロイできないため）。これにより CLAUDE.md が定める2つの品質ゲートが自動で強制される。
- `dist` は `.gitignore` に残したまま、Actions のアーティファクト経由で配信する。ビルド成果物を履歴に入れると diff がミニファイで埋まりレビューが成立しなくなる。
- issue は Issue Forms で受ける。「計算が合わない」「翻訳の誤り」「機能要望」「不具合」の4種を用意し、計算系には設定 JSON の貼付欄を必須にする。状態は `localStorage` の `Persisted` に全部入っているので、アプリ側にコピーボタンを付けて報告者に貼らせる。ブループリントのクリップボードコピー（ADR-0004）と同じ経路を使う。
- テンプレートの表記は英語とし、本文は日本語でもよい旨を明記する。Issue Forms はロケール切替を持たないため1式に決める必要があり、ADR-0005 で対応言語に韓国語・中国語を含めた以上、日本語だけの入口は成立しない。
