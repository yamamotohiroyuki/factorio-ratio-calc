import type { Config, Totals } from '../lib/calc';
import { builtMachines } from '../lib/calc';
import type { Dataset } from '../lib/dataset';
import type { DisplayRate } from '../lib/logistics';
import {
  RATE_LABEL,
  beltThroughput,
  fmt,
  fmtPower,
  inserterThroughput,
  isFluid,
} from '../lib/logistics';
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
  const beltSpeed = beltThroughput(d, cfg.beltId);
  const insSpeed = inserterThroughput(d, cfg.inserterId, cfg.handSize);
  const totalKW = totals.totalUsageKW + totals.totalDrainKW + totals.totalBeaconKW;

  const rawRows = [
    ...totals.resources.map((r) => ({ ...r, kind: '採掘/汲み上げ' })),
    ...totals.raw.map((r) => ({ ...r, kind: '打ち切り' })),
  ];

  return (
    <div className="mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-3.5">
      <Card title="電力・公害">
        <table className="w-full text-xs">
          <tbody>
            <tr>
              <td className={td}>機械（稼働時）</td>
              <td className={tdNum}>{fmtPower(totals.totalUsageKW)}</td>
            </tr>
            <tr>
              <td className={td}>待機電力（ドレイン）</td>
              <td className={tdNum}>{fmtPower(totals.totalDrainKW)}</td>
            </tr>
            <tr>
              <td className={td}>ビーコン（共有なしの上限）</td>
              <td className={tdNum}>{fmtPower(totals.totalBeaconKW)}</td>
            </tr>
            <tr className="font-bold text-accent">
              <td className={td}>合計</td>
              <td className={tdNum}>{fmtPower(totalKW)}</td>
            </tr>
            <tr>
              <td className={td}>公害</td>
              <td className={tdNum}>{fmt(totals.totalPollution * 60)} /分</td>
            </tr>
          </tbody>
        </table>
      </Card>

      <Card title="必要な原料・資源">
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
                  <Unit>{RATE_LABEL[rate]}</Unit>
                </td>
                <td className={`${tdNum} text-muted`}>
                  {isFluid(d, r.itemId) ? '流体' : `ベルト ${fmt(r.rate / beltSpeed)}本`}
                </td>
                <td className={`${td} text-muted`}>{r.kind}</td>
              </tr>
            ))}
            {rawRows.length === 0 && (
              <tr>
                <td className={`${td} text-muted`} colSpan={5}>
                  なし
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <Card title="必要な機械（合計）">
        <table className="w-full text-xs">
          <tbody>
            {totals.machines.map((m) => (
              <tr key={m.machineId}>
                <td className={`${td} w-[26px]`}>
                  <Icon d={d} item={m.machineId} size={22} />
                </td>
                <td className={td}>{d.itemName(m.machineId)}</td>
                <td className={tdNum}>
                  {fmt(m.count)} <Unit>台</Unit>
                </td>
                <td className={`${tdNum} text-muted`}>建設 {builtMachines(m.count)}台</td>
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
                    {m.count} <Unit>個</Unit>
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
                    {totals.beacons} <Unit>台</Unit>
                  </td>
                  <td className={`${tdNum} text-muted`}>共有なし換算</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </Card>

      <BlueprintCard
        d={d}
        totals={totals}
        label={`${d.itemName(target)} ${fmt(amount)}${RATE_LABEL[rate]}`}
        iconItemId={target}
      />

      <Card title="レシピ別内訳" wide>
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className={th} />
              <th className={th}>レシピ</th>
              <th className={th}>機械</th>
              <th className={thNum}>台数</th>
              <th className={thNum}>クラフト{RATE_LABEL[rate]}</th>
              <th className={thNum}>電力</th>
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
        <Card title="副産物">
          <Hint className="mt-0 mb-2">
            自動では消費先に回しません。余る場合はクラッキング等の処理が必要です。
          </Hint>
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
                    <Unit>{RATE_LABEL[rate]}</Unit>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card title="物流（アイテム別）">
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className={th} />
              <th className={th}>アイテム</th>
              <th className={thNum}>生産{RATE_LABEL[rate]}</th>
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
                  {isFluid(d, p.itemId) ? '—' : `${fmt(p.rate / beltSpeed)}本`}
                </td>
                <td className={tdNum}>
                  {isFluid(d, p.itemId) ? '—' : `${fmt(p.rate / insSpeed)}台`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
