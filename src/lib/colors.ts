import type { CSSProperties } from 'react';
import type { ColorKey, Status } from '../model/types';

// 色の参照口（SPEC 9 章）。値は tokens.css の CSS 変数にあり、ここでは変数名だけを組み立てる。
// 行・バーの要素に --theme-fill / --theme-border を渡し、CSS Modules 側で状態別の塗りを作る。

export function themeColorVars(color: ColorKey): CSSProperties {
  return {
    '--theme-fill': `var(--${color}-fill)`,
    '--theme-border': `var(--${color}-border)`,
  } as CSSProperties;
}

export const STATUS_LABEL: Record<Status, string> = {
  todo: '未着手',
  doing: '進行中',
  hold: '保留',
  done: '完了',
};

/** メニュー・一括バー・詳細シートでの並び（SPEC 7 章） */
export const STATUS_ORDER: readonly Status[] = ['doing', 'todo', 'hold', 'done'];
