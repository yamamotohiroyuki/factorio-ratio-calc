import { useState } from 'react';
import type { Config, GlobalIndex, NodeStatus, TreeNode } from '../lib/calc';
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
import { Icon } from './ItemIcon';
import { Btn, Row, Sub, Unit, cx } from './ui';

interface Props {
  d: Dataset;
  node: TreeNode;
  /** 行の数値はすべてこの索引から引く（ADR-0003） */
  index: GlobalIndex;
  cfg: Config;
  set: (patch: Partial<Config>) => void;
  rate: DisplayRate;
}

const STATUS_LABEL: Partial<Record<NodeStatus, string>> = {
  raw: '原料',
  cycle: '循環のため打ち切り（原料扱い）',
  depth: '深さ上限で打ち切り',
  'no-recipe': 'レシピ不明',
  'no-machine': '生産機械が定義されていません',
};

const CUT_OFF: NodeStatus[] = ['raw', 'cycle', 'depth'];

export function TreeView(props: Props) {
  return (
    <div className="mt-2.5 overflow-hidden rounded-lg border border-line bg-panel">
      <Row_ {...props} />
    </div>
  );
}

function Row_({ d, node, index, cfg, set, rate }: Props) {
  // 既出の行は同じ数字が並ぶだけなので初期状態では畳む（手動では開ける）
  const [open, setOpen] = useState(!node.duplicate && node.depth < 3);
  const [editing, setEditing] = useState(false);
  const machines = index.machinesOf(node);
  const byproducts = index.byproductsOf(node);
  const displayRate = index.rateOf(node) * rate;
  const fluid = isFluid(d, node.itemId);

  const belts = fluid ? null : displayRate / (beltThroughput(d, cfg.beltId) * rate);
  const inserters = fluid
    ? null
    : displayRate / (inserterThroughput(d, cfg.inserterId, cfg.handSize) * rate);

  const adj = node.adjusted;
  const recipeCandidates = d.producersOf[node.itemId] ?? [];
  const indent = node.depth * 20;

  const patchRecipe = (patch: Record<string, unknown>) =>
    set({
      perRecipe: {
        ...cfg.perRecipe,
        [node.recipeId!]: { ...cfg.perRecipe[node.recipeId!], ...patch },
      },
    });

  return (
    <div>
      <div
        className="flex min-h-[34px] items-center gap-2 border-b border-hair px-2.5 py-1 hover:bg-[#202832]"
        style={{ paddingLeft: indent + 10 }}
      >
        <button
          type="button"
          className="w-5 flex-none border-0 bg-transparent p-0 text-muted"
          onClick={() => setOpen((v) => !v)}
          disabled={node.children.length === 0}
        >
          {node.children.length === 0 ? '·' : open ? '▾' : '▸'}
        </button>

        <Icon d={d} item={node.itemId} size={28} />
        <span
          className={cx(
            'min-w-[170px] flex-[0_1_auto]',
            CUT_OFF.includes(node.status) && 'text-warn',
          )}
        >
          {d.itemName(node.itemId)}
        </span>

        {/* 打ち切りの行は既に打ち切り理由を出しているので、そこへは重ねない */}
        {node.duplicate && node.status === 'ok' && (
          <span
            className="flex-none rounded-[10px] border border-line px-1.5 py-px text-[10px] text-muted"
            title="このアイテムはツリー内で既に出ています。数字は系全体の総量なので初回の行と同じです。"
          >
            既出
          </span>
        )}

        <span className="min-w-[92px] text-right font-bold text-info tabular-nums">
          {fmt(displayRate)}
          <Unit>{RATE_LABEL[rate]}</Unit>
        </span>

        {adj?.machineId && machines != null ? (
          <span
            className="inline-flex min-w-[110px] items-center gap-1 tabular-nums"
            title={d.recipeName(node.recipeId!)}
          >
            <Icon d={d} item={adj.machineId} size={22} />
            <b className="text-ok">{fmt(machines)}</b>
            <Sub>台</Sub>
          </span>
        ) : (
          <span className="min-w-[110px] text-xs text-warn">
            {STATUS_LABEL[node.status] ?? ''}
          </span>
        )}

        {belts != null && (
          <span
            className="inline-flex min-w-[74px] items-center gap-[3px] text-xs text-muted tabular-nums"
            title={`${d.itemName(cfg.beltId)} 換算`}
          >
            <Icon d={d} item={cfg.beltId} size={18} />
            {fmt(belts)}
            <Sub>本</Sub>
          </span>
        )}
        {inserters != null && (
          <span
            className="inline-flex min-w-[74px] items-center gap-[3px] text-xs text-muted tabular-nums"
            title={`${d.itemName(cfg.inserterId)} 換算`}
          >
            <Icon d={d} item={cfg.inserterId} size={18} />
            {fmt(inserters)}
            <Sub>台</Sub>
          </span>
        )}
        {fluid && <span className="min-w-[74px] text-xs text-info">流体</span>}

        <button
          type="button"
          className="ml-auto border-0 bg-transparent px-1.5 py-0.5 text-muted"
          onClick={() => setEditing((v) => !v)}
        >
          ⚙
        </button>
      </div>

      {adj && byproducts.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2 pb-1 text-[11px] text-muted"
          style={{ paddingLeft: indent + 48 }}
        >
          副産物:
          {byproducts.map((b) => (
            <span key={b.itemId} className="inline-flex items-center gap-[3px]">
              <Icon d={d} item={b.itemId} size={16} />
              {d.itemName(b.itemId)} {fmt(b.rate * rate)}
              {RATE_LABEL[rate]}
            </span>
          ))}
        </div>
      )}

      {adj?.notes.map((n) => (
        <div
          key={n}
          className="pb-1 text-[11px] text-warn"
          style={{ paddingLeft: indent + 48 }}
        >
          ⚠ {n}
        </div>
      ))}

      {editing && (
        <div
          className="mb-1 flex flex-col gap-1.5 rounded-r-md border-l-[3px] border-accent bg-surface px-2.5 py-2"
          style={{ marginLeft: indent + 48 }}
        >
          <Row>
            <Sub>レシピ</Sub>
            <select
              value={node.recipeId ?? ''}
              onChange={(e) =>
                set({ itemRecipe: { ...cfg.itemRecipe, [node.itemId]: e.target.value } })
              }
            >
              {recipeCandidates.map((r) => (
                <option key={r} value={r}>
                  {d.recipeName(r)}（{r}）
                </option>
              ))}
            </select>
          </Row>

          {adj && (
            <>
              <Row>
                <Sub>機械</Sub>
                <select
                  value={adj.machineId ?? ''}
                  onChange={(e) => patchRecipe({ machineId: e.target.value })}
                >
                  {(adj.recipe.producers ?? []).map((m) => (
                    <option key={m} value={m}>
                      {d.itemName(m)}
                    </option>
                  ))}
                </select>
              </Row>

              <Row>
                <Sub>モジュール</Sub>
                <select
                  value={cfg.perRecipe[node.recipeId!]?.moduleId ?? '__global'}
                  onChange={(e) => {
                    const v = e.target.value;
                    patchRecipe({ moduleId: v === '__global' ? undefined : v === '' ? null : v });
                  }}
                >
                  <option value="__global">共通設定に従う</option>
                  <option value="">なし</option>
                  {d.moduleIds.map((m) => (
                    <option key={m} value={m}>
                      {d.itemName(m)}
                    </option>
                  ))}
                </select>
                <Sub>ビーコン</Sub>
                <input
                  type="number"
                  min={0}
                  value={cfg.perRecipe[node.recipeId!]?.beaconCount ?? cfg.beaconCount}
                  onChange={(e) =>
                    patchRecipe({ beaconCount: Math.max(0, Number(e.target.value)) })
                  }
                />
              </Row>

              <Row className="gap-4 text-[11px] text-muted">
                <span>
                  速度 ×{fmt(adj.effects.speed)} / 生産性 ×{fmt(adj.effects.productivity)} / 電力 ×
                  {fmt(adj.effects.consumption)}
                </span>
                <span>
                  1台 = {fmt((adj.out[node.itemId] / adj.time) * rate)}
                  {RATE_LABEL[rate]}
                </span>
                <span>
                  電力 {fmtPower((machines ?? 0) * adj.usageKW)}
                  {adj.beaconKW > 0 &&
                    ` + ビーコン ${fmtPower(Math.ceil(machines ?? 0) * adj.beaconKW)}`}
                </span>
              </Row>
            </>
          )}

          <Row>
            <Btn
              small
              type="button"
              onClick={() => {
                const s = new Set(cfg.raw);
                if (s.has(node.itemId)) s.delete(node.itemId);
                else s.add(node.itemId);
                set({ raw: s });
              }}
            >
              {cfg.raw.has(node.itemId) ? 'これ以降も展開する' : 'ここで打ち切る（原料扱い）'}
            </Btn>
            {cfg.itemRecipe[node.itemId] && (
              <Btn
                small
                type="button"
                onClick={() => {
                  const m = { ...cfg.itemRecipe };
                  delete m[node.itemId];
                  set({ itemRecipe: m });
                }}
              >
                レシピを既定に戻す
              </Btn>
            )}
          </Row>
        </div>
      )}

      {open &&
        node.children.map((c) => <Row_ key={c.key} {...{ d, index, cfg, set, rate }} node={c} />)}
    </div>
  );
}
