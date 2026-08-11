import { useEffect, useMemo, useState } from 'react';
import type { Config } from './lib/calc';
import { buildTree, indexTotals, summarize } from './lib/calc';
import type { Dataset } from './lib/dataset';
import { loadDataset } from './lib/dataset';
import type { DisplayRate } from './lib/logistics';
import { RATE_LABEL } from './lib/logistics';
import { ItemPicker } from './components/ItemPicker';
import { ReleaseNotes } from './components/ReleaseNotes';
import { SettingsPanel } from './components/SettingsPanel';
import { SummaryPanel } from './components/SummaryPanel';
import { TreeView } from './components/TreeView';
import { Icon } from './components/ItemIcon';
import { Hint, Sub, cx } from './components/ui';

const STORAGE_KEY = 'factorio-ratio-calc/v1';

function defaultConfig(d: Dataset): Config {
  const preset = d.presets.find((p) => p.id === 1) ?? d.presets[0];
  return {
    machineRank: (preset.machineRank ?? []).filter((m) => !m.includes('(')),
    itemRecipe: {},
    perRecipe: {},
    moduleId: null,
    moduleCount: -1,
    beaconId: 'beacon',
    beaconModuleId: 'speed-module-3',
    beaconCount: 0,
    miningBonus: 0,
    recipeProductivity: 0,
    raw: new Set<string>(),
    beltId: preset.belt ?? 'transport-belt',
    inserterId: 'fast-inserter',
    handSize: 1,
    maxDepth: 12,
  };
}

interface Persisted {
  target: string;
  amount: number;
  rate: DisplayRate;
  cfg: Omit<Config, 'raw'> & { raw: string[] };
}

const QUICK_TARGETS = [
  'electronic-circuit',
  'advanced-circuit',
  'processing-unit',
  'automation-science-pack',
  'logistic-science-pack',
  'chemical-science-pack',
  'utility-science-pack',
  'production-science-pack',
  'rocket-part',
];

export default function App() {
  const [d, setD] = useState<Dataset | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [target, setTarget] = useState('electronic-circuit');
  const [amount, setAmount] = useState(60);
  const [rate, setRate] = useState<DisplayRate>(60);
  const [cfg, setCfg] = useState<Config | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'ng'>('idle');

  useEffect(() => {
    loadDataset()
      .then((ds) => {
        setD(ds);
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          try {
            const p = JSON.parse(saved) as Persisted;
            setTarget(p.target);
            setAmount(p.amount);
            setRate(p.rate);
            setCfg({ ...defaultConfig(ds), ...p.cfg, raw: new Set(p.cfg.raw ?? []) });
            return;
          } catch {
            /* 壊れていたら既定値 */
          }
        }
        setCfg(defaultConfig(ds));
      })
      .catch((e: unknown) => setErr(String(e)));
  }, []);

  useEffect(() => {
    if (!cfg) return;
    const p: Persisted = { target, amount, rate, cfg: { ...cfg, raw: [...cfg.raw] } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  }, [cfg, target, amount, rate]);

  const result = useMemo(() => {
    if (!d || !cfg) return null;
    const perSec = amount / rate;
    const tree = buildTree(d, target, perSec, cfg);
    const totals = summarize(tree);
    return { tree, totals, index: indexTotals(totals) };
  }, [d, cfg, target, amount, rate]);

  if (err)
    return (
      <div className="p-12 text-center text-[#e88]">
        データの読み込みに失敗しました: {err}
        <br />
        <Sub>public/data/spa/data.json があるか確認してください。</Sub>
      </div>
    );
  if (!d || !cfg || !result)
    return <div className="p-12 text-center text-muted">データを読み込み中…</div>;

  const set = (patch: Partial<Config>) => setCfg({ ...cfg, ...patch });

  // 不具合報告用。issue テンプレートの Settings JSON 欄にそのまま貼れる形で出す。
  const copySettings = async () => {
    const state: Persisted = { target, amount, rate, cfg: { ...cfg, raw: [...cfg.raw] } };
    try {
      await navigator.clipboard.writeText(
        JSON.stringify({ app: __APP_VERSION__, data: d.version, state }, null, 2),
      );
      setCopyState('ok');
    } catch {
      // http 経由や権限拒否ではクリップボードが使えない
      setCopyState('ng');
    }
    setTimeout(() => setCopyState('idle'), 2500);
  };

  const COPY_LABEL: Record<typeof copyState, string> = {
    idle: '設定をコピー',
    ok: 'コピーしました',
    ng: 'コピーできませんでした',
  };

  return (
    <div>
      <div className="grid items-start max-[1100px]:grid-cols-1 min-[1101px]:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="border-r border-line bg-panel p-3.5 min-[1101px]:sticky min-[1101px]:top-0 min-[1101px]:h-screen min-[1101px]:overflow-y-auto">
          <div className="mb-4 border-b border-line pb-3">
            <h1 className="m-0 text-[17px] leading-snug">Factorio 素材比率計算機</h1>
            <span className="mt-1.5 inline-block rounded-[10px] border border-accent px-2 py-px text-[11px] font-normal text-accent">
              2.0 + Space Age
            </span>
          </div>

          <SettingsPanel
            d={d}
            cfg={cfg}
            set={set}
            rate={rate}
            setRate={setRate}
            onPreset={(id) => {
              const p = d.presets.find((x) => x.id === id);
              if (!p) return;
              set({
                machineRank: (p.machineRank ?? []).filter((m) => !m.includes('(')),
                beltId: p.belt ?? cfg.beltId,
                moduleId: p.moduleRank?.[0] ?? null,
                beaconCount: p.beaconCount ?? 0,
                beaconModuleId: p.beaconModule ?? cfg.beaconModuleId,
                beaconId: p.beacon ?? cfg.beaconId,
                perRecipe: {},
              });
            }}
            onReset={() => setCfg(defaultConfig(d))}
          />
        </aside>

        <main className="min-w-0 px-5 pt-4 pb-15">
          <section className="mb-4.5 rounded-lg border border-line bg-panel px-3.5 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="text-xs text-muted">作りたいもの</label>
              <ItemPicker d={d} value={target} onChange={setTarget} />
              <input
                className="w-24 text-base font-bold"
                type="number"
                min={0}
                step={1}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
              />
              <select value={rate} onChange={(e) => setRate(Number(e.target.value) as DisplayRate)}>
                {([1, 60, 3600] as DisplayRate[]).map((r) => (
                  <option key={r} value={r}>
                    {RATE_LABEL[r]}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Sub>よく使う目標:</Sub>
              {QUICK_TARGETS.filter((q) => d.itemRec[q]).map((q) => (
                <button
                  key={q}
                  type="button"
                  className={cx(
                    'inline-flex items-center gap-1 rounded-xl px-[7px] py-0.5 text-[11px]',
                    q === target && 'border-accent text-accent',
                  )}
                  onClick={() => setTarget(q)}
                >
                  <Icon d={d} item={q} size={20} />
                  {d.itemName(q)}
                </button>
              ))}
            </div>
          </section>

          {result.totals.cycles.length > 0 && (
            <div className="mb-3.5 rounded-md border border-warn bg-[#3a3222] px-3 py-2 text-xs text-warn">
              循環または未定義のため打ち切ったアイテム:{' '}
              {result.totals.cycles.map((c) => d.itemName(c)).join('、')}
            </div>
          )}

          <section className="mb-6.5">
            <h2 className="mt-0 mb-1 text-sm text-accent">生産ツリー</h2>
            <Hint className="mt-0">
              各行は、そのレシピが系全体で必要とする総量です。同じアイテムが複数の枝で使われる場合は
              どの行にも同じ数字が出るため、子の合計は親と一致しません。2 回目以降の行は「既出」として
              初期状態では畳んであります。
            </Hint>
            <TreeView
              d={d}
              node={result.tree}
              index={result.index}
              cfg={cfg}
              set={set}
              rate={rate}
            />
          </section>

          <section className="mb-6.5">
            <h2 className="mt-0 mb-1 text-sm text-accent">合計</h2>
            <SummaryPanel
              d={d}
              totals={result.totals}
              cfg={cfg}
              rate={rate}
              target={target}
              amount={amount}
            />
          </section>
        </main>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line bg-panel px-5 py-3 text-xs text-muted">
        <ReleaseNotes />
        <span className="flex items-center gap-2">
          <button
            type="button"
            className={cx('text-[11px]', copyState === 'ng' && 'border-warn text-warn')}
            onClick={copySettings}
            title="不具合報告の Settings JSON 欄に貼ってください"
          >
            {COPY_LABEL[copyState]}
          </button>
          <a
            className="underline underline-offset-2 hover:text-accent"
            href="https://github.com/yamamotohiroyuki/factorio-ratio-calc/issues/new/choose"
            target="_blank"
            rel="noopener noreferrer"
          >
            不具合・要望
          </a>
        </span>
        <span>
          データ: FactorioLab (MIT) / Factorio {d.version.base} + Space Age
        </span>
      </footer>
    </div>
  );
}
