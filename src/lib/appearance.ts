// ライト／ダークの解決と <html data-theme> への反映（SPEC 9 章）。
// public/theme-init.js（初回描画前に読む）と同じキー名・同じ規則にすること。

import type { Appearance } from '../model/types';

export type { Appearance };
export type ResolvedTheme = 'light' | 'dark';

export const APPEARANCE_CACHE_KEY = 'rg-appearance';

const DARK_QUERY = '(prefers-color-scheme: dark)';

export function resolveTheme(appearance: Appearance, systemDark: boolean): ResolvedTheme {
  if (appearance === 'light' || appearance === 'dark') return appearance;
  return systemDark ? 'dark' : 'light';
}

/** トグルボタンの次の値。いま見えている側の反対を明示指定にする */
export function nextAppearance(current: ResolvedTheme): Appearance {
  return current === 'dark' ? 'light' : 'dark';
}

export function systemPrefersDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.setAttribute('data-theme', theme);
}

export function readCachedAppearance(): Appearance {
  try {
    const v = localStorage.getItem(APPEARANCE_CACHE_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    // ストレージが使えなくても表示は system で続ける
  }
  return 'system';
}

export function cacheAppearance(appearance: Appearance): void {
  try {
    localStorage.setItem(APPEARANCE_CACHE_KEY, appearance);
  } catch {
    // キャッシュはちらつき防止のためだけなので失敗は無視する
  }
}

/** OS の配色変更を購読する。戻り値で解除 */
export function watchSystemTheme(onChange: (systemDark: boolean) => void): () => void {
  const mq = window.matchMedia(DARK_QUERY);
  const handler = (e: MediaQueryListEvent) => onChange(e.matches);
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}
