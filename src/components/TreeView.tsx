import { useState } from 'react';
import type { Config, GlobalIndex, Note, NodeStatus, TreeNode } from '../lib/calc';
import { recipeProductivityApplies } from '../lib/calc';
import type { Dataset } from '../lib/dataset';
import type { DisplayRate } from '../lib/logistics';
import { beltThroughput, fmt, fmtPower, inserterThroughput, isFluid } from '../lib/logistics';
import type { Dict } from '../i18n';
import { useT } from '../i18n';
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

const CUT_OFF: NodeStatus[] = ['raw', 'cycle', 'depth'];

/** 計算層の警告コードを表示文字列にする。code を増やすとここが網羅漏れで落ちる */
function noteText(t: Dict, d: Dataset, note: Note): string {
  switch (note.code) {
    case 'moduleIneffective':
      return t.note.moduleIneffective(d.itemName(note.moduleId));
    case 'burnerMachine':
      return t.note.burnerMachine;
  }
}

export function TreeView(props: Props) {
  return (
    <div className="mt-2.5 overflow-hidden rounded-lg border border-line bg-panel">
      <Row_ {...props} />
    </div>
  );
}

function Row_({ d, node, index, cfg, set, rate }: Props) {
  const t = useT();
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
            title={t.tree.duplicateTitle}
          >
            {t.tree.duplicate}
          </span>
        )}

        <span className="min-w-[92px] text-right font-bold text-info tabular-nums">
          {fmt(displayRate)}
          <Unit>{t.common.rateUnit[rate]}</Unit>
        </span>

        {adj?.machineId && machines != null ? (
          <span
            className="inline-flex min-w-[110px] items-center gap-1 tabular-nums"
            title={d.recipeName(node.recipeId!)}
          >
            <Icon d={d} item={adj.machineId} size={22} />
            <b className="text-ok">{fmt(machines)}</b>
            <Sub>{t.common.unitMachines(machines)}</Sub>
          </span>
        ) : (
          <span className="min-w-[110px] text-xs text-warn">{t.tree.statusLabel(node.status)}</span>
        )}

        {belts != null && (
          <span
            className="inline-flex min-w-[74px] items-center gap-[3px] text-xs text-muted tabular-nums"
            title={t.tree.conversionTitle(d.itemName(cfg.beltId))}
          >
            <Icon d={d} item={cfg.beltId} size={18} />
            {fmt(belts)}
            <Sub>{t.common.unitBelts(belts)}</Sub>
          </span>
        )}
        {inserters != null && (
          <span
            className="inline-flex min-w-[74px] items-center gap-[3px] text-xs text-muted tabular-nums"
            title={t.tree.conversionTitle(d.itemName(cfg.inserterId))}
          >
            <Icon d={d} item={cfg.inserterId} size={18} />
            {fmt(inserters)}
            <Sub>{t.common.unitInserters(inserters)}</Sub>
          </span>
        )}
        {fluid && <span className="min-w-[74px] text-xs text-info">{t.common.fluid}</span>}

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
          {t.tree.byproducts}
          {byproducts.map((b) => (
            <span key={b.itemId} className="inline-flex items-center gap-[3px]">
              <Icon d={d} item={b.itemId} size={16} />
              {d.itemName(b.itemId)} {fmt(b.rate * rate)}
              {t.common.rateUnit[rate]}
            </span>
          ))}
        </div>
      )}

      {adj?.notes.map((n) => (
        <div
          key={n.code}
          className="pb-1 text-[11px] text-warn"
          style={{ paddingLeft: indent + 48 }}
        >
          ⚠ {noteText(t, d, n)}
        </div>
      ))}

      {editing && (
        <div
          className="mb-1 flex flex-col gap-1.5 rounded-r-md border-l-[3px] border-accent bg-surface px-2.5 py-2"
          style={{ marginLeft: indent + 48 }}
        >
          <Row>
            <Sub>{t.tree.recipe}</Sub>
            <select
              value={node.recipeId ?? ''}
              onChange={(e) =>
                set({ itemRecipe: { ...cfg.itemRecipe, [node.itemId]: e.target.value } })
              }
            >
              {recipeCandidates.map((r) => (
                <option key={r} value={r}>
                  {t.tree.recipeOption(d.recipeName(r), r)}
                </option>
              ))}
            </select>
          </Row>

          {adj && (
            <>
              <Row>
                <Sub>{t.tree.machine}</Sub>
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
                <Sub>{t.tree.module}</Sub>
                <select
                  value={cfg.perRecipe[node.recipeId!]?.moduleId ?? '__global'}
                  onChange={(e) => {
                    const v = e.target.value;
                    patchRecipe({ moduleId: v === '__global' ? undefined : v === '' ? null : v });
                  }}
                >
                  <option value="__global">{t.tree.useGlobal}</option>
                  <option value="">{t.common.none}</option>
                  {d.moduleIds.map((m) => (
                    <option key={m} value={m}>
                      {d.itemName(m)}
                    </option>
                  ))}
                </select>
                <Sub>{t.tree.beacon}</Sub>
                <input
                  type="number"
                  min={0}
                  value={cfg.perRecipe[node.recipeId!]?.beaconCount ?? cfg.beaconCount}
                  onChange={(e) =>
                    patchRecipe({ beaconCount: Math.max(0, Number(e.target.value)) })
                  }
                />
              </Row>

              {/* 生産性研究はレシピ固有なので、空欄でグローバル値へ戻せるようにする */}
              {recipeProductivityApplies(adj.recipe, adj.machine) && (
                <Row>
                  <Sub>{t.tree.recipeProductivity}</Sub>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    placeholder={String(cfg.recipeProductivity)}
                    value={cfg.perRecipe[node.recipeId!]?.recipeProductivity ?? ''}
                    onChange={(e) =>
                      patchRecipe({
                        recipeProductivity:
                          e.target.value === ''
                            ? undefined
                            : Math.max(0, Number(e.target.value)),
                      })
                    }
                  />
                  <Unit>%</Unit>
                  <Sub>{t.tree.recipeProductivityHint}</Sub>
                </Row>
              )}

              <Row className="gap-4 text-[11px] text-muted">
                <span>
                  {t.tree.effects(
                    fmt(adj.effects.speed),
                    fmt(adj.effects.productivity),
                    fmt(adj.effects.consumption),
                  )}
                </span>
                <span>
                  {t.tree.perMachine(
                    `${fmt((adj.out[node.itemId] / adj.time) * rate)}${t.common.rateUnit[rate]}`,
                  )}
                </span>
                <span>
                  {t.tree.power(fmtPower((machines ?? 0) * adj.usageKW))}
                  {adj.beaconKW > 0 &&
                    t.tree.plusBeacon(fmtPower(Math.ceil(machines ?? 0) * adj.beaconKW))}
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
              {cfg.raw.has(node.itemId) ? t.tree.expandAgain : t.tree.cutHere}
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
                {t.tree.resetRecipe}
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
