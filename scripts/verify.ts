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
const { adjustRecipe, buildTree, summarize } = await import('../src/lib/calc.ts');
type Config = import('../src/lib/calc.ts').Config;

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

console.log(`\n結果: ${pass} 件成功 / ${fail} 件失敗`);
if (fail > 0) process.exit(1);
