import type { Dataset } from '../lib/dataset';
import type { Config } from '../lib/calc';
import type { DisplayRate } from '../lib/logistics';
import { RATE_LABEL, beltThroughput, fmt, inserterThroughput } from '../lib/logistics';
import { Icon } from './ItemIcon';
import { Btn, Chip, Field, Hint, IconBtn, Row, Sub, Unit } from './ui';

interface Props {
  d: Dataset;
  cfg: Config;
  set: (patch: Partial<Config>) => void;
  rate: DisplayRate;
  setRate: (r: DisplayRate) => void;
  onPreset: (presetId: number) => void;
  onReset: () => void;
}

const PRESET_LABEL: Record<number, string> = {
  0: '最小構成（組立機1 / 石炉）',
  1: 'アップグレード（組立機3 / 電気炉）',
  2: '終盤（鋳造所・電磁プラント等）',
};

/** サイドバー内の select は幅を詰めても崩れないようにする */
const sel = 'min-w-0 flex-[1_1_130px]';

export function SettingsPanel({ d, cfg, set, rate, setRate, onPreset, onReset }: Props) {
  const usablePresets = d.presets.filter(
    (p) => !(p.machineRank ?? []).some((m) => m.includes('(')),
  );
  const beaconModuleOptions = d.moduleIds.filter((id) => d.module(id)?.speed);
  const beaconScale = d.beacon(cfg.beaconId)?.profile?.[Math.round(cfg.beaconCount) - 1] ?? 1;

  return (
    <div>
      <h2 className="mb-3 text-sm text-accent">設定</h2>

      <Field label="機械プリセット">
        <Row>
          {usablePresets.map((p) => (
            <Btn key={p.id} small type="button" onClick={() => onPreset(p.id)}>
              {PRESET_LABEL[p.id] ?? `プリセット ${p.id}`}
            </Btn>
          ))}
        </Row>
      </Field>

      <Field label="機械の優先順位（左が最優先）">
        <div className="mb-1.5 flex flex-wrap gap-1">
          {cfg.machineRank.map((m, idx) => (
            <Chip key={m}>
              <Icon d={d} item={m} size={20} />
              <span className="max-w-[130px] truncate">{d.itemName(m)}</span>
              {idx > 0 && (
                <IconBtn
                  type="button"
                  title="優先度を上げる"
                  onClick={() => {
                    const r = [...cfg.machineRank];
                    [r[idx - 1], r[idx]] = [r[idx], r[idx - 1]];
                    set({ machineRank: r });
                  }}
                >
                  ↑
                </IconBtn>
              )}
              <IconBtn
                type="button"
                title="削除"
                onClick={() => set({ machineRank: cfg.machineRank.filter((x) => x !== m) })}
              >
                ×
              </IconBtn>
            </Chip>
          ))}
        </div>
        <select
          className="w-full"
          value=""
          onChange={(e) => {
            if (!e.target.value) return;
            set({ machineRank: [...cfg.machineRank, e.target.value] });
          }}
        >
          <option value="">＋ 機械を追加…</option>
          {d.machineIds
            .filter((m) => !cfg.machineRank.includes(m))
            .map((m) => (
              <option key={m} value={m}>
                {d.itemName(m)}
              </option>
            ))}
        </select>
      </Field>

      <Field label="モジュール（全レシピ共通の既定）">
        <Row>
          <select
            className={sel}
            value={cfg.moduleId ?? ''}
            onChange={(e) => set({ moduleId: e.target.value || null })}
          >
            <option value="">なし</option>
            {d.moduleIds.map((m) => (
              <option key={m} value={m}>
                {d.itemName(m)}
              </option>
            ))}
          </select>
          <select
            className={sel}
            value={String(cfg.moduleCount)}
            onChange={(e) => set({ moduleCount: Number(e.target.value) })}
          >
            <option value="-1">空きスロット全部</option>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} 個
              </option>
            ))}
          </select>
        </Row>
      </Field>

      <Field label="ビーコン（機械1台あたり）">
        <Row>
          <select
            className={sel}
            value={cfg.beaconId}
            onChange={(e) => set({ beaconId: e.target.value })}
          >
            {d.beaconIds.map((b) => (
              <option key={b} value={b}>
                {d.itemName(b)}
              </option>
            ))}
          </select>
          <select
            className={sel}
            value={cfg.beaconModuleId ?? ''}
            onChange={(e) => set({ beaconModuleId: e.target.value || null })}
          >
            <option value="">モジュールなし</option>
            {beaconModuleOptions.map((m) => (
              <option key={m} value={m}>
                {d.itemName(m)}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={cfg.beaconCount}
            onChange={(e) => set({ beaconCount: Math.max(0, Number(e.target.value)) })}
          />
          <Unit>台</Unit>
        </Row>
        {cfg.beaconCount > 0 && (
          <Hint>
            2.0 のビーコン数減衰を適用（{cfg.beaconCount} 台 → 1台あたりの効き{' '}
            {fmt(beaconScale * 100)}%）
          </Hint>
        )}
      </Field>

      <Field label="研究ボーナス">
        <Row>
          <Sub>採掘生産性</Sub>
          <input
            type="number"
            min={0}
            step={10}
            value={cfg.miningBonus}
            onChange={(e) => set({ miningBonus: Number(e.target.value) })}
          />
          <Unit>%</Unit>
          <Sub>レシピ生産性</Sub>
          <input
            type="number"
            min={0}
            step={10}
            value={cfg.recipeProductivity}
            onChange={(e) => set({ recipeProductivity: Number(e.target.value) })}
          />
          <Unit>%</Unit>
        </Row>
        <Hint>レシピ生産性は「生産性が許可されたレシピ」に一律で加算する簡易値です。</Hint>
      </Field>

      <Field label="物流">
        <Row>
          <select
            className={sel}
            value={cfg.beltId}
            onChange={(e) => set({ beltId: e.target.value })}
          >
            {d.beltIds.map((b) => (
              <option key={b} value={b}>
                {d.itemName(b)}（{beltThroughput(d, b)}/秒）
              </option>
            ))}
          </select>
        </Row>
        <Row className="mt-1.5">
          <select
            className={sel}
            value={cfg.inserterId}
            onChange={(e) => set({ inserterId: e.target.value })}
          >
            {d.inserterIds.map((b) => (
              <option key={b} value={b}>
                {d.itemName(b)}
              </option>
            ))}
          </select>
          <Sub>手の容量</Sub>
          <input
            type="number"
            min={1}
            max={16}
            value={cfg.handSize}
            onChange={(e) => set({ handSize: Math.max(1, Number(e.target.value)) })}
          />
          <Unit>= {fmt(inserterThroughput(d, cfg.inserterId, cfg.handSize))}/秒</Unit>
        </Row>
      </Field>

      <Field label="表示単位">
        <Row>
          {([1, 60, 3600] as DisplayRate[]).map((r) => (
            <Btn key={r} small type="button" active={rate === r} onClick={() => setRate(r)}>
              {RATE_LABEL[r]}
            </Btn>
          ))}
        </Row>
      </Field>

      <Field label="展開の最大深さ">
        <Row>
          <input
            type="number"
            min={1}
            max={30}
            value={cfg.maxDepth}
            onChange={(e) => set({ maxDepth: Math.max(1, Number(e.target.value)) })}
          />
        </Row>
      </Field>

      {cfg.raw.size > 0 && (
        <Field label="原料として固定中">
          <div className="flex flex-wrap gap-1">
            {[...cfg.raw].map((id) => (
              <Chip key={id}>
                <Icon d={d} item={id} size={20} />
                <span className="max-w-[130px] truncate">{d.itemName(id)}</span>
                <IconBtn
                  type="button"
                  onClick={() => {
                    const s = new Set(cfg.raw);
                    s.delete(id);
                    set({ raw: s });
                  }}
                >
                  ×
                </IconBtn>
              </Chip>
            ))}
          </div>
        </Field>
      )}

      <Btn type="button" onClick={onReset}>
        設定をリセット
      </Btn>
    </div>
  );
}
