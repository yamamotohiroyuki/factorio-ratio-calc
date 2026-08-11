import { useRef, useState } from 'react';
import { IconBtn, cx } from './ui';

/** 既読バージョン。設定（Persisted）とは別キーにして、報告用の設定 JSON に混ぜない */
const SEEN_KEY = 'factorio-ratio-calc/seen-version';
const RELEASES_URL = 'https://github.com/yamamotohiroyuki/factorio-ratio-calc/releases';

const KIND_LABEL = { feat: '新機能', fix: '修正', perf: '改善' } as const;
const KINDS = ['feat', 'fix', 'perf'] as const;

function readSeen(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

/** フッタのバージョン表記。押すと更新履歴を開き、未読なら印を付ける */
export function ReleaseNotes() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [unread, setUnread] = useState(() => readSeen() !== __APP_VERSION__);

  const open = () => {
    try {
      localStorage.setItem(SEEN_KEY, __APP_VERSION__);
    } catch {
      // プライベートモード等で保存できなくても履歴は開く
    }
    setUnread(false);
    dialog.current?.showModal();
  };

  return (
    <span className="flex items-center gap-1.5">
      <span>Factorio 素材比率計算機</span>
      <IconBtn
        type="button"
        onClick={open}
        title="更新履歴"
        className={cx('underline underline-offset-2', unread && 'text-accent')}
      >
        v{__APP_VERSION__}
      </IconBtn>
      {unread && (
        <span className="rounded-full border border-accent px-1.5 text-[10px] leading-[15px] text-accent">
          NEW
        </span>
      )}

      <dialog
        ref={dialog}
        onClick={(e) => {
          // 背景（dialog 自身）のクリックで閉じる
          if (e.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto max-h-[80vh] w-[min(560px,92vw)] rounded-lg border border-line bg-panel p-0 text-ink backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h2 className="m-0 text-[13px] text-info">更新履歴</h2>
          <IconBtn type="button" onClick={() => dialog.current?.close()} title="閉じる">
            ✕
          </IconBtn>
        </div>

        <div className="max-h-[62vh] overflow-y-auto px-4 py-3">
          {__RELEASES__.length === 0 && <p className="m-0 text-xs text-muted">まだリリースがありません。</p>}

          {__RELEASES__.map((r) => (
            <section key={r.version} className="mb-4 last:mb-0">
              <h3 className="m-0 flex items-baseline gap-2 text-[13px]">
                <span className={cx(r.version === __APP_VERSION__ && 'text-accent')}>
                  v{r.version}
                </span>
                <span className="text-[11px] font-normal text-muted">{r.date}</span>
              </h3>
              {KINDS.map((kind) => {
                const items = r.changes.filter((c) => c.kind === kind);
                if (items.length === 0) return null;
                return (
                  <div key={kind} className="mt-1.5">
                    <div className="text-[11px] text-muted">{KIND_LABEL[kind]}</div>
                    <ul className="my-0.5 list-disc pl-5 text-xs leading-relaxed">
                      {items.map((c) => (
                        <li key={c.text}>{c.text}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              {r.changes.length === 0 && (
                <p className="my-1 text-xs text-muted">内部の変更のみ。</p>
              )}
            </section>
          ))}
        </div>

        <div className="border-t border-line px-4 py-2.5 text-[11px]">
          <a
            className="text-muted underline underline-offset-2 hover:text-accent"
            href={RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub のリリース一覧
          </a>
        </div>
      </dialog>
    </span>
  );
}
