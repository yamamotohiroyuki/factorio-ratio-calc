import type { Dataset } from './dataset';

/** 流体かどうか（スタックサイズを持たないものを流体とみなす） */
export function isFluid(d: Dataset, itemId: string): boolean {
  const item = d.itemRec[itemId];
  return !!item && item.stack == null;
}

/** ベルト1本のスループット (items/s) */
export function beltThroughput(d: Dataset, beltId: string): number {
  return d.itemRec[beltId]?.belt?.speed ?? 15;
}

/**
 * インサーター1台のスループット (items/s)
 * data.json の speed は「度/秒」。360度=1往復=手の容量ぶんの搬送。
 */
export function inserterThroughput(d: Dataset, inserterId: string, handSize: number): number {
  const raw = d.itemRec[inserterId]?.inserter?.speed;
  if (raw == null) return 0;
  const deg = typeof raw === 'number' ? raw : evalFraction(raw);
  return (deg / 360) * Math.max(1, handSize);
}

function evalFraction(s: string): number {
  const m = /^(-?[\d.]+)\s*\/\s*([\d.]+)$/.exec(s.trim());
  if (m) return Number(m[1]) / Number(m[2]);
  return Number(s);
}

/** パイプ換算（1本あたりの目安スループット。参考値） */
export const PIPE_THROUGHPUT = 1000; // units/s（短距離のポンプ無し目安）

export type DisplayRate = 1 | 60 | 3600;

export const RATE_LABEL: Record<DisplayRate, string> = {
  1: '/秒',
  60: '/分',
  3600: '/時',
};

export function fmt(v: number, digits = 3): string {
  if (!isFinite(v)) return '∞';
  if (v === 0) return '0';
  const abs = Math.abs(v);
  if (abs >= 1000) return v.toLocaleString('ja-JP', { maximumFractionDigits: 0 });
  if (abs >= 100) return v.toFixed(1).replace(/\.0$/, '');
  if (abs >= 1) return trimZero(v.toFixed(2));
  if (abs >= 0.01) return trimZero(v.toFixed(digits));
  return v.toExponential(2);
}

function trimZero(s: string): string {
  return s.replace(/\.?0+$/, '');
}

export function fmtPower(kw: number): string {
  if (kw >= 1_000_000) return `${fmt(kw / 1_000_000)} GW`;
  if (kw >= 1000) return `${fmt(kw / 1000)} MW`;
  return `${fmt(kw)} kW`;
}
