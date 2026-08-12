import type { DisplayRate } from '../lib/logistics';
import type { Dict } from './ja';

/**
 * 中国語（簡体字）辞書。`Dict`（= ja.ts の型）で受けているので、キーの漏れも
 * 補間引数の食い違いもビルドで落ちる。
 * アイテム名・レシピ名は `public/data/spa/i18n/zh.json`（FactorioLab 由来）が担当する。
 * zh.json はレシピ名の 9% が未収録で、その分は data.json の英語名が出る。
 */

const RATE_UNIT: Record<DisplayRate, string> = {
  1: '/秒',
  60: '/分',
  3600: '/小时',
};

const PRESET: Record<number, string> = {
  0: '最小配置（组装机 1 / 石炉）',
  1: '升级（组装机 3 / 电炉）',
  2: '后期（铸造厂、电磁工厂等）',
};

export const zh: Dict = {
  common: {
    none: '无',
    total: '合计',
    fluid: '流体',
    close: '关闭',
    unitMachines: (_count: number) => '台',
    unitBeacons: (_count: number) => '台',
    unitInserters: (_count: number) => '台',
    unitModules: (_count: number) => '个',
    unitBelts: (_count: number) => '条',
    rateUnit: RATE_UNIT,
  },

  app: {
    title: 'Factorio 材料比例计算器',
    loading: '正在加载数据…',
    loadFailed: (message: string) => `数据加载失败：${message}`,
    loadFailedHint: '请确认 public/data/spa/data.json 是否存在。',
    targetLabel: '要生产的物品',
    quickTargets: '常用目标：',
    cycleWarning: (itemNames: string[]) =>
      `因循环或未定义而停止展开的物品：${itemNames.join('、')}`,
    treeHeading: '生产树',
    treeHint:
      '每一行显示该配方在整个系统中所需的总量。同一物品被多个分支使用时，每一行都会出现相同的' +
      '数字，因此子项之和不等于父项。第二次以后出现的行标记为“已出现”，默认折叠。',
    summaryHeading: '合计',
    copySettings: '复制设置',
    copySettingsDone: '已复制',
    copySettingsFailed: '复制失败',
    copySettingsTitle: '请粘贴到问题报告的 Settings JSON 栏',
    feedbackLink: '问题 / 建议',
    dataCredit: (baseVersion: string) =>
      `数据：FactorioLab (MIT) / Factorio ${baseVersion} + Space Age`,
  },

  picker: {
    searchPlaceholder: '按物品名称或 ID 搜索',
    notFound: '没有匹配项',
  },

  settings: {
    heading: '设置',
    langField: '语言 / Language',
    presetField: '机器预设',
    presetLabel: (presetId: number) => PRESET[presetId] ?? `预设 ${presetId}`,
    machineRankField: '机器优先级（最左优先）',
    raisePriority: '提高优先级',
    remove: '删除',
    addMachine: '＋ 添加机器…',
    moduleField: '模块（所有配方的默认值）',
    allSlots: '填满空槽',
    moduleCountOption: (count: number) => `${count} 个`,
    beaconField: '效能灯（每台机器）',
    beaconNoModule: '无模块',
    beaconDecay: (count: number, percent: string) =>
      `已应用 2.0 的效能灯衰减（${count} 台 → 每台效果 ${percent}%）`,
    researchField: '研究加成',
    miningBonus: '采矿生产力',
    recipeProductivity: '配方生产力',
    recipeProductivityHint:
      '配方生产力是对所有允许生产力的配方一律相加的默认值。各配方的数值可在每行的 ⚙ 中单独修改。',
    logisticsField: '物流',
    beltOption: (beltName: string, throughput: number) => `${beltName}（${throughput}/秒）`,
    handSize: '机械臂手爪容量',
    inserterThroughput: (perSecond: string) => `= ${perSecond}/秒`,
    rateField: '显示单位',
    maxDepthField: '展开的最大深度',
    rawPinnedField: '已固定为原料',
    reset: '重置设置',
  },

  tree: {
    statusLabel: (status): string => {
      switch (status) {
        case 'ok':
          return '';
        case 'raw':
          return '原料';
        case 'cycle':
          return '因循环而停止（视为原料）';
        case 'depth':
          return '达到深度上限而停止';
        case 'no-recipe':
          return '配方不明';
        case 'no-machine':
          return '未定义生产机器';
      }
    },
    duplicate: '已出现',
    duplicateTitle: '该物品在树中已经出现过。数字是系统整体的总量，与首次出现的行相同。',
    conversionTitle: (name: string) => `按${name}换算`,
    byproducts: '副产物：',
    recipe: '配方',
    recipeOption: (recipeName: string, recipeId: string) => `${recipeName}（${recipeId}）`,
    machine: '机器',
    module: '模块',
    useGlobal: '按通用设置',
    beacon: '效能灯',
    recipeProductivity: '该配方的生产力',
    recipeProductivityHint: '留空则按通用设置',
    effects: (speed: string, productivity: string, consumption: string) =>
      `速度 ×${speed} / 生产力 ×${productivity} / 电力 ×${consumption}`,
    perMachine: (rate: string) => `1 台 = ${rate}`,
    power: (power: string) => `电力 ${power}`,
    plusBeacon: (power: string) => ` + 效能灯 ${power}`,
    expandAgain: '继续向下展开',
    cutHere: '在此停止（视为原料）',
    resetRecipe: '恢复默认配方',
  },

  summary: {
    powerCard: '电力与污染',
    machineUsage: '机器（运转时）',
    drain: '待机电力（空载）',
    beacon: '效能灯（不共享时的上限）',
    pollution: '污染',
    rawCard: '所需原料与资源',
    kindResource: '开采/抽取',
    kindRaw: '已停止',
    beltEquivalent: (formatted: string, _count: number) => `传送带 ${formatted} 条`,
    machinesCard: '所需机器（合计）',
    builtCount: (count: number) => `建造 ${count} 台`,
    noSharing: '按不共享换算',
    perRecipeCard: '按配方明细',
    thRecipe: '配方',
    thMachine: '机器',
    thMachineCount: '台数',
    thCrafts: '制作',
    thPower: '电力',
    byproductsCard: '副产物',
    byproductsHint: '不会自动送往消耗端。如果有剩余，需要裂化等处理。',
    logisticsCard: '物流（按物品）',
    thItem: '物品',
    thProduced: '产量',
    beltCount: (formatted: string, _count: number) => `${formatted} 条`,
    inserterCount: (formatted: string, _count: number) => `${formatted} 台`,
  },

  blueprint: {
    card: '蓝图',
    copy: '复制蓝图',
    copied: '已复制',
    counts: (machines: number, recipes: number) => `机器 ${machines} 台 / 配方 ${recipes} 种`,
    empty: '没有可以放进蓝图的机器。',
    tooMany: (machines: number, limit: number) =>
      `机器达到 ${machines} 台，超过 ${limit} 台的上限，因此不生成蓝图。` +
      '请降低目标产量，或把已经量产的物品用“在此停止”视为原料。',
    layoutHint:
      '这是按配方摆放所需台数机器的结果。不包含传送带、管道、机械臂和电线杆。' +
      '台数比例是正确的，但布局并未针对效率优化。',
    beaconHint: (beacons: number) =>
      `不包含 ${beacons} 台效能灯。效果取决于范围 3 内的相邻关系，` +
      '仅仅排在一起的效能灯不会产生任何效果，粘贴出来的实物达不到计算的台数比例性能。',
    excludedHint: (machines: number) =>
      `不包含 ${machines} 台采矿机与抽水泵，因为它们只能建在资源矿脉或水面上。`,
    recipelessHint: '对于熔炉、回收机这类由输入决定配方的机器，没有设置配方。',
    manualCopy: '无法写入剪贴板。请选中下面的文字手动复制。',
  },

  release: {
    title: '更新日志',
    kind: { feat: '新功能', fix: '修复', perf: '改进' },
    empty: '还没有发布记录。',
    internalOnly: '仅有内部改动。',
    githubLink: 'GitHub 上的发布列表',
  },

  note: {
    moduleIneffective: (moduleName: string) => `${moduleName}对该配方无效，因此未装配`,
    burnerMachine: '燃烧式（不计入电力）',
  },
};
