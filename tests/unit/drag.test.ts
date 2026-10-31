import { describe, expect, it } from 'vitest';
import { draggedDates, snapDays } from '../../src/hooks/useBarDrag';
import type { Task } from '../../src/model/types';

// ドラッグの吸着と制限（SPEC 6 章）

const task: Task = {
  id: 't',
  themeId: 'th',
  name: 'x',
  kind: 'task',
  start: '2026-11-02',
  end: '2026-11-06', // 5 日
  status: 'todo',
  order: 0,
};

describe('snapDays', () => {
  it('Math.round(Δx / 1 日幅) で日単位に丸める', () => {
    expect(snapDays(task, 'move', 20, 14)).toBe(1); // 1.43 日
    expect(snapDays(task, 'move', 21, 14)).toBe(2); // 1.5 日
    expect(snapDays(task, 'move', -6, 14)).toBe(0);
    expect(snapDays(task, 'move', -50, 14)).toBe(-4);
    expect(snapDays(task, 'move', 3.2, 1.6)).toBe(2);
  });

  it('左端は終了日を越えず、右端は開始日を越えない（期間 1 日未満にしない）', () => {
    expect(snapDays(task, 'l', 14 * 10, 14)).toBe(4);
    expect(snapDays(task, 'l', -14 * 3, 14)).toBe(-3);
    expect(snapDays(task, 'r', -14 * 10, 14)).toBe(-4);
    expect(snapDays(task, 'r', 14 * 3, 14)).toBe(3);
  });
});

describe('draggedDates', () => {
  it('移動は期間を保ち、左端は開始だけ、右端は終了だけを動かす', () => {
    expect(draggedDates(task, 'move', 3)).toEqual({ start: '2026-11-05', end: '2026-11-09' });
    expect(draggedDates(task, 'l', 4)).toEqual({ start: '2026-11-06', end: '2026-11-06' });
    expect(draggedDates(task, 'r', -4)).toEqual({ start: '2026-11-02', end: '2026-11-02' });
  });

  it('年をまたいでもずれない', () => {
    const dec = { ...task, start: '2026-12-29', end: '2026-12-31' };
    expect(draggedDates(dec, 'move', 5)).toEqual({ start: '2027-01-03', end: '2027-01-05' });
  });
});
