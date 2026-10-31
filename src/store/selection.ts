// 複数選択の計算（SPEC 7 章）。順序は表示順で、ストアの状態は持たない純粋関数

/** Ctrl+クリック: 選択に追加／除外 */
export function toggleId(selection: readonly string[], id: string): string[] {
  return selection.includes(id) ? selection.filter((x) => x !== id) : [...selection, id];
}

/** Shift+クリック: アンカーから表示順で範囲選択。アンカーが見えていなければその 1 件 */
export function rangeIds(order: readonly string[], anchor: string | null, id: string): string[] {
  const a = anchor === null ? -1 : order.indexOf(anchor);
  const b = order.indexOf(id);
  if (a < 0 || b < 0) return [id];
  return order.slice(Math.min(a, b), Math.max(a, b) + 1);
}

/** テーマ・全体のチェックボックス: 全部選択済みなら外し、そうでなければ足りない分を足す */
export function toggleGroup(selection: readonly string[], ids: readonly string[]): string[] {
  if (ids.length > 0 && ids.every((x) => selection.includes(x))) {
    return selection.filter((x) => !ids.includes(x));
  }
  return [...selection, ...ids.filter((x) => !selection.includes(x))];
}

export type GroupCheck = 'none' | 'some' | 'all';

export function groupCheck(selection: readonly string[], ids: readonly string[]): GroupCheck {
  const n = ids.filter((x) => selection.includes(x)).length;
  if (n === 0) return 'none';
  return n === ids.length ? 'all' : 'some';
}
