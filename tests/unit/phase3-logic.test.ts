import { describe, expect, it } from 'vitest';
import { makeMatcher } from '../../src/lib/search';
import { groupCheck, rangeIds, toggleGroup, toggleId } from '../../src/store/selection';
import type { Task } from '../../src/model/types';

describe('検索', () => {
  const task = (name: string, notes?: string): Task => ({
    id: 'x',
    themeId: 't',
    name,
    kind: 'task',
    start: '2026-10-01',
    end: '2026-10-01',
    status: 'todo',
    order: 0,
    ...(notes ? { notes } : {}),
  });

  it('大文字小文字・全角半角を区別せず、名前とメモを見る', () => {
    const m = makeMatcher('ｃｓｔ')!;
    expect(m(task('Kory 再現 CST モデル'))).toBe(true);
    expect(m(task('PPM', 'cst/path.cst'))).toBe(true);
    expect(m(task('PPM'))).toBe(false);
    expect(makeMatcher('ＰＰＭ')!(task('ppm サーベイ'))).toBe(true);
  });

  it('空なら絞り込まない', () => {
    expect(makeMatcher('  ')).toBeNull();
  });
});

describe('選択の範囲計算', () => {
  const order = ['a', 'b', 'c', 'd', 'e'];

  it('Ctrl で追加・除外', () => {
    expect(toggleId(['a'], 'c')).toEqual(['a', 'c']);
    expect(toggleId(['a', 'c'], 'a')).toEqual(['c']);
  });

  it('Shift はアンカーから表示順で、上下どちら向きでも', () => {
    expect(rangeIds(order, 'b', 'd')).toEqual(['b', 'c', 'd']);
    expect(rangeIds(order, 'd', 'b')).toEqual(['b', 'c', 'd']);
    expect(rangeIds(order, null, 'c')).toEqual(['c']);
    expect(rangeIds(order, 'zz', 'c')).toEqual(['c']);
  });

  it('グループのチェックと中間表示', () => {
    expect(toggleGroup(['a'], ['a', 'b'])).toEqual(['a', 'b']);
    expect(toggleGroup(['a', 'b', 'x'], ['a', 'b'])).toEqual(['x']);
    expect(groupCheck(['a'], ['a', 'b'])).toBe('some');
    expect(groupCheck(['a', 'b'], ['a', 'b'])).toBe('all');
    expect(groupCheck([], ['a'])).toBe('none');
    expect(groupCheck([], [])).toBe('none');
  });
});
