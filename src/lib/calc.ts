import type { Dataset } from './dataset';
import type { EffectKey, MachineJson, RecipeJson } from './types';

export interface RecipeOverride {
  machineId?: string;
  /** null = モジュール無し, undefined = グローバル設定に従う */
  moduleId?: string | null;
  moduleCount?: number;
  beaconCount?: number;
  beaconModuleId?: string | null;
  /** このレシピの生産性研究ボーナス(%)。undefined = グローバル設定に従う */
  recipeProductivity?: number;
}

export interface Config {
  /** 機械の優先順位（先頭が最優先） */
  machineRank: string[];
  /** アイテムID -> 使用レシピID（既定から変更したもの） */
  itemRecipe: Record<string, string>;
  /** レシピID -> 個別設定 */
  perRecipe: Record<string, RecipeOverride>;
  moduleId: string | null;
  /** -1 = 空きスロット全部 */
  moduleCount: number;
  beaconId: string;
  beaconModuleId: string | null;
  /** 機械1台あたりのビーコン数 */
  beaconCount: number;
  /** 採掘生産性ボーナス(%) */
  miningBonus: number;
  /** 研究生産性ボーナス(%)。素材レシピの生産性研究(鉄板/銅板/回路など)にも使う簡易値 */
  recipeProductivity: number;
  /** 原料として扱う（それ以上分解しない）アイテム */
  raw: Set<string>;
  beltId: string;
  inserterId: string;
  /** インサーターの手の容量（研究ボーナス込み） */
  handSize: number;
  maxDepth: number;
}

export interface Effects {
  speed: number;
  productivity: number;
  consumption: number;
  pollution: number;
}

export interface Adjusted {
  recipe: RecipeJson;
  machineId?: string;
  machine?: MachineJson;
  effects: Effects;
  /** 1台の機械が1クラフトに要する秒数 */
  time: number;
  /** 生産性込みの産出量 */
  out: Record<string, number>;
  in: Record<string, number>;
  moduleId: string | null;
  moduleCount: number;
  beaconCount: number;
  beaconModuleId: string | null;
  /** 機械1台の電力(kW, 稼働時) */
  usageKW: number;
  /** 機械1台のドレイン(kW) */
  drainKW: number;
  /** 機械1台あたりのビーコン電力(kW) */
  beaconKW: number;
  /** 機械1台あたりの公害(/s) */
  pollution: number;
  notes: Note[];
}

/**
 * 計算層が返す警告。表示文字列ではなくコードと生データで持ち、翻訳は UI 層の責務にする（ADR-0005）。
 * code を増やすと辞書側の網羅チェックがビルドで落ちる。
 */
export type Note =
  | { code: 'moduleIneffective'; moduleId: string }
  | { code: 'burnerMachine' };

const MIN_FACTOR = 0.2;
const MAX_PRODUCTIVITY = 4;
const POLLUTION_FACTOR = 60;

/**
 * 実際に建てる台数（必要台数の切り上げ）。
 * 待機電力・ビーコン・モジュールの個数、ブループリントの実体数はこちらで数える。
 */
export function builtMachines(machines: number): number {
  return Math.ceil(machines - 1e-9);
}

function trunc(v: number, digits: number): number {
  const f = 10 ** digits;
  return Math.trunc(v * f) / f;
}
function round(v: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export function chooseMachine(d: Dataset, recipe: RecipeJson, cfg: Config): string | undefined {
  const ov = cfg.perRecipe[recipe.id]?.machineId;
  if (ov && recipe.producers?.includes(ov)) return ov;
  const producers = recipe.producers ?? [];
  if (producers.length === 0) return undefined;
  for (const m of cfg.machineRank) if (producers.includes(m)) return m;
  // ランクに無ければ「速度が最大のもの」を選ぶ
  return [...producers].sort(
    (a, b) => (d.machine(b)?.speed ?? 0) - (d.machine(a)?.speed ?? 0),
  )[0];
}

export function chooseRecipe(d: Dataset, itemId: string, cfg: Config): string | undefined {
  const ov = cfg.itemRecipe[itemId];
  if (ov && d.recipeRec[ov]) return ov;
  return d.defaultRecipe[itemId];
}

function allowed(recipe: RecipeJson, machine: MachineJson | undefined, key: EffectKey): boolean {
  if (recipe.disallowedEffects?.includes(key)) return false;
  if (machine?.disallowedEffects?.includes(key)) return false;
  return true;
}

/**
 * レシピ生産性研究のボーナスが乗るレシピか。
 * 採掘レシピは採掘生産性ボーナスが担当するため対象外。UI の入力欄の出し分けにも使う。
 */
export function recipeProductivityApplies(
  recipe: RecipeJson,
  machine: MachineJson | undefined,
): boolean {
  if ((recipe.flags ?? []).includes('mining')) return false;
  return allowed(recipe, machine, 'productivity');
}

/** モジュールの「主目的」の効果が禁止されている場合は装着しない */
function moduleIsUseful(
  d: Dataset,
  moduleId: string,
  recipe: RecipeJson,
  machine: MachineJson | undefined,
): boolean {
  const m = d.module(moduleId);
  if (!m) return false;
  if (m.productivity) return allowed(recipe, machine, 'productivity');
  if (m.speed && m.speed > 0) return allowed(recipe, machine, 'speed');
  if (m.consumption && m.consumption < 0) return allowed(recipe, machine, 'consumption');
  if (m.quality) return allowed(recipe, machine, 'quality');
  return true;
}

export function adjustRecipe(d: Dataset, recipeId: string, cfg: Config): Adjusted {
  const recipe = d.recipeRec[recipeId];
  const notes: Note[] = [];
  const machineId = chooseMachine(d, recipe, cfg);
  const machine = machineId ? d.machine(machineId) : undefined;
  const ov = cfg.perRecipe[recipeId] ?? {};

  const eff: Effects = { speed: 1, productivity: 1, consumption: 1, pollution: 1 };
  const flags = new Set(recipe.flags ?? []);

  const recipeProd =
    ov.recipeProductivity !== undefined ? ov.recipeProductivity : cfg.recipeProductivity;

  if (flags.has('mining')) eff.productivity += cfg.miningBonus / 100;
  if (recipeProd && recipeProductivityApplies(recipe, machine))
    eff.productivity += recipeProd / 100;

  if (machine?.baseEffect) {
    for (const [k, v] of Object.entries(machine.baseEffect)) {
      const key = k as EffectKey;
      if (key === 'quality' || v == null) continue;
      (eff as unknown as Record<string, number>)[key] += v;
    }
  }

  // --- 機械スロットのモジュール ---
  const slots = machine?.modules ?? 0;
  let moduleId = ov.moduleId !== undefined ? ov.moduleId : cfg.moduleId;
  let moduleCount = ov.moduleCount !== undefined ? ov.moduleCount : cfg.moduleCount;
  if (moduleCount < 0) moduleCount = slots;
  moduleCount = Math.max(0, Math.min(moduleCount, slots));
  if (moduleId && !moduleIsUseful(d, moduleId, recipe, machine)) {
    notes.push({ code: 'moduleIneffective', moduleId });
    moduleId = null;
    moduleCount = 0;
  }
  if (moduleId && moduleCount > 0) {
    const m = d.module(moduleId)!;
    const apply = (key: EffectKey, v: number | undefined) => {
      if (!v || key === 'quality') return;
      if (!allowed(recipe, machine, key)) return;
      (eff as unknown as Record<string, number>)[key] += v * moduleCount;
    };
    apply('speed', m.speed);
    apply('productivity', m.productivity);
    apply('consumption', m.consumption);
    apply('pollution', m.pollution);
  } else {
    moduleCount = 0;
  }

  // --- ビーコン ---
  const beaconCount = Math.max(0, ov.beaconCount !== undefined ? ov.beaconCount : cfg.beaconCount);
  const beaconModuleId =
    ov.beaconModuleId !== undefined ? ov.beaconModuleId : cfg.beaconModuleId;
  const beacon = d.beacon(cfg.beaconId);
  let beaconKW = 0;
  if (beacon && beaconCount > 0 && beaconModuleId) {
    const bm = d.module(beaconModuleId);
    const profileIndex = Math.round(beaconCount) - 1;
    const scale = beacon.profile?.[profileIndex] ?? 1;
    const factor = beaconCount * scale;
    if (bm) {
      const applyBeacon = (key: EffectKey, v: number | undefined) => {
        if (!v || key === 'quality') return;
        if (beacon.disallowedEffects?.includes(key)) return;
        if (!allowed(recipe, machine, key)) return;
        const perBeacon = trunc(v * beacon.modules * beacon.effectivity, 4);
        (eff as unknown as Record<string, number>)[key] += round(perBeacon * factor, 4);
      };
      applyBeacon('speed', bm.speed);
      applyBeacon('productivity', bm.productivity);
      applyBeacon('consumption', bm.consumption);
      applyBeacon('pollution', bm.pollution);
    }
    beaconKW = (beacon.usage ?? 0) * beaconCount;
  }

  // --- 下限/上限 ---
  if (eff.speed < MIN_FACTOR) eff.speed = MIN_FACTOR;
  if (eff.consumption < MIN_FACTOR) eff.consumption = MIN_FACTOR;
  if (eff.pollution < MIN_FACTOR) eff.pollution = MIN_FACTOR;
  if (!flags.has('mining') && eff.productivity > MAX_PRODUCTIVITY)
    eff.productivity = MAX_PRODUCTIVITY;

  // --- 時間・産出量 ---
  const machineSpeed = machine?.speed ?? 1;
  const time = recipe.time / machineSpeed / eff.speed;

  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(recipe.out)) {
    const cat = recipe.catalyst?.[id];
    if (cat != null) {
      const affected = v - cat;
      out[id] = affected > 0 ? cat + affected * eff.productivity : v;
    } else {
      out[id] = v * eff.productivity;
    }
  }
  const inp: Record<string, number> = {};
  const ingredientUsage = machine?.ingredientUsage ?? 1;
  for (const [id, v] of Object.entries(recipe.in)) inp[id] = v * ingredientUsage;

  const isElectric = machine?.type === 'electric';
  const usageKW = isElectric ? (machine?.usage ?? 0) * eff.consumption : 0;
  const drainKW = isElectric ? (machine?.drain ?? 0) : 0;
  if (machine && !isElectric) notes.push({ code: 'burnerMachine' });

  const pollution = flags.has('infinite')
    ? 0
    : ((machine?.pollution ?? 0) / POLLUTION_FACTOR) * eff.pollution * eff.consumption;

  return {
    recipe,
    machineId,
    machine,
    effects: eff,
    time,
    out,
    in: inp,
    moduleId: moduleCount > 0 ? moduleId : null,
    moduleCount,
    beaconCount,
    beaconModuleId,
    usageKW,
    drainKW,
    beaconKW,
    pollution,
    notes,
  };
}

// ---------------------------------------------------------------------------
// 生産ツリー
// ---------------------------------------------------------------------------

export type NodeStatus = 'ok' | 'raw' | 'cycle' | 'depth' | 'no-recipe' | 'no-machine';

export interface TreeNode {
  key: string;
  itemId: string;
  /**
   * このブランチで必要な生産レート (items/s)。
   * 表示は枝按分せず全体解を出すため、UI はこの値ではなく `indexTotals()` の索引を引く（ADR-0003）。
   */
  rate: number;
  status: NodeStatus;
  depth: number;
  /** 同じアイテムがツリー内で既に出現しているか（2回目以降が true） */
  duplicate: boolean;
  recipeId?: string;
  adjusted?: Adjusted;
  /** 必要機械台数 */
  machines?: number;
  /** クラフト回数/秒 */
  crafts?: number;
  children: TreeNode[];
  /** 同レシピの副産物 (items/s) */
  byproducts: { itemId: string; rate: number }[];
}

export function buildTree(d: Dataset, targetItem: string, targetRate: number, cfg: Config): TreeNode {
  let counter = 0;
  const seen = new Set<string>();
  const visit = (itemId: string, rate: number, depth: number, path: string[]): TreeNode => {
    const key = `${itemId}#${counter++}`;
    const duplicate = seen.has(itemId);
    seen.add(itemId);
    const base: TreeNode = {
      key,
      itemId,
      rate,
      status: 'ok',
      depth,
      duplicate,
      children: [],
      byproducts: [],
    };

    if (cfg.raw.has(itemId)) return { ...base, status: 'raw' };
    if (path.includes(itemId)) return { ...base, status: 'cycle' };
    if (depth >= cfg.maxDepth) return { ...base, status: 'depth' };

    const recipeId = chooseRecipe(d, itemId, cfg);
    if (!recipeId) return { ...base, status: 'raw' };

    const adj = adjustRecipe(d, recipeId, cfg);
    if (!adj.machineId) return { ...base, status: 'no-machine', recipeId, adjusted: adj };

    const outPerCraft = adj.out[itemId];
    if (!outPerCraft || outPerCraft <= 0) return { ...base, status: 'no-recipe', recipeId };

    const crafts = rate / outPerCraft; // クラフト/秒
    const perMachine = outPerCraft / adj.time; // 1台の生産レート
    const machines = rate / perMachine;

    const children = Object.entries(adj.in).map(([inId, amount]) =>
      visit(inId, crafts * amount, depth + 1, [...path, itemId]),
    );
    const byproducts = Object.entries(adj.out)
      .filter(([id]) => id !== itemId)
      .map(([id, amount]) => ({ itemId: id, rate: crafts * amount }));

    return { ...base, recipeId, adjusted: adj, machines, crafts, children, byproducts };
  };
  return visit(targetItem, targetRate, 0, []);
}

// ---------------------------------------------------------------------------
// 集計
// ---------------------------------------------------------------------------

export interface RecipeTotal {
  recipeId: string;
  machineId?: string;
  machines: number;
  crafts: number;
  usageKW: number;
  drainKW: number;
  beaconKW: number;
  pollution: number;
  moduleId: string | null;
  moduleCount: number;
  beaconCount: number;
}

export interface Totals {
  perRecipe: RecipeTotal[];
  /** 原料（それ以上分解しないアイテム） */
  raw: { itemId: string; rate: number }[];
  /** 資源（採掘・汲み上げ等、入力の無いレシピで得るもの） */
  resources: { itemId: string; rate: number }[];
  byproducts: { itemId: string; rate: number }[];
  /** アイテムごとの総生産レート */
  produced: { itemId: string; rate: number }[];
  machines: { machineId: string; count: number }[];
  modules: { moduleId: string; count: number }[];
  beacons: number;
  totalUsageKW: number;
  totalDrainKW: number;
  totalBeaconKW: number;
  totalPollution: number;
  cycles: string[];
}

export function summarize(tree: TreeNode): Totals {
  const perRecipe = new Map<string, RecipeTotal>();
  const adjOf = new Map<string, Adjusted>();
  const raw = new Map<string, number>();
  const resources = new Map<string, number>();
  const byproducts = new Map<string, number>();
  const produced = new Map<string, number>();
  const cycles = new Set<string>();

  const walk = (n: TreeNode) => {
    if (n.status === 'raw' || n.status === 'depth' || n.status === 'no-recipe' || n.status === 'no-machine') {
      raw.set(n.itemId, (raw.get(n.itemId) ?? 0) + n.rate);
      if (n.status === 'no-machine' || n.status === 'no-recipe') cycles.add(n.itemId);
      return;
    }
    if (n.status === 'cycle') {
      raw.set(n.itemId, (raw.get(n.itemId) ?? 0) + n.rate);
      cycles.add(n.itemId);
      return;
    }
    const adj = n.adjusted!;
    produced.set(n.itemId, (produced.get(n.itemId) ?? 0) + n.rate);
    if (Object.keys(adj.in).length === 0)
      resources.set(n.itemId, (resources.get(n.itemId) ?? 0) + n.rate);
    const cur = perRecipe.get(n.recipeId!) ?? {
      recipeId: n.recipeId!,
      machineId: adj.machineId,
      machines: 0,
      crafts: 0,
      usageKW: 0,
      drainKW: 0,
      beaconKW: 0,
      pollution: 0,
      moduleId: adj.moduleId,
      moduleCount: adj.moduleCount,
      beaconCount: adj.beaconCount,
    };
    cur.machines += n.machines!;
    cur.crafts += n.crafts!;
    perRecipe.set(n.recipeId!, cur);
    adjOf.set(n.recipeId!, adj);
    for (const b of n.byproducts)
      byproducts.set(b.itemId, (byproducts.get(b.itemId) ?? 0) + b.rate);
    n.children.forEach(walk);
  };
  walk(tree);

  const machines = new Map<string, number>();
  const modules = new Map<string, number>();
  let beacons = 0;
  let totalUsageKW = 0;
  let totalDrainKW = 0;
  let totalBeaconKW = 0;
  let totalPollution = 0;

  const list = [...perRecipe.values()];
  for (const t of list) {
    const adj = adjOf.get(t.recipeId)!;
    const built = builtMachines(t.machines);
    t.usageKW = t.machines * adj.usageKW;
    t.drainKW = built * adj.drainKW;
    t.beaconKW = built * adj.beaconKW;
    t.pollution = t.machines * adj.pollution;
    totalUsageKW += t.usageKW;
    totalDrainKW += t.drainKW;
    totalBeaconKW += t.beaconKW;
    totalPollution += t.pollution;

    if (t.machineId) machines.set(t.machineId, (machines.get(t.machineId) ?? 0) + t.machines);
    if (t.moduleId)
      modules.set(t.moduleId, (modules.get(t.moduleId) ?? 0) + built * t.moduleCount);
    beacons += built * t.beaconCount;
  }

  return {
    perRecipe: list.sort((a, b) => b.machines - a.machines),
    raw: [...raw.entries()].map(([itemId, rate]) => ({ itemId, rate })).sort((a, b) => b.rate - a.rate),
    resources: [...resources.entries()]
      .map(([itemId, rate]) => ({ itemId, rate }))
      .sort((a, b) => b.rate - a.rate),
    byproducts: [...byproducts.entries()]
      .map(([itemId, rate]) => ({ itemId, rate }))
      .sort((a, b) => b.rate - a.rate),
    produced: [...produced.entries()]
      .map(([itemId, rate]) => ({ itemId, rate }))
      .sort((a, b) => b.rate - a.rate),
    machines: [...machines.entries()]
      .map(([machineId, count]) => ({ machineId, count }))
      .sort((a, b) => b.count - a.count),
    modules: [...modules.entries()].map(([moduleId, count]) => ({ moduleId, count })),
    beacons,
    totalUsageKW,
    totalDrainKW,
    totalBeaconKW,
    totalPollution,
    cycles: [...cycles],
  };
}

// ---------------------------------------------------------------------------
// 全体解の引き当て（ADR-0003）
// ---------------------------------------------------------------------------

/**
 * ツリーの行から系全体の値を引くための索引。
 * 1基の石油精製所が石油ガスと軽油の需要を同時に満たすとき、その台数を枝ごとに按分する
 * 自然な方法は存在しないため、各行にはそのアイテム / レシピが系全体で必要とする総量を出す。
 */
export interface GlobalIndex {
  /** その行のアイテムが系全体で必要とする総レート (items/s) */
  rateOf(node: TreeNode): number;
  /** その行のレシピが系全体で必要とする総台数。台数を持たない行は undefined */
  machinesOf(node: TreeNode): number | undefined;
  /** その行のレシピが系全体で産む副産物 (items/s) */
  byproductsOf(node: TreeNode): { itemId: string; rate: number }[];
}

export function indexTotals(totals: Totals): GlobalIndex {
  const produced = new Map(totals.produced.map((p) => [p.itemId, p.rate]));
  const raw = new Map(totals.raw.map((r) => [r.itemId, r.rate]));
  const perRecipe = new Map(totals.perRecipe.map((t) => [t.recipeId, t]));

  return {
    rateOf(node) {
      // 打ち切った行は系の中で生産されないので、外部から供給する総量（raw 側）を引く
      const totalOf = node.status === 'ok' ? produced : raw;
      return totalOf.get(node.itemId) ?? node.rate;
    },
    machinesOf(node) {
      return node.recipeId ? perRecipe.get(node.recipeId)?.machines : undefined;
    },
    byproductsOf(node) {
      const adj = node.adjusted;
      const total = node.recipeId ? perRecipe.get(node.recipeId) : undefined;
      if (!adj || !total) return [];
      return Object.entries(adj.out)
        .filter(([id]) => id !== node.itemId)
        .map(([itemId, amount]) => ({ itemId, rate: total.crafts * amount }));
    },
  };
}
