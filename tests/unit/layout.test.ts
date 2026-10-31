import { describe, expect, it } from 'vitest';
import { dayOfWeek, fromDayNumber, toDayNumber } from '../../src/lib/date';
import {
  barGeometry,
  buildRows,
  buildTimeScale,
  dayCenterX,
  PX_PER_DAY,
  rowsHeight,
  startOfWeek,
  visibleRange,
} from '../../src/lib/layout';
import { createSeed } from '../../src/model/seed';
import type { Task, Theme } from '../../src/model/types';

const d = toDayNumber;
const seed = () => createSeed('2026-10-30T00:00:00.000Z');

describe('buildRows', () => {
  it('テーマ 40・タスク 34・追加行 30 で積む', () => {
    const { themes, tasks } = seed();
    const rows = buildRows(themes, tasks);
    expect(rows.map((r) => r.kind)).toEqual(['theme', ...Array(8).fill('task'), 'add']);
    expect(rows.map((r) => r.top)).toEqual([0, 40, 74, 108, 142, 176, 210, 244, 278, 312]);
    expect(rowsHeight(rows)).toBe(342);
  });

  it('閉じたテーマは配下と追加行を出さないが、件数と期間は持つ', () => {
    const { themes, tasks } = seed();
    const rows = buildRows([{ ...themes[0]!, collapsed: true }], tasks);
    expect(rows).toHaveLength(1);
    const [row] = rows;
    if (row?.kind !== 'theme') throw new Error('theme 行がない');
    expect(row.tasks).toHaveLength(8);
    expect(row.span).toEqual({ start: d('2026-09-13'), end: d('2026-12-24') });
  });

  it('order 順に並べ、タスクの無いテーマは期間なし', () => {
    const themes: Theme[] = [
      { id: 'b', name: 'B', color: 'c2', order: 1, collapsed: false },
      { id: 'a', name: 'A', color: 'c4', order: 0, collapsed: false },
    ];
    const task = (id: string, order: number): Task => ({
      id,
      themeId: 'a',
      name: id,
      kind: 'task',
      start: '2026-10-01',
      end: '2026-10-02',
      status: 'todo',
      order,
    });
    const rows = buildRows(themes, [task('y', 2), task('x', 1)]);
    expect(rows.map((r) => r.key)).toEqual(['a', 'x', 'y', 'add:a', 'b', 'add:b']);
    const b = rows[4];
    expect(b?.kind === 'theme' && b.span).toBeNull();
  });
});

describe('visibleRange', () => {
  it('min(start, 今日) − 14 を直前の月曜に丸め、max(end, 今日) + 28 まで', () => {
    const { tasks } = seed();
    const r = visibleRange(tasks, d('2026-10-30'));
    // 9/13 − 14 = 8/30（日）→ 8/24（月）
    expect(fromDayNumber(r.start)).toBe('2026-08-24');
    expect(dayOfWeek(r.start)).toBe(1);
    expect(fromDayNumber(r.end)).toBe('2027-01-21');
  });

  it('今日がタスクより外なら今日を含める', () => {
    const early = { ...seed().tasks[0]!, start: '2026-09-01', end: '2026-09-05' };
    const r = visibleRange([early], d('2026-10-30'));
    expect(fromDayNumber(r.start)).toBe('2026-08-17'); // 8/18（火）→ 8/17（月）
    expect(fromDayNumber(r.end)).toBe('2026-11-27');
  });

  it('タスクが 0 件なら今日 −14 日（月曜に丸める）〜今日 +52 日（SPEC A3）', () => {
    const r = visibleRange([], d('2026-10-30'));
    expect(fromDayNumber(r.start)).toBe('2026-10-12');
    expect(fromDayNumber(r.end)).toBe('2026-12-21');
  });

  it('月曜はそのまま', () => {
    expect(startOfWeek(d('2026-11-02'))).toBe(d('2026-11-02'));
    expect(startOfWeek(d('2026-11-08'))).toBe(d('2026-11-02'));
  });
});

describe('バーの位置', () => {
  const r0 = d('2026-08-24');

  it('x = (start − 範囲開始) × 1 日幅、幅 = 日数 × 1 日幅', () => {
    expect(barGeometry(d('2026-10-19'), d('2026-11-13'), r0, 14)).toEqual({
      x: 56 * 14,
      width: 26 * 14,
    });
  });

  it('小数の 1 日幅でも整数 px に丸め、隣り合うバーに隙間や重なりを作らない', () => {
    const ppd = PX_PER_DAY.quarter;
    const a = barGeometry(d('2026-10-01'), d('2026-10-10'), r0, ppd);
    const b = barGeometry(d('2026-10-11'), d('2026-10-20'), r0, ppd);
    expect(Number.isInteger(a.x) && Number.isInteger(a.width)).toBe(true);
    expect(a.x + a.width).toBe(b.x);
  });

  it('マイルストーンと今日線は日の中央', () => {
    expect(dayCenterX(r0, r0, 32)).toBe(16);
    expect(dayCenterX(r0 + 1, r0, 14)).toBe(21);
  });
});

describe('buildTimeScale', () => {
  const range = { start: d('2026-08-24'), end: d('2027-01-21') };

  it('週: 月曜に「M/D」、縦グリッドは月曜、週末は土日 2 日分', () => {
    const s = buildTimeScale(range, 'week');
    expect(s.width).toBe(151 * 14);
    expect(s.ticks.slice(0, 3).map((t) => t.label)).toEqual(['8/24', '8/31', '9/7']);
    expect(s.gridLines.slice(0, 2).map((g) => g.left)).toEqual([0, 98]);
    expect(s.weekends[0]).toEqual({ key: String(d('2026-08-29')), left: 70, width: 28 });
    expect(s.months.map((m) => m.label)).toEqual([
      '2026年8月',
      '2026年9月',
      '2026年10月',
      '2026年11月',
      '2026年12月',
      '2027年1月',
    ]);
  });

  it('日: 毎日の数字と土日の印', () => {
    const s = buildTimeScale(range, 'day');
    expect(s.ticks).toHaveLength(151);
    expect(s.ticks[0]).toMatchObject({ label: '24', weekend: false });
    expect(s.ticks[5]).toMatchObject({ label: '29', weekend: true });
  });

  it('月: 幅 90px 以下の月は「M月」、週末の網掛けなし', () => {
    const s = buildTimeScale(range, 'month');
    expect(s.months[0]?.label).toBe('8月'); // 8 日分 = 32px
    expect(s.months[1]?.label).toBe('2026年9月');
    expect(s.ticks[1]?.label).toBe('31');
    expect(s.weekends).toEqual([]);
  });

  it('四半期: 月は「M月」、下段は四半期、縦グリッドは月初', () => {
    const s = buildTimeScale(range, 'quarter');
    expect(s.months.every((m) => /^\d+月$/.test(m.label))).toBe(true);
    expect(s.ticks.map((t) => t.label)).toEqual(['2026 Q3', '2026 Q4', '']);
    expect(s.gridLines).toHaveLength(5); // 9/1・10/1・11/1・12/1・1/1
  });
});
