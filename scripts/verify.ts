/**
 * 既知の比率で計算結果を検算するスクリプト
 *   npm run verify
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
// ブラウザ用の fetch をファイル読み込みに差し替え
(globalThis as unknown as { fetch: unknown }).fetch = async (url: string) => {
  const p = path.join(root, 'public', url.replace(/^\.\//, ''));
  const exists = fs.existsSync(p);
  return {
    ok: exists,
    json: async () => JSON.parse(fs.readFileSync(p, 'utf8')),
  };
};

const { loadDataset } = await import('../src/lib/dataset.ts');
const { adjustRecipe, buildTree, indexTotals, summarize } = await import('../src/lib/calc.ts');
type Config = import('../src/lib/calc.ts').Config;
type TreeNode = import('../src/lib/calc.ts').TreeNode;

const d = await loadDataset();

const baseCfg: Config = {
  machineRank: [
    'electric-mining-drill',
    'electric-furnace',
    'assembling-machine-3',
    'chemical-plant',
    'oil-refinery',
    'centrifuge',
  ],
  itemRecipe: {},
  perRecipe: {},
  moduleId: null,
  moduleCount: -1,
  beaconId: 'beacon',
  beaconModuleId: 'speed-module-3',
  beaconCount: 0,
  miningBonus: 0,
  recipeProductivity: 0,
  raw: new Set(),
  beltId: 'transport-belt',
  inserterId: 'fast-inserter',
  handSize: 1,
  maxDepth: 12,
};

let pass = 0;
let fail = 0;
function eq(label: string, actual: number, expected: number, tol = 1e-6) {
  const ok = Math.abs(actual - expected) <= tol * Math.max(1, Math.abs(expected));
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? '✓' : '✗'} ${label}: ${actual} ${ok ? '' : `(期待 ${expected})`}`);
}
function is(label: string, actual: unknown, expected: unknown) {
  const ok = actual === expected;
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? '✓' : '✗'} ${label}: ${String(actual)} ${ok ? '' : `(期待 ${String(expected)})`}`);
}

/** 1台あたりの生産レート (items/s) */
function perMachine(recipeId: string, itemId: string, cfg: Config = baseCfg) {
  const a = adjustRecipe(d, recipeId, cfg);
  return a.out[itemId] / a.time;
}

console.log('--- 機械単体のレート ---');
eq('電気炉 鉄板 /s', perMachine('iron-plate', 'iron-plate'), 0.625);
eq('石炉 鉄板 /s', perMachine('iron-plate', 'iron-plate', {
  ...baseCfg,
  machineRank: ['stone-furnace'],
}), 1 / 3.2 / 1); // 石炉 speed 1
eq('組立機3 電子回路 /s', perMachine('electronic-circuit', 'electronic-circuit'), 2.5);
eq('組立機3 銅線 /s', perMachine('copper-cable', 'copper-cable'), 5);
eq('電気採掘機 鉄鉱石 /s', perMachine('iron-ore-mining', 'iron-ore'), 0.5);
eq(
  '大型採掘機 鉄鉱石 /s',
  perMachine('iron-ore-mining', 'iron-ore', { ...baseCfg, machineRank: ['big-mining-drill'] }),
  2.5,
);
eq('石油精製所 石油ガス /s（高度)', perMachine('advanced-oil-processing', 'petroleum-gas'), 11);
eq('鋳造所 鋳造:鉄板 /s（基礎生産性+50%)', perMachine('casting-iron', 'iron-plate'), 3.75);

console.log('\n--- 採掘生産性ボーナス ---');
eq(
  '採掘生産性+100% の電気採掘機 /s',
  perMachine('iron-ore-mining', 'iron-ore', { ...baseCfg, miningBonus: 100 }),
  1.0,
);

console.log('\n--- レシピ生産性（グローバルと個別）---');
{
  const cfg: Config = {
    ...baseCfg,
    recipeProductivity: 10,
    perRecipe: { 'iron-plate': { recipeProductivity: 50 } },
  };
  // 個別値はグローバルへの加算ではなく置換
  eq('個別指定のレシピ', adjustRecipe(d, 'iron-plate', cfg).effects.productivity, 1.5);
  eq('未指定のレシピはグローバル', adjustRecipe(d, 'electronic-circuit', cfg).effects.productivity, 1.1);
  const banned: Config = {
    ...baseCfg,
    perRecipe: { 'steam-condensation': { recipeProductivity: 50 } },
  };
  eq(
    '生産性禁止レシピでは個別値も効かない',
    adjustRecipe(d, 'steam-condensation', banned).effects.productivity,
    1,
  );
}

console.log('\n--- モジュール / ビーコン ---');
{
  const cfg: Config = { ...baseCfg, moduleId: 'speed-module-3', moduleCount: -1 };
  const a = adjustRecipe(d, 'electronic-circuit', cfg);
  eq('組立機3 + 速度3×4 の速度倍率', a.effects.speed, 3.0);
  eq('組立機3 + 速度3×4 の電力倍率', a.effects.consumption, 1 + 0.7 * 4);
  eq('組立機3 + 速度3×4 の電子回路 /s', a.out['electronic-circuit'] / a.time, 7.5);
}
{
  const cfg: Config = {
    ...baseCfg,
    moduleId: 'productivity-module-3',
    moduleCount: -1,
    beaconCount: 8,
    beaconModuleId: 'speed-module-3',
  };
  const a = adjustRecipe(d, 'electronic-circuit', cfg);
  // 生産性3×4 = 速度 -0.6 / 生産性 +0.4
  // ビーコン8台: 1台あたり 0.5×2×1.5 = 1.5、減衰 0.3535 → 8×0.3535=2.828 → +4.242
  eq('生産性3×4 + ビーコン8 の速度倍率', a.effects.speed, 1 - 0.6 + 4.242, 1e-3);
  eq('生産性3×4 の生産性倍率', a.effects.productivity, 1.4, 1e-9);
}
{
  // 生産性モジュールが禁止されたレシピには装着されない
  const cfg: Config = { ...baseCfg, moduleId: 'productivity-module-3', moduleCount: -1 };
  const a = adjustRecipe(d, 'steam-condensation', cfg);
  is('生産性禁止レシピではモジュール未装着', a.moduleId, null);
  const b = adjustRecipe(d, 'basic-oil-processing', cfg);
  is('生産性が許可されたレシピには装着', b.moduleId, 'productivity-module-3');
}

console.log('\n--- 既定レシピの選択 ---');
is('鉄鉱石の既定レシピ', d.defaultRecipe['iron-ore'], 'iron-ore-mining');
is('鉄板の既定レシピ', d.defaultRecipe['iron-plate'], 'iron-plate');
is('水の既定レシピ', d.defaultRecipe['water'], 'water');
is('石油ガスの既定レシピ', d.defaultRecipe['petroleum-gas'], 'advanced-oil-processing');
is('銅線の既定レシピ', d.defaultRecipe['copper-cable'], 'copper-cable');
is('鉄の歯車の既定レシピ', d.defaultRecipe['iron-gear-wheel'], 'iron-gear-wheel');

console.log('\n--- ツリー・集計 ---');
{
  // 電子回路 1/s
  const tree = buildTree(d, 'electronic-circuit', 1, baseCfg);
  const t = summarize(tree);
  const byRecipe = new Map(t.perRecipe.map((x) => [x.recipeId, x]));
  eq('電子回路 1/s → 組立機3 台数', byRecipe.get('electronic-circuit')!.machines, 0.4);
  eq('  銅線レシピ 台数', byRecipe.get('copper-cable')!.machines, 0.6);
  eq('  鉄板 台数', byRecipe.get('iron-plate')!.machines, 1.6);
  eq('  銅板 台数', byRecipe.get('copper-plate')!.machines, 1.5 * 1.6);
  const res = new Map(t.resources.map((r) => [r.itemId, r.rate]));
  eq('  鉄鉱石 /s', res.get('iron-ore')!, 1);
  eq('  銅鉱石 /s', res.get('copper-ore')!, 1.5);
  is('  打ち切りアイテムは無し', t.raw.length, 0);
  eq('  電力(稼働) kW', t.totalUsageKW, 0.4 * 375 + 0.6 * 375 + 1.6 * 180 + 2.4 * 180 + 2 * 90 + 3 * 90, 1e-6);
}
{
  // 共有中間素材が合算されること: 高度回路は電子回路と銅線の両方を使う
  const tree = buildTree(d, 'advanced-circuit', 1, baseCfg);
  const t = summarize(tree);
  const byRecipe = new Map(t.perRecipe.map((x) => [x.recipeId, x]));
  // 高度回路 1/s = 電子回路 2/s + プラスチック 2/s + 銅線 4/s
  // 銅線は 直接4/s + 電子回路用 6/s = 10/s → 10/5 = 2台
  eq('高度回路 1/s の銅線レシピ台数（合算）', byRecipe.get('copper-cable')!.machines, 2);
  eq('高度回路 1/s の電子回路レシピ台数', byRecipe.get('electronic-circuit')!.machines, 0.8);
  is('銅線レシピが1エントリに集約', t.perRecipe.filter((x) => x.recipeId === 'copper-cable').length, 1);
}
{
  // 原料固定
  const cfg: Config = { ...baseCfg, raw: new Set(['iron-plate', 'copper-cable']) };
  const t = summarize(buildTree(d, 'electronic-circuit', 1, cfg));
  const raw = new Map(t.raw.map((r) => [r.itemId, r.rate]));
  eq('原料固定: 鉄板 /s', raw.get('iron-plate')!, 1);
  eq('原料固定: 銅線 /s', raw.get('copper-cable')!, 3);
  is('原料固定: レシピは1件のみ', t.perRecipe.length, 1);
}
{
  // 循環レシピで無限ループしない
  const cfg: Config = { ...baseCfg, itemRecipe: { 'uranium-235': 'kovarex-enrichment-process' } };
  const t = summarize(buildTree(d, 'uranium-235', 0.1, cfg));
  is('コバレックスでも打ち切られる', t.cycles.includes('uranium-235'), true);
}

console.log('\n--- 全体解の索引（ADR-0003）---');
{
  const flatten = (n: TreeNode): TreeNode[] => [n, ...n.children.flatMap(flatten)];

  // 既出フラグは同じアイテムの初回出現だけ false
  const nodes = flatten(buildTree(d, 'utility-science-pack', 1, baseCfg)).filter(
    (n) => n.itemId === 'iron-plate',
  );
  is('鉄板は 10 箇所に出る', nodes.length, 10);
  is('  既出でないのは初回だけ', nodes.filter((n) => !n.duplicate).length, 1);
  is('  初回は先頭の出現', nodes[0].duplicate, false);

  // 枝ごとに違う台数を持つ行でも、索引は系全体の総台数を返す
  const tree = buildTree(d, 'processing-unit', 1, baseCfg);
  const t = summarize(tree);
  const ix = indexTotals(t);
  const cables = flatten(tree).filter((n) => n.itemId === 'copper-cable');
  const cableTotal = t.perRecipe.find((x) => x.recipeId === 'copper-cable')!.machines;
  is('銅線は 3 箇所に出る', cables.length, 3);
  is('  枝ごとの台数は異なる', new Set(cables.map((n) => n.machines)).size, 3);
  is('  索引はどの行でも同じ台数', new Set(cables.map((n) => ix.machinesOf(n))).size, 1);
  eq('  その値はレシピ別内訳と一致', ix.machinesOf(cables[0])!, cableTotal);

  // ルートは目標レートのまま（下流で再登場しても循環として打ち切られる）
  const root = buildTree(d, 'electronic-circuit', 1, baseCfg);
  eq('ルートの全体レートは目標レート', indexTotals(summarize(root)).rateOf(root), 1);

  // 打ち切った行は生産側ではなく原料側の総量を引く
  const cutCfg: Config = { ...baseCfg, raw: new Set(['iron-plate']) };
  const cutTree = buildTree(d, 'utility-science-pack', 1, cutCfg);
  const cutTotals = summarize(cutTree);
  const cutIx = indexTotals(cutTotals);
  const cuts = flatten(cutTree).filter((n) => n.itemId === 'iron-plate');
  is('原料固定した鉄板はすべて打ち切り', new Set(cuts.map((n) => n.status)).size === 1 && cuts[0].status, 'raw');
  is('  索引はどの行でも同じレート', new Set(cuts.map((n) => cutIx.rateOf(n))).size, 1);
  eq(
    '  その値は原料の総量と一致',
    cutIx.rateOf(cuts[0]),
    cutTotals.raw.find((r) => r.itemId === 'iron-plate')!.rate,
  );
}

console.log('\n--- ブループリント ---');
{
  const { buildBlueprintJson, encodeBlueprintString, encodeVersion, planBlueprint } = await import(
    '../src/lib/blueprint.ts'
  );
  type BlueprintJson = import('../src/lib/blueprint.ts').BlueprintJson;

  /** 生成した文字列をゲームと同じ手順で読み戻す */
  async function decode(s: string): Promise<BlueprintJson> {
    is('  先頭は形式バージョン 0', s[0], '0');
    const bytes = Uint8Array.from(Buffer.from(s.slice(1), 'base64'));
    const inflated = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    return JSON.parse(await new Response(inflated).text()) as BlueprintJson;
  }

  is('バージョン整数 (2.0.77)', encodeVersion('2.0.77'), 2 * 2 ** 48 + 77 * 2 ** 16);

  {
    // 電子回路 10/s。モジュール4個 + ビーコン8台つき
    const cfg: Config = {
      ...baseCfg,
      moduleId: 'productivity-module-3',
      moduleCount: -1,
      beaconCount: 8,
    };
    const totals = summarize(buildTree(d, 'electronic-circuit', 10, cfg));
    const plan = planBlueprint(d, totals);
    const byRecipe = new Map(totals.perRecipe.map((x) => [x.recipeId, x]));
    const expected = new Map(
      [...byRecipe.values()]
        .filter((t) => !['iron-ore-mining', 'copper-ore-mining'].includes(t.recipeId))
        .map((t) => [t.recipeId, Math.ceil(t.machines - 1e-9)]),
    );
    const expectedCount = [...expected.values()].reduce((a, b) => a + b, 0);

    is('採掘レシピは BP から除外', plan.groups.some((g) => g.recipeId.endsWith('-mining')), false);
    eq(
      '除外した採掘機の台数',
      plan.excludedMachines,
      Math.ceil(byRecipe.get('iron-ore-mining')!.machines - 1e-9) +
        Math.ceil(byRecipe.get('copper-ore-mining')!.machines - 1e-9),
    );
    eq('BP のエンティティ数 = 建設台数の合計', plan.entityCount, expectedCount);
    eq('含めないビーコン台数', plan.beacons, totals.beacons);

    const bp = await decode(
      await encodeBlueprintString(buildBlueprintJson(d, plan, '電子回路 10/秒', 'electronic-circuit')),
    );
    const ents = bp.blueprint.entities;
    is('  デコードしたエンティティ数', ents.length, expectedCount);
    is('  ラベル', bp.blueprint.label, '電子回路 10/秒');
    is('  アイコン', bp.blueprint.icons[0].signal.name, 'electronic-circuit');
    is('  entity_number は 1 始まりの連番', ents.every((e, i) => e.entity_number === i + 1), true);

    // レシピを持てない機械（炉など）は同じ機械が複数レシピに現れるので機械ごとの合計で数える
    const recipeless = new Map<string, number>();
    for (const [recipeId, count] of expected) {
      const machineId = byRecipe.get(recipeId)!.machineId!;
      const withRecipe = ents.filter((e) => e.recipe === recipeId);
      if (withRecipe.length > 0) {
        is(`  ${recipeId}: ${machineId} の台数`, withRecipe.length, count);
        continue;
      }
      recipeless.set(machineId, (recipeless.get(machineId) ?? 0) + count);
    }
    for (const [machineId, count] of recipeless)
      is(
        `  ${machineId}（レシピ設定なし）の台数`,
        ents.filter((e) => e.name === machineId).length,
        count,
      );

    // 電気炉はレシピを設定しない / 組立機は必ず設定する
    is(
      '  電気炉に recipe を付けない',
      ents.filter((e) => e.name === 'electric-furnace').every((e) => e.recipe === undefined),
      true,
    );
    is(
      '  組立機3 に recipe を付ける',
      ents.filter((e) => e.name === 'assembling-machine-3').every((e) => e.recipe !== undefined),
      true,
    );

    // モジュール要求はスロット数ぶんの stack を 0 始まりで並べる
    const withModule = ents.find((e) => e.name === 'assembling-machine-3')!;
    is('  モジュールID', withModule.items?.[0].id.name, 'productivity-module-3');
    is('  モジュール個数 = 組立機3 のスロット数', withModule.items?.[0].items.in_inventory.length, 4);
    is(
      '  stack は 0 始まりの連番',
      withModule.items![0].items.in_inventory.every((p, i) => p.stack === i && p.count === 1),
      true,
    );

    // 3×3 の機械は中心が .5、横は密着なので 3 タイル刻み
    const furnaces = ents.filter((e) => e.name === 'electric-furnace');
    eq('  1台目の中心 x (3×3)', furnaces[0].position.x, 1.5);
    eq('  2台目の中心 x (3×3)', furnaces[1].position.x, 4.5);
    is(
      '  同じ位置の機械が無い',
      new Set(ents.map((e) => `${e.position.x},${e.position.y}`)).size,
      ents.length,
    );
  }

  {
    // 11台以上は 10台で折り返す。3×3 なので 1行の高さは 3
    const cfg: Config = { ...baseCfg, raw: new Set(['iron-plate', 'copper-cable']) };
    const plan = planBlueprint(d, summarize(buildTree(d, 'electronic-circuit', 30, cfg)));
    const bp = buildBlueprintJson(d, plan, '電子回路 30/秒', 'electronic-circuit');
    const ents = bp.blueprint.entities;
    is('12台は 1行10台 + 1行2台', ents.length, 12);
    is('  1行目の台数', ents.filter((e) => e.position.y === 1.5).length, 10);
    is('  2行目の台数', ents.filter((e) => e.position.y === 4.5).length, 2);
    eq('  1行目の右端 x', Math.max(...ents.map((e) => e.position.x)), 9 * 3 + 1.5);
    is('  折り返し後は左端に戻る', ents[10].position.x, 1.5);
  }

  {
    // レシピの区切りに 1 タイル空ける（3×3 が1台ずつなら y は 1.5 と 5.5）
    const cfg: Config = { ...baseCfg, raw: new Set(['iron-plate', 'copper-plate']) };
    const plan = planBlueprint(d, summarize(buildTree(d, 'electronic-circuit', 1, cfg)));
    const ents = buildBlueprintJson(d, plan, '電子回路 1/秒', 'electronic-circuit').blueprint
      .entities;
    is('レシピ2種で2台', ents.length, 2);
    is('  レシピ行間に1タイル空く', ents[1].position.y - ents[0].position.y, 4);
  }

  {
    // 目標が流体のときはアイコンに type: fluid が付く
    const totals = summarize(buildTree(d, 'petroleum-gas', 10, baseCfg));
    const plan = planBlueprint(d, totals);
    const bp = await decode(
      await encodeBlueprintString(buildBlueprintJson(d, plan, '石油ガス', 'petroleum-gas')),
    );
    is('流体アイコンの type', bp.blueprint.icons[0].signal.type, 'fluid');
    is(
      '石油精製所に recipe を付ける',
      bp.blueprint.entities.find((e) => e.name === 'oil-refinery')?.recipe,
      'advanced-oil-processing',
    );
    is('原油の汲み上げは除外', plan.groups.some((g) => g.recipeId === 'crude-oil'), false);
  }
}

console.log('\n--- 物流 ---');
{
  const { beltThroughput, inserterThroughput } = await import('../src/lib/logistics.ts');
  eq('黄ベルト /s', beltThroughput(d, 'transport-belt'), 15);
  eq('青ベルト /s', beltThroughput(d, 'express-transport-belt'), 45);
  eq('高速インサーター（手1）/s', inserterThroughput(d, 'fast-inserter', 1), 2.5);
  eq('インサーター（手1）/s', inserterThroughput(d, 'inserter', 1), 2160 / 7 / 360, 1e-9);
}

console.log('\n--- リリースの採番 ---');
{
  const { classify, nextVersion, notesMarkdown, parseVersion } = await import('./release.ts');
  const c = (subject: string, body = '') => ({ subject, body });

  is('feat は minor', nextVersion('0.1.0', [c('feat: BP 出力を追加')]), '0.2.0');
  is('fix は patch', nextVersion('0.2.0', [c('fix: 404 を解消')]), '0.2.1');
  is('perf は patch', nextVersion('0.2.0', [c('perf: 再計算を高速化')]), '0.2.1');
  is('feat と fix が混ざれば minor', nextVersion('0.2.1', [c('fix: a'), c('feat: b')]), '0.3.0');
  is('! は major', nextVersion('0.3.0', [c('feat!: 計算方式を変更')]), '1.0.0');
  is(
    'BREAKING CHANGE 本文も major',
    nextVersion('0.3.0', [c('feat: 計算方式を変更', 'BREAKING CHANGE: 台数が変わる')]),
    '1.0.0',
  );
  is('docs / chore だけならリリースしない', nextVersion('0.2.0', [c('docs: README'), c('chore: 整理')]), null);
  is('conventional でない件名は無視', nextVersion('0.2.0', [c('WIP そのうち直す')]), null);
  is('コミットが無ければ null', nextVersion('0.2.0', []), null);

  is('scope 付きも解釈する', classify(c('feat(bp): 出力を追加'))?.text, '出力を追加');
  is('squash の PR 番号は落とす', classify(c('feat: 出力を追加 (#12)'))?.text, '出力を追加');
  is('バージョンの分解', parseVersion('v1.2.3').join(','), '1,2,3');

  is(
    'ノートは種別ごとに見出しを付ける',
    notesMarkdown({
      version: '0.2.0',
      date: '2026-08-11',
      changes: [
        { kind: 'feat', text: 'BP 出力を追加' },
        { kind: 'fix', text: '404 を解消' },
      ],
    }),
    '## 新機能\n- BP 出力を追加\n\n## 修正\n- 404 を解消',
  );
}

console.log('\n--- UI 文言の直書き ---');
{
  /** ひらがな・カタカナ・漢字・全角記号 */
  const JAPANESE = /[぀-ヿ㐀-鿿＀-￯]/;
  const I18N_DIR = path.join(root, 'src', 'i18n');

  /**
   * コメントだけを落とす。文字列・テンプレート・JSX のテキストはそのまま残すので、
   * 「日本語のコメントは可、表示される文言は不可」を1つの正規表現で判定できる。
   */
  function stripComments(src: string): string {
    let out = '';
    let quote: string | null = null;
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      const next = src[i + 1];
      if (quote) {
        if (c === '\\') {
          out += c + (next ?? '');
          i += 2;
          continue;
        }
        if (c === quote) quote = null;
        out += c;
        i++;
        continue;
      }
      if (c === '/' && next === '/') {
        while (i < src.length && src[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && next === '*') {
        i += 2;
        while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i += 2;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') quote = c;
      out += c;
      i++;
    }
    return out;
  }

  function sourceFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) return p === I18N_DIR ? [] : sourceFiles(p);
      return /\.tsx?$/.test(e.name) ? [p] : [];
    });
  }

  const offenders = sourceFiles(path.join(root, 'src'))
    .filter((f) => JAPANESE.test(stripComments(fs.readFileSync(f, 'utf8'))))
    .map((f) => path.relative(root, f));
  is('src に日本語の直書きが残っていない（コメントと src/i18n を除く）', offenders.join(', '), '');

  /*
   * 辞書のキーの網羅は型が見るが、「キーはあるが訳が日本語のまま」は型では捕まらない。
   * 禁止する字種は言語ごとに違う。中国語は漢字を日本語と共有するので、かな（とハングル）
   * だけを見る＝漢字だけで書かれた日本語の残りは捕まえられない。
   */
  const FORBIDDEN: Record<string, RegExp> = {
    'en.ts': /[぀-ヿ㐀-鿿가-힣]/, // かな・漢字・ハングル
    'ko.ts': /[぀-ヿ]/, // かな
    'zh.ts': /[぀-ヿ가-힣]/, // かな・ハングル
  };
  const untranslated = Object.entries(FORBIDDEN)
    .filter(([f, re]) => re.test(stripComments(fs.readFileSync(path.join(I18N_DIR, f), 'utf8'))))
    .map(([f]) => f);
  is('日本語以外の辞書に未翻訳が残っていない', untranslated.join(', '), '');
}

console.log('\n--- 言語ごとのアイテム名 ---');
{
  // loadDataset(lang) の配線（LOCALE_FILES・ファイルの実在・重ね順）をまとめて見る
  const expected: [string, string, string][] = [
    ['ja', '鉄板', ' 発展的な石油加工'],
    ['en', 'Iron plate', 'Advanced oil processing'],
    ['ko', '철 판', '고급 원유 처리'],
    ['zh', '铁板', '高等原油处理'],
  ];
  for (const [lang, item, recipe] of expected) {
    const ds = await loadDataset(lang as Parameters<typeof loadDataset>[0]);
    is(`${lang}: iron-plate`, ds.itemName('iron-plate'), item);
    is(`${lang}: advanced-oil-processing`, ds.recipeName('advanced-oil-processing'), recipe);
  }
}

console.log(`\n結果: ${pass} 件成功 / ${fail} 件失敗`);
if (fail > 0) process.exit(1);
