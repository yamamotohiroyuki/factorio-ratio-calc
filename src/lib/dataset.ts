import type {
  BeaconJson,
  DataJson,
  I18nJson,
  IconJson,
  ItemJson,
  Lang,
  MachineJson,
  ModuleJson,
  PresetJson,
  RecipeJson,
} from './types';

export interface Dataset {
  version: Record<string, string>;
  items: ItemJson[];
  recipes: RecipeJson[];
  itemRec: Record<string, ItemJson>;
  recipeRec: Record<string, RecipeJson>;
  iconRec: Record<string, IconJson>;
  categories: { id: string; name: string }[];
  presets: PresetJson[];
  /** アイテムID -> それを産出するレシピID一覧（除外レシピを含む・スコア降順） */
  producersOf: Record<string, string[]>;
  /** アイテムID -> 既定レシピID（無ければ undefined = 原料扱い） */
  defaultRecipe: Record<string, string | undefined>;
  machineIds: string[];
  moduleIds: string[];
  beaconIds: string[];
  beltIds: string[];
  inserterIds: string[];
  /** 読み込んだ言語。切り替えるには読み直す */
  lang: Lang;
  /** 表示名（選択中の言語。訳が無ければ data.json の英語名） */
  itemName(id: string): string;
  recipeName(id: string): string;
  machine(id: string): MachineJson | undefined;
  module(id: string): ModuleJson | undefined;
  beacon(id: string): BeaconJson | undefined;
}

/** 既定レシピを手動で固定するもの（Nauvis 標準プレイ想定） */
const RECIPE_PREFERENCE: Record<string, string> = {
  'petroleum-gas': 'advanced-oil-processing',
  'light-oil': 'advanced-oil-processing',
  'heavy-oil': 'advanced-oil-processing',
  'solid-fuel': 'solid-fuel-from-light-oil',
  'uranium-235': 'uranium-processing',
  'uranium-238': 'uranium-processing',
  nutrients: 'nutrients-from-bioflux',
  ice: 'ammoniacal-solution-separation',
  steam: 'heat-exchanger-steam-boil',
  'fluoroketone-hot': 'fluoroketone',
  'fluoroketone-cold': 'fluoroketone-cooling',
  'metallic-asteroid-chunk': 'metallic-asteroid-crushing',
  'carbonic-asteroid-chunk': 'carbonic-asteroid-crushing',
  'oxide-asteroid-chunk': 'oxide-asteroid-crushing',
  'promethium-asteroid-chunk': 'shattered-planet',
  spoilage: 'spoilage',
};

/** 既定では絶対に選ばないレシピ（手動選択は可能） */
function isExcludedByDefault(r: RecipeJson): boolean {
  const flags = new Set(r.flags ?? []);
  if (flags.has('recycling') || flags.has('technology') || flags.has('burn')) return true;
  if (r.category === 'space' && Object.keys(r.in).length === 0) return true; // 小惑星採取
  if (/^empty-.*-barrel$/.test(r.id)) return true; // バレル空け
  if (/-spoil$/.test(r.id)) return true;
  if (/-reprocessing$/.test(r.id)) return true;
  return false;
}

function scoreRecipe(r: RecipeJson, itemId: string): number {
  let s = 0;
  const flags = new Set(r.flags ?? []);
  // 自己消費（培養・コバレックス等）は既定にしない
  if (r.in[itemId] != null) s -= 1000;
  if (flags.has('mining')) s += 100;
  if (r.id === itemId) s += 50;
  if (!flags.has('locked')) s += 5;
  // 惑星限定レシピは既定で優先しない
  const loc = r.locations;
  if (loc && !loc.includes('nauvis')) s -= 20;
  // 副産物が少ないほうを優先
  s -= (Object.keys(r.out).length - 1) * 3;
  s -= Object.keys(r.in).length * 0.1;
  return s;
}

/**
 * 言語ごとに読むアイテム名の辞書。**先頭ほど優先**し、足りない分を後ろで補う。
 * 英語は data.json に名前が入っているので追加の辞書が要らない。
 * `ja-extra.json` は Space Age の未訳分を補う当リポジトリ独自のもので、日本語だけの事情。
 */
const LOCALE_FILES: Record<Lang, string[]> = {
  ja: ['ja.json', 'ja-extra.json'],
  en: [],
  ko: ['ko.json'],
  zh: ['zh.json'],
};

export async function loadDataset(lang: Lang = 'ja', base = './data/spa'): Promise<Dataset> {
  const getJson = async <T>(url: string, fallback: T): Promise<T> => {
    try {
      const r = await fetch(url);
      return r.ok ? ((await r.json()) as T) : fallback;
    } catch {
      return fallback;
    }
  };

  const [data, ...locales] = await Promise.all([
    fetch(`${base}/data.json`).then((r) => r.json() as Promise<DataJson>),
    ...LOCALE_FILES[lang].map((f) => getJson<I18nJson>(`${base}/i18n/${f}`, {})),
  ]);
  // 優先度の低いものから重ねて、先頭のファイルが最後に勝つようにする
  const i18n: I18nJson = { items: {}, recipes: {} };
  for (const l of [...locales].reverse()) {
    Object.assign(i18n.items!, l.items);
    Object.assign(i18n.recipes!, l.recipes);
  }

  const itemRec: Record<string, ItemJson> = {};
  for (const i of data.items) itemRec[i.id] = i;
  const recipeRec: Record<string, RecipeJson> = {};
  for (const r of data.recipes) recipeRec[r.id] = r;
  const iconRec: Record<string, IconJson> = {};
  for (const ic of data.icons) iconRec[ic.id] = ic;

  const producersOf: Record<string, string[]> = {};
  for (const r of data.recipes) {
    for (const out of Object.keys(r.out)) {
      if (!r.out[out]) continue;
      (producersOf[out] ??= []).push(r.id);
    }
  }

  const defaultRecipe: Record<string, string | undefined> = {};
  for (const [itemId, ids] of Object.entries(producersOf)) {
    // スコア降順に並べ替え（UI のレシピ候補順にも使う）
    ids.sort((a, b) => scoreRecipe(recipeRec[b], itemId) - scoreRecipe(recipeRec[a], itemId));
    const forced = RECIPE_PREFERENCE[itemId];
    if (forced && recipeRec[forced]) {
      defaultRecipe[itemId] = forced;
      continue;
    }
    const candidates = ids.filter((id) => !isExcludedByDefault(recipeRec[id]));
    defaultRecipe[itemId] = candidates[0];
  }

  const localeItems = i18n.items ?? {};
  const localeRecipes = i18n.recipes ?? {};

  const pick = (pred: (i: ItemJson) => boolean) => data.items.filter(pred).map((i) => i.id);

  return {
    lang,
    version: data.version,
    items: data.items,
    recipes: data.recipes,
    itemRec,
    recipeRec,
    iconRec,
    categories: data.categories,
    presets: data.defaults.presets,
    producersOf,
    defaultRecipe,
    machineIds: pick((i) => !!i.machine),
    moduleIds: pick((i) => !!i.module),
    beaconIds: pick((i) => !!i.beacon),
    beltIds: pick((i) => !!i.belt),
    inserterIds: pick((i) => !!i.inserter),
    itemName: (id) => localeItems[id] ?? itemRec[id]?.name ?? id,
    recipeName: (id) => {
      if (localeRecipes[id]) return localeRecipes[id];
      if (localeItems[id]) return localeItems[id];
      // 訳が無いレシピは主要産出物の名前で代替する
      const r = recipeRec[id];
      const main = r ? Object.keys(r.out)[0] : undefined;
      if (main && localeItems[main]) return localeItems[main];
      return r?.name ?? id;
    },
    machine: (id) => itemRec[id]?.machine,
    module: (id) => itemRec[id]?.module,
    beacon: (id) => itemRec[id]?.beacon,
  };
}

/** アイコンID（レシピ/アイテムの icon フィールドを優先） */
export function iconIdForItem(d: Dataset, id: string): string {
  return d.itemRec[id]?.icon ?? id;
}
export function iconIdForRecipe(d: Dataset, id: string): string {
  const r = d.recipeRec[id];
  if (!r) return id;
  if (r.icon) return r.icon;
  if (d.iconRec[r.id]) return r.id;
  // アイコン未定義のレシピは主要産出物のアイコンを使う
  const main = Object.keys(r.out)[0];
  return main ? iconIdForItem(d, main) : id;
}
