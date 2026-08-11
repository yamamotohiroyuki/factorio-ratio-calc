import { useState } from 'react';
import {
  MAX_BLUEPRINT_ENTITIES,
  buildBlueprintJson,
  encodeBlueprintString,
  planBlueprint,
} from '../lib/blueprint';
import type { Totals } from '../lib/calc';
import type { Dataset } from '../lib/dataset';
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
    <Card title="ブループリント">
      <Row>
        <Btn onClick={copy} disabled={empty || tooMany}>
          {copied ? 'コピーしました' : 'ブループリントをコピー'}
        </Btn>
        {!empty && (
          <Sub>
            機械 {plan.entityCount} 台 / レシピ {plan.groups.length} 種
          </Sub>
        )}
      </Row>

      {empty && <Hint>ブループリントにできる機械がありません。</Hint>}
      {tooMany && (
        <Hint>
          機械が {plan.entityCount} 台で上限 {MAX_BLUEPRINT_ENTITIES} 台を超えるため生成しません。
          目標レートを下げるか、量産済みのアイテムを「ここで打ち切る」で原料扱いにしてください。
        </Hint>
      )}

      {!empty && !tooMany && (
        <>
          <Hint>
            必要台数の機械をレシピごとに並べたものです。ベルト・パイプ・インサータ・電柱は含みません。
            台数比は正しいですが、効率を最適化した配置ではありません。
          </Hint>
          {plan.beacons > 0 && (
            <Hint>
              ビーコン {plan.beacons} 台は含まれません。範囲3の隣接が効果を左右するため、
              並べただけのビーコンは一台も効果を持たず、貼った実物は計算した台数比の性能を出しません。
            </Hint>
          )}
          {plan.excludedMachines > 0 && (
            <Hint>
              採掘機・汲み上げ機 {plan.excludedMachines} 台は含まれません。
              資源パッチや水辺の上でしか成立しないためです。
            </Hint>
          )}
          {plan.hasRecipelessMachine && (
            <Hint>
              炉・リサイクラーなど入力からレシピが決まる機械には、レシピを設定していません。
            </Hint>
          )}
        </>
      )}

      {manual && (
        <>
          <Hint>
            クリップボードに書き込めませんでした。下の文字列を選択してコピーしてください。
          </Hint>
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
