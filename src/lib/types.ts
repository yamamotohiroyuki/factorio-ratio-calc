/** FactorioLab の data.json スキーマ（必要な部分のみ） */

/**
 * 表示言語。UI 辞書（`src/i18n`）とアイテム名の辞書（`public/data/spa/i18n`）の両方を切り替える。
 * 追加する時は `LOCALE_FILES`（dataset.ts）と `src/i18n` の辞書を揃える。
 */
export type Lang = 'ja' | 'en' | 'ko' | 'zh';

export type EffectKey = 'speed' | 'productivity' | 'consumption' | 'pollution' | 'quality';

export interface MachineJson {
  speed?: number;
  modules?: number;
  type?: 'electric' | 'burner';
  usage?: number;
  drain?: number;
  pollution?: number;
  size?: [number, number];
  baseEffect?: Partial<Record<EffectKey, number>>;
  fuelCategories?: string[];
  ingredientUsage?: number;
  disallowedEffects?: EffectKey[];
  entityType?: string;
}

export interface BeaconJson {
  effectivity: number;
  modules: number;
  range?: number;
  type?: string;
  usage?: number;
  disallowedEffects?: EffectKey[];
  size?: [number, number];
  /** ビーコン合計数 n におけるスケール係数（index = n-1）*/
  profile?: number[];
}

export interface ModuleJson {
  speed?: number;
  productivity?: number;
  consumption?: number;
  pollution?: number;
  quality?: number;
}

export interface ItemJson {
  id: string;
  name: string;
  category?: string;
  stack?: number;
  row: number;
  icon?: string;
  iconText?: string;
  machine?: MachineJson;
  beacon?: BeaconJson;
  module?: ModuleJson;
  belt?: { speed: number };
  inserter?: { speed: number | string };
  fuel?: { category: string; value: number };
  technology?: unknown;
}

export interface RecipeJson {
  id: string;
  name: string;
  category?: string;
  row: number;
  /** 1 クラフトの基準秒数 */
  time: number;
  producers?: string[];
  in: Record<string, number>;
  out: Record<string, number>;
  catalyst?: Record<string, number>;
  cost?: number;
  flags?: string[];
  locations?: string[];
  disallowedEffects?: EffectKey[];
  icon?: string;
  iconText?: string;
  isTechnology?: boolean;
}

export interface IconJson {
  id: string;
  x: number;
  y: number;
  color?: string;
}

export interface DataJson {
  version: Record<string, string>;
  categories: { id: string; name: string; icon?: string }[];
  icons: IconJson[];
  items: ItemJson[];
  recipes: RecipeJson[];
  flags: string[];
  locations: { id: string; name: string; icon?: string }[];
  defaults: {
    belt: string;
    beacon: string;
    presets: PresetJson[];
  };
}

export interface PresetJson {
  id: number;
  label: string;
  belt?: string;
  beltStack?: number;
  machineRank?: string[];
  moduleRank?: string[];
  beacon?: string;
  beaconCount?: number;
  beaconModule?: string;
}

export interface I18nJson {
  categories?: Record<string, string>;
  items?: Record<string, string>;
  recipes?: Record<string, string>;
}
