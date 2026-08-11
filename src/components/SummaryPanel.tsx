import type { Config, Totals } from '../lib/calc';
import { builtMachines } from '../lib/calc';
import type { Dataset } from '../lib/dataset';
import type { DisplayRate } from '../lib/logistics';
import { beltThroughput, fmt, fmtPower, inserterThroughput, isFluid } from '../lib/logistics';
import { useT } from '../i18n';
import { BlueprintCard } from './BlueprintCard';
import { Icon } from './ItemIcon';
import { Card, Hint, Unit, td, tdNum, th, thNum } from './ui';

interface Props {
  d: Dataset;
  totals: Totals;
  cfg: Config;
  rate: DisplayRate;
  /** ブループリントのラベルに使う目標アイテムと目標レート */
  target: string;
  amount: number;
}

export function SummaryPanel({ d, totals, cfg, rate, target, amount }: Props) {
  const t = useT();
  const beltSpeed = beltThroughput(d, cfg.beltId);
  const insSpeed = inserterThroughput(d, cfg.inserterId, cfg.handSize);
  const totalKW = totals.totalUsageKW + totals.totalDrainKW + totals.totalBeaconKW;

  const rawRows = [
    ...totals.resources.map((r) => ({ ...r, kind: t.summary.kindResource })),
    ...totals.raw.map((r) => ({ ...r, kind: t.summary.kindRaw })),
  ];

  return (
    <div className="mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-3.5">
      <Card title={t.summary.powerCard}>
        <table className="w-full text-xs">
          <tbody>
            <tr>
              <td className={td}>{t.summary.machineUsage}</td>
              <td className={tdNum}>{fmtPower(totals.totalUsageKW)}</td>
            </tr>
            <tr>
              <td className={td}>{t.summary.drain}</td>
              <td className={tdNum}>{fmtPower(totals.totalDrainKW)}</td>
            </tr>
            <tr>
              <td className={td}>{t.summary.beacon}</td>
              <td className={tdNum}>{fmtPower(totals.totalBeaconKW)}</td>
            </tr>
            <tr className="font-bold text-accent">
              <td className={td}>{t.common.total}</td>
              <td className={tdNum}>{fmtPower(totalKW)}</td>
            </tr>
            <tr>
              <td className={td}>{t.summary.pollution}</td>
              <td className={tdNum}>
                {fmt(totals.totalPollution * 60)} {t.common.rateUnit[60]}
              </td>
            </tr>
          </tbody>
        </table>
      </Card>

      <Card title={t.summary.rawCard}>
        <table className="w-full text-xs">
          <tbody>
            {rawRows.map((r) => (
              <tr key={`${r.kind}-${r.itemId}`}>
                <td className={`${td} w-[26px]`}>
                  <Icon d={d} item={r.itemId} size={22} />
                </td>
                <td className={td}>{d.itemName(r.itemId)}</td>
                <td className={tdNum}>
                  {fmt(r.rate * rate)}
                  <Unit>{t.common.rateUnit[rate]}</Unit>
                </td>
                <td className={`${tdNum} text-muted`}>
                  {isFluid(d, r.itemId)
                    ? t.common.fluid
                    : t.summary.beltEquivalent(fmt(r.rate / beltSpeed), r.rate / beltSpeed)}
                </td>
                <td className={`${td} text-muted`}>{r.kind}</td>
              </tr>
            ))}
            {rawRows.length === 0 && (
              <tr>
                <td className={`${td} text-muted`} colSpan={5}>
                  {t.common.none}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <Card title={t.summary.machinesCard}>
        <table className="w-full text-xs">
          <tbody>
            {totals.machines.map((m) => (
              <tr key={m.machineId}>
                <td className={`${td} w-[26px]`}>
                  <Icon d={d} item={m.machineId} size={22} />
                </td>
                <td className={td}>{d.itemName(m.machineId)}</td>
                <td className={tdNum}>
                  {fmt(m.count)} <Unit>{t.common.unitMachines(m.count)}</Unit>
                </td>
                <td className={`${tdNum} text-muted`}>
                  {t.summary.builtCount(builtMachines(m.count))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(totals.modules.length > 0 || totals.beacons > 0) && (
          <table className="mt-1 w-full text-xs">
            <tbody>
              {totals.modules.map((m) => (
                <tr key={m.moduleId}>
                  <td className={`${td} w-[26px]`}>
                    <Icon d={d} item={m.moduleId} size={22} />
                  </td>
                  <td className={td}>{d.itemName(m.moduleId)}</td>
                  <td className={tdNum}>
                    {m.count} <Unit>{t.common.unitModules(m.count)}</Unit>
                  </td>
                  <td className={td} />
                </tr>
              ))}
              {totals.beacons > 0 && (
                <tr>
                  <td className={`${td} w-[26px]`}>
                    <Icon d={d} item={cfg.beaconId} size={22} />
                  </td>
                  <td className={td}>{d.itemName(cfg.beaconId)}</td>
                  <td className={tdNum}>
                    {totals.beacons} <Unit>{t.common.unitBeacons(totals.beacons)}</Unit>
                  </td>
                  <td className={`${tdNum} text-muted`}>{t.summary.noSharing}</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </Card>

      <BlueprintCard
        d={d}
        totals={totals}
        label={`${d.itemName(target)} ${fmt(amount)}${t.common.rateUnit[rate]}`}
        iconItemId={target}
      />

      <Card title={t.summary.perRecipeCard} wide>
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className={th} />
              <th className={th}>{t.summary.thRecipe}</th>
              <th className={th}>{t.summary.thMachine}</th>
              <th className={thNum}>{t.summary.thMachineCount}</th>
              <th className={thNum}>
                {t.summary.thCrafts}
                {t.common.rateUnit[rate]}
              </th>
              <th className={thNum}>{t.summary.thPower}</th>
            </tr>
          </thead>
          <tbody>
            {totals.perRecipe.map((t) => (
              <tr key={t.recipeId}>
                <td className={`${td} w-[26px]`}>
                  <Icon d={d} recipe={t.recipeId} size={22} />
                </td>
                <td className={td}>{d.recipeName(t.recipeId)}</td>
                <td className={`${td} text-muted`}>
                  {t.machineId ? d.itemName(t.machineId) : '-'}
                  {t.moduleId ? ` + ${d.itemName(t.moduleId)}×${t.moduleCount}` : ''}
                </td>
                <td className={tdNum}>
                  <b>{fmt(t.machines)}</b>
                </td>
                <td className={tdNum}>{fmt(t.crafts * rate)}</td>
                <td className={tdNum}>{fmtPower(t.usageKW + t.drainKW + t.beaconKW)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {totals.byproducts.length > 0 && (
        <Card title={t.summary.byproductsCard}>
          <Hint className="mt-0 mb-2">{t.summary.byproductsHint}</Hint>
          <table className="w-full text-xs">
            <tbody>
              {totals.byproducts.map((b) => (
                <tr key={b.itemId}>
                  <td className={`${td} w-[26px]`}>
                    <Icon d={d} item={b.itemId} size={22} />
                  </td>
                  <td className={td}>{d.itemName(b.itemId)}</td>
                  <td className={tdNum}>
                    {fmt(b.rate * rate)}
                    <Unit>{t.common.rateUnit[rate]}</Unit>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card title={t.summary.logisticsCard}>
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className={th} />
              <th className={th}>{t.summary.thItem}</th>
              <th className={thNum}>
                {t.summary.thProduced}
                {t.common.rateUnit[rate]}
              </th>
              <th className={thNum}>{d.itemName(cfg.beltId)}</th>
              <th className={thNum}>{d.itemName(cfg.inserterId)}</th>
            </tr>
          </thead>
          <tbody>
            {totals.produced.map((p) => (
              <tr key={p.itemId}>
                <td className={`${td} w-[26px]`}>
                  <Icon d={d} item={p.itemId} size={22} />
                </td>
                <td className={td}>{d.itemName(p.itemId)}</td>
                <td className={tdNum}>{fmt(p.rate * rate)}</td>
                <td className={tdNum}>
                  {isFluid(d, p.itemId) ? '—' : t.summary.beltCount(fmt(p.rate / beltSpeed), p.rate / beltSpeed)}
                </td>
                <td className={tdNum}>
                  {isFluid(d, p.itemId) ? '—' : t.summary.inserterCount(fmt(p.rate / insSpeed), p.rate / insSpeed)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
