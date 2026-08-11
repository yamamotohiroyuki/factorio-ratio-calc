import { useEffect, useMemo, useState } from 'react';
import type { Config } from './lib/calc';
import { buildTree, indexTotals, summarize } from './lib/calc';
import type { Dataset } from './lib/dataset';
import { loadDataset } from './lib/dataset';
import type { DisplayRate } from './lib/logistics';
import { useLang, useT } from './i18n';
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

function readPersisted(): Persisted | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as Persisted) : null;
  } catch {
    return null; // 壊れていたら既定値
  }
}

/** 保存済みの設定を既定値に重ねる。新しく増えたフィールドはここで既定値が入る */
function restoreConfig(d: Dataset, p: Persisted | null): Config {
  const base = defaultConfig(d);
  if (!p?.cfg) return base;
  return { ...base, ...p.cfg, raw: new Set(p.cfg.raw ?? []) };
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
  const t = useT();
  const { lang } = useLang();
  const [persisted] = useState(readPersisted);
  const [d, setD] = useState<Dataset | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [target, setTarget] = useState(persisted?.target ?? 'electronic-circuit');
  const [amount, setAmount] = useState(persisted?.amount ?? 60);
  const [rate, setRate] = useState<DisplayRate>(persisted?.rate ?? 60);
  const [cfg, setCfg] = useState<Config | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'ng'>('idle');

  // アイテム名は data.json 側の辞書から来るので、言語を変えたら読み直す。
  // そのとき設定は作り直さない（既に cfg があれば触らない）。
  useEffect(() => {
    let cancelled = false;
    loadDataset(lang)
      .then((ds) => {
        if (cancelled) return;
        setD(ds);
        setCfg((prev) => prev ?? restoreConfig(ds, persisted));
      })
      .catch((e: unknown) => setErr(String(e)));
    return () => {
      cancelled = true;
    };
  }, [lang, persisted]);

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
        {t.app.loadFailed(err)}
        <br />
        <Sub>{t.app.loadFailedHint}</Sub>
      </div>
    );
  if (!d || !cfg || !result)
    return <div className="p-12 text-center text-muted">{t.app.loading}</div>;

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
    idle: t.app.copySettings,
    ok: t.app.copySettingsDone,
    ng: t.app.copySettingsFailed,
  };

  return (
    <div>
      <div className="grid items-start max-[1100px]:grid-cols-1 min-[1101px]:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="border-r border-line bg-panel p-3.5 min-[1101px]:sticky min-[1101px]:top-0 min-[1101px]:h-screen min-[1101px]:overflow-y-auto">
          <div className="mb-4 border-b border-line pb-3">
            <h1 className="m-0 text-[17px] leading-snug">{t.app.title}</h1>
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
              <label className="text-xs text-muted">{t.app.targetLabel}</label>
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
                    {t.common.rateUnit[r]}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Sub>{t.app.quickTargets}</Sub>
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
              {t.app.cycleWarning(result.totals.cycles.map((c) => d.itemName(c)))}
            </div>
          )}

          <section className="mb-6.5">
            <h2 className="mt-0 mb-1 text-sm text-accent">{t.app.treeHeading}</h2>
            <Hint className="mt-0">{t.app.treeHint}</Hint>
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
            <h2 className="mt-0 mb-1 text-sm text-accent">{t.app.summaryHeading}</h2>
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
            title={t.app.copySettingsTitle}
          >
            {COPY_LABEL[copyState]}
          </button>
          <a
            className="underline underline-offset-2 hover:text-accent"
            href="https://github.com/yamamotohiroyuki/factorio-ratio-calc/issues/new/choose"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.app.feedbackLink}
          </a>
        </span>
        <span>{t.app.dataCredit(d.version.base)}</span>
      </footer>
    </div>
  );
}
