import { useState } from 'react';
import {
  MAX_BLUEPRINT_ENTITIES,
  buildBlueprintJson,
  encodeBlueprintString,
  planBlueprint,
} from '../lib/blueprint';
import type { Totals } from '../lib/calc';
import type { Dataset } from '../lib/dataset';
import { useT } from '../i18n';
import { Btn, Card, Hint, Row, Sub } from './ui';

interface Props {
  d: Dataset;
  totals: Totals;
  /** BP のラベル。目標アイテム名とレート */
  label: string;
  /** BP のアイコンにする目標アイテム */
  iconItemId: string;
}

export function BlueprintCard({ d, totals, label, iconItemId }: Props) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  /** クリップボードが使えなかったときの手動コピー用 */
  const [manual, setManual] = useState('');

  const plan = planBlueprint(d, totals);
  const empty = plan.entityCount === 0;
  const tooMany = plan.entityCount > MAX_BLUEPRINT_ENTITIES;

  const copy = async () => {
    const text = await encodeBlueprintString(buildBlueprintJson(d, plan, label, iconItemId));
    try {
      await navigator.clipboard.writeText(text);
      setManual('');
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // http 経由やブラウザの制限でクリップボードが使えないときは手で取り出せるようにする
      setManual(text);
    }
  };

  return (
    <Card title={t.blueprint.card}>
      <Row>
        <Btn onClick={copy} disabled={empty || tooMany}>
          {copied ? t.blueprint.copied : t.blueprint.copy}
        </Btn>
        {!empty && <Sub>{t.blueprint.counts(plan.entityCount, plan.groups.length)}</Sub>}
      </Row>

      {empty && <Hint>{t.blueprint.empty}</Hint>}
      {tooMany && <Hint>{t.blueprint.tooMany(plan.entityCount, MAX_BLUEPRINT_ENTITIES)}</Hint>}

      {!empty && !tooMany && (
        <>
          <Hint>{t.blueprint.layoutHint}</Hint>
          {plan.beacons > 0 && <Hint>{t.blueprint.beaconHint(plan.beacons)}</Hint>}
          {plan.excludedMachines > 0 && (
            <Hint>{t.blueprint.excludedHint(plan.excludedMachines)}</Hint>
          )}
          {plan.hasRecipelessMachine && <Hint>{t.blueprint.recipelessHint}</Hint>}
        </>
      )}

      {manual && (
        <>
          <Hint>{t.blueprint.manualCopy}</Hint>
          <textarea
            readOnly
            value={manual}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1.5 h-20 w-full rounded border border-line bg-surface p-1.5 font-mono text-[10px] break-all"
          />
        </>
      )}
    </Card>
  );
}
