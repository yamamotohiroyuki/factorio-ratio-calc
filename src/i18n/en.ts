import type { DisplayRate } from '../lib/logistics';
import type { Dict } from './ja';

/**
 * 英語辞書。`Dict`（= ja.ts の型）で受けているので、キーの漏れも補間引数の食い違いもビルドで落ちる。
 * アイテム名・レシピ名は data.json の英語名がそのまま使われるので、ここには含めない。
 */

/** 個数がちょうど 1 のときだけ単数形にする。端数（0.4 台など）は複数形でよい */
const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

const RATE_UNIT: Record<DisplayRate, string> = {
  1: '/s',
  60: '/min',
  3600: '/h',
};

const PRESET: Record<number, string> = {
  0: 'Minimal (assembler 1 / stone furnace)',
  1: 'Upgraded (assembler 3 / electric furnace)',
  2: 'Late game (foundry, electromagnetic plant, …)',
};

export const en: Dict = {
  common: {
    none: 'None',
    total: 'Total',
    fluid: 'Fluid',
    close: 'Close',
    unitMachines: (count: number) => plural(count, 'machine', 'machines'),
    unitBeacons: (count: number) => plural(count, 'beacon', 'beacons'),
    unitInserters: (count: number) => plural(count, 'inserter', 'inserters'),
    unitModules: (count: number) => plural(count, 'module', 'modules'),
    unitBelts: (count: number) => plural(count, 'belt', 'belts'),
    rateUnit: RATE_UNIT,
  },

  app: {
    title: 'Factorio Ratio Calculator',
    loading: 'Loading data…',
    loadFailed: (message: string) => `Failed to load the data: ${message}`,
    loadFailedHint: 'Check that public/data/spa/data.json exists.',
    targetLabel: 'Item to produce',
    quickTargets: 'Common targets:',
    cycleWarning: (itemNames: string[]) =>
      `Stopped at these items because they are cyclic or undefined: ${itemNames.join(', ')}`,
    treeHeading: 'Production tree',
    treeHint:
      'Each row shows the total the recipe needs across the whole system. An item used by several ' +
      'branches shows the same number on every row, so children do not add up to their parent. ' +
      'Rows after the first occurrence are marked "seen" and start collapsed.',
    summaryHeading: 'Totals',
    copySettings: 'Copy settings',
    copySettingsDone: 'Copied',
    copySettingsFailed: 'Could not copy',
    copySettingsTitle: 'Paste this into the Settings JSON field of a bug report',
    feedbackLink: 'Bugs / requests',
    dataCredit: (baseVersion: string) =>
      `Data: FactorioLab (MIT) / Factorio ${baseVersion} + Space Age`,
  },

  picker: {
    searchPlaceholder: 'Search by item name or ID',
    notFound: 'No matches',
  },

  settings: {
    heading: 'Settings',
    langField: 'Language',
    presetField: 'Machine preset',
    presetLabel: (presetId: number) => PRESET[presetId] ?? `Preset ${presetId}`,
    machineRankField: 'Machine priority (leftmost wins)',
    raisePriority: 'Raise priority',
    remove: 'Remove',
    addMachine: '+ Add a machine…',
    moduleField: 'Modules (default for every recipe)',
    allSlots: 'Fill every slot',
    moduleCountOption: (count: number) => `${count}`,
    beaconField: 'Beacons (per machine)',
    beaconNoModule: 'No module',
    beaconDecay: (count: number, percent: string) =>
      `2.0 beacon falloff applied (${count} ${plural(count, 'beacon', 'beacons')} → ${percent}% each)`,
    researchField: 'Research bonuses',
    miningBonus: 'Mining productivity',
    recipeProductivity: 'Recipe productivity',
    recipeProductivityHint:
      'Recipe productivity is the default bonus applied to every recipe that allows productivity. Override it per recipe from the ⚙ on each row.',
    logisticsField: 'Logistics',
    beltOption: (beltName: string, throughput: number) => `${beltName} (${throughput}/s)`,
    handSize: 'Hand size',
    inserterThroughput: (perSecond: string) => `= ${perSecond}/s`,
    rateField: 'Display rate',
    maxDepthField: 'Maximum depth',
    rawPinnedField: 'Pinned as raw',
    reset: 'Reset settings',
  },

  tree: {
    statusLabel: (status): string => {
      switch (status) {
        case 'ok':
          return '';
        case 'raw':
          return 'Raw';
        case 'cycle':
          return 'Stopped: cyclic (treated as raw)';
        case 'depth':
          return 'Stopped: depth limit';
        case 'no-recipe':
          return 'No recipe';
        case 'no-machine':
          return 'No producing machine defined';
      }
    },
    duplicate: 'seen',
    duplicateTitle:
      'This item already appears above. The numbers are system-wide totals, so they match the first row.',
    conversionTitle: (name: string) => `In ${name}`,
    byproducts: 'Byproducts:',
    recipe: 'Recipe',
    recipeOption: (recipeName: string, recipeId: string) => `${recipeName} (${recipeId})`,
    machine: 'Machine',
    module: 'Module',
    useGlobal: 'Use global setting',
    beacon: 'Beacons',
    recipeProductivity: 'Productivity for this recipe',
    recipeProductivityHint: 'Leave empty to use the global setting',
    effects: (speed: string, productivity: string, consumption: string) =>
      `Speed ×${speed} / Productivity ×${productivity} / Power ×${consumption}`,
    perMachine: (rate: string) => `1 machine = ${rate}`,
    power: (power: string) => `Power ${power}`,
    plusBeacon: (power: string) => ` + beacons ${power}`,
    expandAgain: 'Expand this again',
    cutHere: 'Stop here (treat as raw)',
    resetRecipe: 'Reset to default recipe',
  },

  summary: {
    powerCard: 'Power and pollution',
    machineUsage: 'Machines (running)',
    drain: 'Idle power (drain)',
    beacon: 'Beacons (upper bound, no sharing)',
    pollution: 'Pollution',
    rawCard: 'Raw materials and resources',
    kindResource: 'Mined/pumped',
    kindRaw: 'Stopped',
    beltEquivalent: (formatted: string, count: number) =>
      `${formatted} ${plural(count, 'belt', 'belts')}`,
    machinesCard: 'Machines needed (total)',
    builtCount: (count: number) => `${count} to build`,
    noSharing: 'assuming no sharing',
    perRecipeCard: 'By recipe',
    thRecipe: 'Recipe',
    thMachine: 'Machine',
    thMachineCount: 'Machines',
    thCrafts: 'Crafts',
    thPower: 'Power',
    byproductsCard: 'Byproducts',
    byproductsHint:
      'These are not routed to a consumer automatically. If they pile up, add cracking or a similar recipe.',
    logisticsCard: 'Logistics (per item)',
    thItem: 'Item',
    thProduced: 'Produced',
    beltCount: (formatted: string, count: number) =>
      `${formatted} ${plural(count, 'belt', 'belts')}`,
    inserterCount: (formatted: string, count: number) =>
      `${formatted} ${plural(count, 'inserter', 'inserters')}`,
  },

  blueprint: {
    card: 'Blueprint',
    copy: 'Copy blueprint',
    copied: 'Copied',
    counts: (machines: number, recipes: number) =>
      `${machines} ${plural(machines, 'machine', 'machines')} / ` +
      `${recipes} ${plural(recipes, 'recipe', 'recipes')}`,
    empty: 'Nothing here can go into a blueprint.',
    tooMany: (machines: number, limit: number) =>
      `${machines} machines exceeds the limit of ${limit}, so no blueprint was generated. ` +
      'Lower the target rate, or mark items you already mass-produce with "Stop here".',
    layoutHint:
      'Machines are laid out by recipe in the required numbers. Belts, pipes, inserters and power ' +
      'poles are not included. The ratios are right, but the placement is not optimised.',
    beaconHint: (beacons: number) =>
      `${beacons} ${plural(beacons, 'beacon is', 'beacons are')} not included. Effects depend on ` +
      'range-3 adjacency, so beacons placed in a plain row do nothing and the pasted build will ' +
      'not reach the calculated ratios.',
    excludedHint: (machines: number) =>
      `${machines} mining ${plural(machines, 'drill or pump is', 'drills and pumps are')} not ` +
      'included, because they only work on a resource patch or water.',
    recipelessHint:
      'No recipe is set on machines whose recipe follows from their input, such as furnaces and recyclers.',
    manualCopy: 'Could not write to the clipboard. Select the text below and copy it by hand.',
  },

  release: {
    title: 'Changelog',
    kind: { feat: 'Features', fix: 'Fixes', perf: 'Improvements' },
    empty: 'No releases yet.',
    internalOnly: 'Internal changes only.',
    githubLink: 'Releases on GitHub',
  },

  note: {
    moduleIneffective: (moduleName: string) =>
      `${moduleName} has no effect on this recipe, so it was left out`,
    burnerMachine: 'Burner (not counted towards power)',
  },
};
