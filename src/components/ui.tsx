import type { ButtonHTMLAttributes, ReactNode } from 'react';

/** class 名を安全に連結する小道具 */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <label className="mb-1.5 block text-xs text-muted">{label}</label>
      {children}
    </div>
  );
}

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('flex flex-wrap items-center gap-1.5', className)}>{children}</div>;
}

export function Sub({ children }: { children: ReactNode }) {
  return <span className="text-xs whitespace-nowrap text-muted">{children}</span>;
}

export function Unit({ children }: { children: ReactNode }) {
  return <span className="ml-0.5 text-[11px] text-muted">{children}</span>;
}

export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx('mt-1.5 text-[11px] leading-relaxed text-muted', className)}>{children}</p>;
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; small?: boolean };

export function Btn({ active, small, className, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      className={cx(
        small && 'px-2 py-[3px] text-xs',
        active && 'border-accent text-accent',
        className,
      )}
    />
  );
}

/** 削除・並べ替え用の枠なしミニボタン */
export function IconBtn({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={cx(
        'border-0 bg-transparent px-[3px] py-0 text-xs leading-none text-muted hover:text-accent',
        className,
      )}
    />
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface py-0.5 pr-1 pl-1.5 text-[11px]">
      {children}
    </span>
  );
}

export function Card({
  title,
  wide,
  children,
}: {
  title: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cx(
        'min-w-0 rounded-lg border border-line bg-panel px-3.5 py-3',
        wide && 'col-span-full',
      )}
    >
      <h3 className="mb-2 text-[13px] text-info">{title}</h3>
      {children}
    </section>
  );
}

/** サマリー用テーブルのセル定型 */
export const td = 'border-b border-hair px-1 py-[3px] text-left';
export const tdNum = 'border-b border-hair px-1 py-[3px] text-right tabular-nums';
export const th = 'border-b border-hair px-1 py-[3px] text-left text-[11px] font-normal text-muted';
export const thNum =
  'border-b border-hair px-1 py-[3px] text-right text-[11px] font-normal text-muted';
