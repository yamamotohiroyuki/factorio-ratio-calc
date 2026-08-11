import type { Dataset } from '../lib/dataset';
import type { Config } from '../lib/calc';
import type { DisplayRate } from '../lib/logistics';
import type { Lang } from '../lib/types';
import { beltThroughput, fmt, inserterThroughput } from '../lib/logistics';
import { LANGS, LANG_LABEL, useLang, useT } from '../i18n';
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

/** サイドバー内の select は幅を詰めても崩れないようにする */
const sel = 'min-w-0 flex-[1_1_130px]';

export function SettingsPanel({ d, cfg, set, rate, setRate, onPreset, onReset }: Props) {
  const t = useT();
  const { lang, setLang } = useLang();
  const usablePresets = d.presets.filter(
    (p) => !(p.machineRank ?? []).some((m) => m.includes('(')),
  );
  const beaconModuleOptions = d.moduleIds.filter((id) => d.module(id)?.speed);
  const beaconScale = d.beacon(cfg.beaconId)?.profile?.[Math.round(cfg.beaconCount) - 1] ?? 1;

  return (
    <div>
      <h2 className="mb-3 text-sm text-accent">{t.settings.heading}</h2>

      <Field label={t.settings.langField}>
        <select
          className="w-full"
          value={lang}
          onChange={(e) => setLang(e.target.value as Lang)}
        >
          {LANGS.map((l) => (
            <option key={l} value={l}>
              {LANG_LABEL[l]}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t.settings.presetField}>
        <Row>
          {usablePresets.map((p) => (
            <Btn key={p.id} small type="button" onClick={() => onPreset(p.id)}>
              {t.settings.presetLabel(p.id)}
            </Btn>
          ))}
        </Row>
      </Field>

      <Field label={t.settings.machineRankField}>
        <div className="mb-1.5 flex flex-wrap gap-1">
          {cfg.machineRank.map((m, idx) => (
            <Chip key={m}>
              <Icon d={d} item={m} size={20} />
              <span className="max-w-[130px] truncate">{d.itemName(m)}</span>
              {idx > 0 && (
                <IconBtn
                  type="button"
                  title={t.settings.raisePriority}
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
                title={t.settings.remove}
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
          <option value="">{t.settings.addMachine}</option>
          {d.machineIds
            .filter((m) => !cfg.machineRank.includes(m))
            .map((m) => (
              <option key={m} value={m}>
                {d.itemName(m)}
              </option>
            ))}
        </select>
      </Field>

      <Field label={t.settings.moduleField}>
        <Row>
          <select
            className={sel}
            value={cfg.moduleId ?? ''}
            onChange={(e) => set({ moduleId: e.target.value || null })}
          >
            <option value="">{t.common.none}</option>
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
            <option value="-1">{t.settings.allSlots}</option>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {t.settings.moduleCountOption(n)}
              </option>
            ))}
          </select>
        </Row>
      </Field>

      <Field label={t.settings.beaconField}>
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
            <option value="">{t.settings.beaconNoModule}</option>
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
          <Unit>{t.common.unitBeacons(cfg.beaconCount)}</Unit>
        </Row>
        {cfg.beaconCount > 0 && (
          <Hint>{t.settings.beaconDecay(cfg.beaconCount, fmt(beaconScale * 100))}</Hint>
        )}
      </Field>

      <Field label={t.settings.researchField}>
        <Row>
          <Sub>{t.settings.miningBonus}</Sub>
          <input
            type="number"
            min={0}
            step={10}
            value={cfg.miningBonus}
            onChange={(e) => set({ miningBonus: Number(e.target.value) })}
          />
          <Unit>%</Unit>
          <Sub>{t.settings.recipeProductivity}</Sub>
          <input
            type="number"
            min={0}
            step={10}
            value={cfg.recipeProductivity}
            onChange={(e) => set({ recipeProductivity: Number(e.target.value) })}
          />
          <Unit>%</Unit>
        </Row>
        <Hint>{t.settings.recipeProductivityHint}</Hint>
      </Field>

      <Field label={t.settings.logisticsField}>
        <Row>
          <select
            className={sel}
            value={cfg.beltId}
            onChange={(e) => set({ beltId: e.target.value })}
          >
            {d.beltIds.map((b) => (
              <option key={b} value={b}>
                {t.settings.beltOption(d.itemName(b), beltThroughput(d, b))}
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
          <Sub>{t.settings.handSize}</Sub>
          <input
            type="number"
            min={1}
            max={16}
            value={cfg.handSize}
            onChange={(e) => set({ handSize: Math.max(1, Number(e.target.value)) })}
          />
          <Unit>
            {t.settings.inserterThroughput(
              fmt(inserterThroughput(d, cfg.inserterId, cfg.handSize)),
            )}
          </Unit>
        </Row>
      </Field>

      <Field label={t.settings.rateField}>
        <Row>
          {([1, 60, 3600] as DisplayRate[]).map((r) => (
            <Btn key={r} small type="button" active={rate === r} onClick={() => setRate(r)}>
              {t.common.rateUnit[r]}
            </Btn>
          ))}
        </Row>
      </Field>

      <Field label={t.settings.maxDepthField}>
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
        <Field label={t.settings.rawPinnedField}>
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
        {t.settings.reset}
      </Btn>
    </div>
  );
}
