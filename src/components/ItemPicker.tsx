import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dataset } from '../lib/dataset';
import { useT } from '../i18n';
import { Icon } from './ItemIcon';

interface Props {
  d: Dataset;
  value: string;
  onChange: (id: string) => void;
  /** 候補を絞る（既定: レシピで作れるアイテム全部） */
  filter?: (id: string) => boolean;
  placeholder?: string;
}

export function ItemPicker({ d, value, onChange, filter, placeholder }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const candidates = useMemo(() => {
    const base = d.items
      .filter((i) => !i.technology)
      .filter((i) => (filter ? filter(i.id) : d.producersOf[i.id]?.length))
      .map((i) => i.id);
    if (!q.trim()) return base.slice(0, 300);
    const needle = q.trim().toLowerCase();
    return base
      .filter((id) => {
        const ja = d.itemName(id).toLowerCase();
        const en = (d.itemRec[id]?.name ?? '').toLowerCase();
        return ja.includes(needle) || en.includes(needle) || id.includes(needle);
      })
      .slice(0, 300);
  }, [d, q, filter]);

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        className="flex min-w-[220px] items-center gap-2 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <Icon d={d} item={value} size={28} />
        <span className="flex-1">{d.itemName(value)}</span>
        <span className="text-muted">▾</span>
      </button>

      {open && (
        <div className="absolute top-[calc(100%+4px)] left-0 z-30 w-[420px] max-w-[80vw] rounded-lg border border-line bg-panel p-2 shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
          <input
            autoFocus
            className="mb-1.5 w-full"
            value={q}
            placeholder={placeholder ?? t.picker.searchPlaceholder}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="grid max-h-[340px] grid-cols-2 gap-0.5 overflow-y-auto">
            {candidates.map((id) => (
              <button
                key={id}
                type="button"
                className={`flex items-center gap-1.5 rounded border-0 bg-transparent px-[5px] py-[3px] text-left text-xs hover:bg-surface ${
                  id === value ? 'text-accent' : ''
                }`}
                onClick={() => {
                  onChange(id);
                  setOpen(false);
                  setQ('');
                }}
              >
                <Icon d={d} item={id} size={26} />
                <span>{d.itemName(id)}</span>
              </button>
            ))}
            {candidates.length === 0 && (
              <div className="col-span-full p-2.5 text-muted">{t.picker.notFound}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
