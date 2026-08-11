/**
 * 必要台数の機械を並べたブループリント文字列を作る。
 * ベルト・パイプ・インサータ・電柱・ビーコンは含めない（docs/adr/0004 参照）。
 */
import type { Totals } from './calc';
// verify.ts が node で直接ロードするため、実行時 import は拡張子付きで書く
import { builtMachines } from './calc.ts';
import type { Dataset } from './dataset';
import { isFluid } from './logistics.ts';

/** 1行に並べる最大台数。これを超えたぶんは次の行へ折り返す */
const MAX_PER_ROW = 10;
/** レシピの区切りに空けるタイル数（境目を見分けて選択できるようにするためだけのもの） */
const ROW_GAP = 1;
/** 機械の寸法が data.json に無かった場合の既定 */
const DEFAULT_SIZE: [number, number] = [3, 3];
/** これを超える台数は生成しない（レートの桁を間違えたときにブラウザが固まるのを防ぐ） */
export const MAX_BLUEPRINT_ENTITIES = 3000;

/**
 * モジュールスロットの defines.inventory 番号。
 * 公式ドキュメントは列挙メンバー名だけを公開していて数値を載せていないため、
 * 1.1 時代の値を 2.0 でもそのままと仮定している。
 * 2026-08-11 に実機で取り込めることを確認済み。ただし全機械種別を網羅した確認ではない。
 * 貼り付けた機械にモジュールだけ入らない場合はここを疑う。
 */
const MODULE_INVENTORY_DEFAULT = 4; // 組立機・炉・鋳造所・リサイクラー等
const MODULE_INVENTORY: Record<string, number> = {
  lab: 3,
  biolab: 3,
  'burner-mining-drill': 2,
  'electric-mining-drill': 2,
  'big-mining-drill': 2,
  pumpjack: 2,
};

/**
 * レシピを設定できる機械。
 * 炉・リサイクラー・採掘機・ボイラー等は入力からレシピが決まるので `recipe` を持てない。
 * 未知の機械は「設定しない」側に倒す（余計なフィールドで取り込みに失敗させないため）。
 */
const RECIPE_SETTABLE = new Set([
  'assembling-machine-1',
  'assembling-machine-2',
  'assembling-machine-3',
  'oil-refinery',
  'chemical-plant',
  'centrifuge',
  'electromagnetic-plant',
  'cryogenic-plant',
  'foundry',
  'biochamber',
  'crusher',
  'rocket-silo',
]);

export interface BlueprintGroup {
  recipeId: string;
  machineId: string;
  /** 実際に建てる台数 */
  count: number;
  moduleId: string | null;
  moduleCount: number;
}

export interface BlueprintPlan {
  /** BP に入れる機械。レシピ単位・台数降順 */
  groups: BlueprintGroup[];
  /** 採掘・汲み上げのため BP から外した台数 */
  excludedMachines: number;
  /** BP に含めないビーコン台数 */
  beacons: number;
  /** BP に入るエンティティ総数 */
  entityCount: number;
  /** レシピを設定できない機械（炉・リサイクラー等）を含むか */
  hasRecipelessMachine: boolean;
}

interface InventoryPosition {
  inventory: number;
  /** 0 始まり */
  stack: number;
  count: number;
}

interface InsertPlan {
  id: { name: string };
  items: { in_inventory: InventoryPosition[] };
}

interface BlueprintEntity {
  entity_number: number;
  name: string;
  position: { x: number; y: number };
  recipe?: string;
  items?: InsertPlan[];
}

export interface BlueprintJson {
  blueprint: {
    item: 'blueprint';
    label: string;
    icons: { index: number; signal: { type?: 'fluid'; name: string } }[];
    entities: BlueprintEntity[];
    version: number;
  };
}

/** 採掘・汲み上げ（資源パッチや水辺の上でしか成立しないもの） */
function isGathering(d: Dataset, recipeId: string): boolean {
  const r = d.recipeRec[recipeId];
  if (!r) return false;
  return Object.keys(r.in).length === 0 || (r.flags ?? []).includes('mining');
}

export function planBlueprint(d: Dataset, totals: Totals): BlueprintPlan {
  const groups: BlueprintGroup[] = [];
  let excludedMachines = 0;
  let hasRecipelessMachine = false;

  for (const t of totals.perRecipe) {
    const count = builtMachines(t.machines);
    if (!t.machineId || count <= 0) continue;
    if (isGathering(d, t.recipeId)) {
      excludedMachines += count;
      continue;
    }
    if (!RECIPE_SETTABLE.has(t.machineId)) hasRecipelessMachine = true;
    groups.push({
      recipeId: t.recipeId,
      machineId: t.machineId,
      count,
      moduleId: t.moduleId,
      moduleCount: t.moduleCount,
    });
  }

  return {
    groups,
    excludedMachines,
    beacons: totals.beacons,
    entityCount: groups.reduce((sum, g) => sum + g.count, 0),
    hasRecipelessMachine,
  };
}

function moduleRequest(g: BlueprintGroup): InsertPlan[] | undefined {
  if (!g.moduleId || g.moduleCount <= 0) return undefined;
  const inventory = MODULE_INVENTORY[g.machineId] ?? MODULE_INVENTORY_DEFAULT;
  return [
    {
      id: { name: g.moduleId },
      items: {
        in_inventory: Array.from({ length: g.moduleCount }, (_, stack) => ({
          inventory,
          stack,
          count: 1,
        })),
      },
    },
  ];
}

/** "2.0.77" → major<<48 | minor<<32 | patch<<16（32bit を超えるのでシフト演算は使えない） */
export function encodeVersion(version: string | undefined): number {
  const [major = 0, minor = 0, patch = 0] = (version ?? '').split('.').map(Number);
  return major * 2 ** 48 + minor * 2 ** 32 + patch * 2 ** 16;
}

/**
 * 機械をグリッドに並べる。
 * 横は密着、レシピの区切りだけ 1 タイル空ける。位置は中心座標なので寸法の半分をずらす
 * （3×3 なら .5、2×2 なら整数になる）。
 */
export function buildBlueprintJson(
  d: Dataset,
  plan: BlueprintPlan,
  label: string,
  iconItemId: string,
): BlueprintJson {
  const entities: BlueprintEntity[] = [];
  let top = 0;

  for (const g of plan.groups) {
    const [w, h] = d.machine(g.machineId)?.size ?? DEFAULT_SIZE;
    const recipe = RECIPE_SETTABLE.has(g.machineId) ? g.recipeId : undefined;
    const items = moduleRequest(g);

    for (let placed = 0; placed < g.count; placed += MAX_PER_ROW) {
      const inRow = Math.min(MAX_PER_ROW, g.count - placed);
      for (let i = 0; i < inRow; i++) {
        entities.push({
          entity_number: entities.length + 1,
          name: g.machineId,
          position: { x: i * w + w / 2, y: top + h / 2 },
          ...(recipe ? { recipe } : {}),
          ...(items ? { items } : {}),
        });
      }
      top += h;
    }
    top += ROW_GAP;
  }

  return {
    blueprint: {
      item: 'blueprint',
      label,
      icons: [
        {
          index: 1,
          signal: isFluid(d, iconItemId) ? { type: 'fluid', name: iconItemId } : { name: iconItemId },
        },
      ],
      entities,
      version: encodeVersion(d.version.base),
    },
  };
}

function toBase64(bytes: Uint8Array): string {
  // 一度に渡すと引数が多すぎて落ちるので分割する
  const CHUNK = 0x8000;
  let s = '';
  for (let i = 0; i < bytes.length; i += CHUNK)
    s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

/** ゲームに貼れる形の文字列。先頭の "0" は形式バージョン、以降は zlib deflate の base64 */
export async function encodeBlueprintString(bp: BlueprintJson): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(bp));
  const deflated = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(deflated).arrayBuffer());
  return `0${toBase64(bytes)}`;
}
