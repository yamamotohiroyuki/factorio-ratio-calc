/// <reference types="vite/client" />

/**
 * vite.config.ts の define で注入する。実体は scripts/release.ts が git のタグと履歴から作る。
 * scripts/ 側は node の型が要るため src から import できず、形だけここに写している
 * （scripts/release.ts の Release / ChangeKind と揃える）。
 */
declare const __APP_VERSION__: string;
declare const __RELEASES__: {
  version: string;
  date: string;
  changes: { kind: 'feat' | 'fix' | 'perf'; text: string }[];
}[];
