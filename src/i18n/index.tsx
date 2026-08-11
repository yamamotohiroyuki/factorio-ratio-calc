import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { Dict } from './ja';
import { ja } from './ja';

/**
 * 表示中の辞書を配る。いまは日本語固定で、言語の選択と保存はこの Provider の中に足す。
 * 各コンポーネントは `useT()` しか見ないので、言語追加で UI 側を触る必要は無い。
 */
const DictContext = createContext<Dict>(ja);

export function I18nProvider({ children }: { children: ReactNode }) {
  return <DictContext.Provider value={ja}>{children}</DictContext.Provider>;
}

export function useT(): Dict {
  return useContext(DictContext);
}

export type { Dict };
