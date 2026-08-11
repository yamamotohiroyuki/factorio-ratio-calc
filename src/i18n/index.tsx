import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Lang } from '../lib/types';
import type { Dict } from './ja';
import { en } from './en';
import { ja } from './ja';
import { ko } from './ko';
import { zh } from './zh';

/**
 * 表示言語と辞書を配る。UI 側は `useT()`（辞書）と `useLang()`（切替）しか見ないので、
 * 言語を足すときに触るのはこのファイルと `src/i18n/<lang>.ts` だけで済む。
 * アイテム名は `loadDataset(lang)` の側で切り替わる。
 */

const DICTS: Record<Lang, Dict> = { ja, en, ko, zh };

/** 言語の呼び名は自称で出す（どの言語で表示していても読めるようにするため翻訳しない） */
export const LANG_LABEL: Record<Lang, string> = {
  ja: '日本語',
  en: 'English',
  ko: '한국어',
  zh: '简体中文',
};

export const LANGS = Object.keys(DICTS) as Lang[];

/** 設定（`factorio-ratio-calc/v1`）とは別キー。報告用の設定 JSON に混ぜない */
const LANG_KEY = 'factorio-ratio-calc/lang';

function isLang(v: string | null): v is Lang {
  return v != null && v in DICTS;
}

/** 保存済みの選択が最優先。無ければブラウザの言語から推定し、未対応なら英語にする */
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (isLang(saved)) return saved;
  } catch {
    // プライベートモード等で読めなくても推定へ進む
  }
  const prefix = navigator.language.split('-')[0];
  return isLang(prefix) ? prefix : 'en';
}

interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Dict;
}

const I18nContext = createContext<I18nValue>({ lang: 'ja', setLang: () => {}, t: ja });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // 保存できなくてもその場の表示は切り替える
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t: DICTS[lang] }}>{children}</I18nContext.Provider>
  );
}

export function useT(): Dict {
  return useContext(I18nContext).t;
}

export function useLang(): { lang: Lang; setLang: (lang: Lang) => void } {
  const { lang, setLang } = useContext(I18nContext);
  return { lang, setLang };
}

export type { Dict };
