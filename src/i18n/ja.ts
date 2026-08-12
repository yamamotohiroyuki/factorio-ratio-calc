import type { NodeStatus } from '../lib/calc';
import type { DisplayRate } from '../lib/logistics';

/**
 * UI 文言の基準辞書。日本語を型の基準にして他言語へ検査をかける（ADR-0005）。
 * アイテム名・レシピ名は data.json 側の i18n（`ja.json` / `ja-extra.json`）が担当するのでここには置かない。
 * リリースノートの本文も git のコミット件名がそのまま出るため対象外。
 */

const RATE_UNIT: Record<DisplayRate, string> = {
  1: '/秒',
  60: '/分',
  3600: '/時',
};

/** data.json のプリセット id に対応する呼び名。未知の id はそのまま番号で出す */
const PRESET: Record<number, string> = {
  0: '最小構成（組立機1 / 石炉）',
  1: 'アップグレード（組立機3 / 電気炉）',
  2: '終盤（鋳造所・電磁プラント等）',
};

export const ja = {
  common: {
    none: 'なし',
    total: '合計',
    fluid: '流体',
    close: '閉じる',
    /*
     * 助数詞。日本語では全部「台」で個数にも依らないが、数える対象ごとに語が変わる言語
     * （英語の machine / beacon / inserter）と、単複で形が変わる言語があるので、
     * 対象ごとにキーを分けたうえで個数を渡す。日本語側は個数を使わない。
     */
    unitMachines: (_count: number) => '台',
    unitBeacons: (_count: number) => '台',
    unitInserters: (_count: number) => '台',
    unitModules: (_count: number) => '個',
    unitBelts: (_count: number) => '本',
    rateUnit: RATE_UNIT,
  },

  app: {
    title: 'Factorio 素材比率計算機',
    loading: 'データを読み込み中…',
    loadFailed: (message: string) => `データの読み込みに失敗しました: ${message}`,
    loadFailedHint: 'public/data/spa/data.json があるか確認してください。',
    targetLabel: '作りたいもの',
    quickTargets: 'よく使う目標:',
    cycleWarning: (itemNames: string[]) =>
      `循環または未定義のため打ち切ったアイテム: ${itemNames.join('、')}`,
    treeHeading: '生産ツリー',
    treeHint:
      '各行は、そのレシピが系全体で必要とする総量です。同じアイテムが複数の枝で使われる場合は' +
      'どの行にも同じ数字が出るため、子の合計は親と一致しません。2 回目以降の行は「既出」として' +
      '初期状態では畳んであります。',
    summaryHeading: '合計',
    copySettings: '設定をコピー',
    copySettingsDone: 'コピーしました',
    copySettingsFailed: 'コピーできませんでした',
    copySettingsTitle: '不具合報告の Settings JSON 欄に貼ってください',
    feedbackLink: '不具合・要望',
    dataCredit: (baseVersion: string) =>
      `データ: FactorioLab (MIT) / Factorio ${baseVersion} + Space Age`,
  },

  picker: {
    searchPlaceholder: 'アイテム名で検索（日本語 / 英語 / ID）',
    notFound: '見つかりません',
  },

  settings: {
    heading: '設定',
    langField: '言語 / Language',
    presetField: '機械プリセット',
    presetLabel: (presetId: number) => PRESET[presetId] ?? `プリセット ${presetId}`,
    machineRankField: '機械の優先順位（左が最優先）',
    raisePriority: '優先度を上げる',
    remove: '削除',
    addMachine: '＋ 機械を追加…',
    moduleField: 'モジュール（全レシピ共通の既定）',
    allSlots: '空きスロット全部',
    moduleCountOption: (count: number) => `${count} 個`,
    beaconField: 'ビーコン（機械1台あたり）',
    beaconNoModule: 'モジュールなし',
    beaconDecay: (count: number, percent: string) =>
      `2.0 のビーコン数減衰を適用（${count} 台 → 1台あたりの効き ${percent}%）`,
    researchField: '研究ボーナス',
    miningBonus: '採掘生産性',
    recipeProductivity: 'レシピ生産性',
    recipeProductivityHint:
      'レシピ生産性は「生産性が許可されたレシピ」に一律で加算する既定値です。レシピごとの値は各行の ⚙ から変えられます。',
    logisticsField: '物流',
    beltOption: (beltName: string, throughput: number) => `${beltName}（${throughput}/秒）`,
    handSize: '手の容量',
    inserterThroughput: (perSecond: string) => `= ${perSecond}/秒`,
    rateField: '表示単位',
    maxDepthField: '展開の最大深さ',
    rawPinnedField: '原料として固定中',
    reset: '設定をリセット',
  },

  tree: {
    statusLabel: (status: NodeStatus): string => {
      switch (status) {
        case 'ok':
          return '';
        case 'raw':
          return '原料';
        case 'cycle':
          return '循環のため打ち切り（原料扱い）';
        case 'depth':
          return '深さ上限で打ち切り';
        case 'no-recipe':
          return 'レシピ不明';
        case 'no-machine':
          return '生産機械が定義されていません';
      }
    },
    duplicate: '既出',
    duplicateTitle:
      'このアイテムはツリー内で既に出ています。数字は系全体の総量なので初回の行と同じです。',
    conversionTitle: (name: string) => `${name} 換算`,
    byproducts: '副産物:',
    recipe: 'レシピ',
    recipeOption: (recipeName: string, recipeId: string) => `${recipeName}（${recipeId}）`,
    machine: '機械',
    module: 'モジュール',
    useGlobal: '共通設定に従う',
    beacon: 'ビーコン',
    recipeProductivity: 'このレシピの生産性',
    recipeProductivityHint: '空欄なら共通設定に従う',
    effects: (speed: string, productivity: string, consumption: string) =>
      `速度 ×${speed} / 生産性 ×${productivity} / 電力 ×${consumption}`,
    perMachine: (rate: string) => `1台 = ${rate}`,
    power: (power: string) => `電力 ${power}`,
    plusBeacon: (power: string) => ` + ビーコン ${power}`,
    expandAgain: 'これ以降も展開する',
    cutHere: 'ここで打ち切る（原料扱い）',
    resetRecipe: 'レシピを既定に戻す',
  },

  summary: {
    powerCard: '電力・公害',
    machineUsage: '機械（稼働時）',
    drain: '待機電力（ドレイン）',
    beacon: 'ビーコン（共有なしの上限）',
    pollution: '公害',
    rawCard: '必要な原料・資源',
    kindResource: '採掘/汲み上げ',
    kindRaw: '打ち切り',
    beltEquivalent: (formatted: string, _count: number) => `ベルト ${formatted}本`,
    machinesCard: '必要な機械（合計）',
    builtCount: (count: number) => `建設 ${count}台`,
    noSharing: '共有なし換算',
    perRecipeCard: 'レシピ別内訳',
    thRecipe: 'レシピ',
    thMachine: '機械',
    thMachineCount: '台数',
    thCrafts: 'クラフト',
    thPower: '電力',
    byproductsCard: '副産物',
    byproductsHint: '自動では消費先に回しません。余る場合はクラッキング等の処理が必要です。',
    logisticsCard: '物流（アイテム別）',
    thItem: 'アイテム',
    thProduced: '生産',
    beltCount: (formatted: string, _count: number) => `${formatted}本`,
    inserterCount: (formatted: string, _count: number) => `${formatted}台`,
  },

  blueprint: {
    card: 'ブループリント',
    copy: 'ブループリントをコピー',
    copied: 'コピーしました',
    counts: (machines: number, recipes: number) =>
      `機械 ${machines} 台 / レシピ ${recipes} 種`,
    empty: 'ブループリントにできる機械がありません。',
    tooMany: (machines: number, limit: number) =>
      `機械が ${machines} 台で上限 ${limit} 台を超えるため生成しません。` +
      '目標レートを下げるか、量産済みのアイテムを「ここで打ち切る」で原料扱いにしてください。',
    layoutHint:
      '必要台数の機械をレシピごとに並べたものです。ベルト・パイプ・インサータ・電柱は含みません。' +
      '台数比は正しいですが、効率を最適化した配置ではありません。',
    beaconHint: (beacons: number) =>
      `ビーコン ${beacons} 台は含まれません。範囲3の隣接が効果を左右するため、` +
      '並べただけのビーコンは一台も効果を持たず、貼った実物は計算した台数比の性能を出しません。',
    excludedHint: (machines: number) =>
      `採掘機・汲み上げ機 ${machines} 台は含まれません。資源パッチや水辺の上でしか成立しないためです。`,
    recipelessHint:
      '炉・リサイクラーなど入力からレシピが決まる機械には、レシピを設定していません。',
    manualCopy: 'クリップボードに書き込めませんでした。下の文字列を選択してコピーしてください。',
  },

  release: {
    title: '更新履歴',
    kind: { feat: '新機能', fix: '修正', perf: '改善' },
    empty: 'まだリリースがありません。',
    internalOnly: '内部の変更のみ。',
    githubLink: 'GitHub のリリース一覧',
  },

  note: {
    moduleIneffective: (moduleName: string) =>
      `${moduleName}はこのレシピでは効果が無いため未装着`,
    burnerMachine: '燃料式（電力に計上しません）',
  },
};

/** 他言語の辞書はこの型で検査する。キー漏れも補間引数の食い違いもビルドで落ちる */
export type Dict = typeof ja;
