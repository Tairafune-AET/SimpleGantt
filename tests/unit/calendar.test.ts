import { describe, expect, it } from 'vitest';
import {
  addMonthsClamped,
  dragDates,
  firstOfMonth,
  handleAt,
  isSelectable,
  moveByKey,
  pickDates,
  shiftMonth,
  weekStart,
} from '../../src/lib/calendar';
import { dayOfWeek, fromDayNumber, toDayNumber } from '../../src/lib/date';

// 日付入力カレンダー（SPEC A4・A8「カレンダーの日付グリッド生成・キー移動・選択制限」と、
// DECISIONS.md のユーザー指定: 開始は日付だけを変える・両端のドラッグ）

const n = toDayNumber;
const iso = fromDayNumber;

describe('週と月', () => {
  it('週は月曜始まり', () => {
    // 2026-10-01 は木曜 → 9/28（月）の週
    expect(iso(weekStart(n('2026-10-01')))).toBe('2026-09-28');
    expect(dayOfWeek(weekStart(n('2026-10-01')))).toBe(1);
    expect(iso(weekStart(n('2026-06-01')))).toBe('2026-06-01');
    // 日曜はその前の月曜の週
    expect(iso(weekStart(n('2026-03-01')))).toBe('2026-02-23');
  });

  it('月の 1 日と月の送り（年をまたぐ）', () => {
    expect(iso(firstOfMonth({ year: 2028, month: 2 }))).toBe('2028-02-01');
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth({ year: 2026, month: 5 }, -17)).toEqual({ year: 2024, month: 12 });
  });
});

describe('キー移動', () => {
  const from = (date: string, key: string) => {
    const d = moveByKey(n(date), key);
    return d === null ? null : iso(d);
  };

  it.each([
    ['ArrowLeft', '2026-10-18'],
    ['ArrowRight', '2026-10-20'],
    ['ArrowUp', '2026-10-12'],
    ['ArrowDown', '2026-10-26'],
    ['PageUp', '2026-09-19'],
    ['PageDown', '2026-11-19'],
    // 10/19 は月曜
    ['Home', '2026-10-19'],
    ['End', '2026-10-25'],
  ])('10/19 で %s → %s', (key, expected) => {
    expect(from('2026-10-19', key)).toBe(expected);
  });

  it('月・年をまたぐ', () => {
    expect(from('2026-10-31', 'ArrowRight')).toBe('2026-11-01');
    expect(from('2027-01-03', 'ArrowUp')).toBe('2026-12-27');
  });

  it('Home / End は週の月曜 / 日曜', () => {
    expect(from('2026-10-25', 'Home')).toBe('2026-10-19');
    expect(from('2026-10-21', 'End')).toBe('2026-10-25');
  });

  it('PageUp / PageDown で同じ日が無ければ月末', () => {
    expect(from('2026-03-31', 'PageUp')).toBe('2026-02-28');
    expect(from('2028-01-31', 'PageDown')).toBe('2028-02-29');
    expect(from('2026-12-31', 'PageDown')).toBe('2027-01-31');
    expect(iso(addMonthsClamped(n('2026-05-31'), -1))).toBe('2026-04-30');
  });

  it('対象外のキーは null', () => {
    expect(moveByKey(n('2026-10-19'), 'a')).toBeNull();
    expect(moveByKey(n('2026-10-19'), 'Enter')).toBeNull();
  });
});

describe('クリックで選ぶ', () => {
  const span = { start: n('2026-10-19'), end: n('2026-11-13') };

  it('開始は終了より後、終了は開始より前を選べない。マイルストーンはどの日でも', () => {
    expect(isSelectable(span.end, 'start', span, false)).toBe(true);
    expect(isSelectable(span.end + 1, 'start', span, false)).toBe(false);
    expect(isSelectable(span.start - 100, 'start', span, false)).toBe(true);
    expect(isSelectable(span.start - 1, 'end', span, false)).toBe(false);
    expect(isSelectable(span.start, 'end', span, false)).toBe(true);
    expect(isSelectable(span.start - 100, 'start', { start: 0, end: 0 }, true)).toBe(true);
  });

  it('開始は日付だけを変える（期間は保たない）', () => {
    expect(pickDates('start', n('2026-11-02'), span, false)).toEqual({
      start: n('2026-11-02'),
      end: span.end,
    });
    expect(pickDates('start', n('2026-09-30'), span, false)).toEqual({
      start: n('2026-09-30'),
      end: span.end,
    });
    expect(pickDates('start', span.end + 1, span, false)).toBeNull();
  });

  it('終了は開始以上だけ。開始と同じ日（1 日）は選べる', () => {
    expect(pickDates('end', n('2026-10-30'), span, false)).toEqual({
      start: span.start,
      end: n('2026-10-30'),
    });
    expect(pickDates('end', span.start, span, false)).toEqual({ ...span, end: span.start });
    expect(pickDates('end', span.start - 1, span, false)).toBeNull();
  });

  it('マイルストーンは開始 = 終了で動く', () => {
    const m = n('2026-12-01');
    expect(pickDates('start', n('2026-12-05'), { start: m, end: m }, true)).toEqual({
      start: n('2026-12-05'),
      end: n('2026-12-05'),
    });
  });
});

describe('両端のドラッグ', () => {
  const span = { start: n('2026-10-19'), end: n('2026-11-13') };

  it('押した日が開始なら開始、終了なら終了。それ以外の日は動かせない', () => {
    expect(handleAt(span.start, span, false)).toBe('start');
    expect(handleAt(span.end, span, false)).toBe('end');
    expect(handleAt(span.start + 3, span, false)).toBeNull();
  });

  it('1 日のタスクは動かす向きで決める。マイルストーンは両方', () => {
    const one = { start: n('2026-11-02'), end: n('2026-11-02') };
    expect(handleAt(one.start, one, false)).toBeNull();
    expect(handleAt(one.start, one, false, one.start + 2)).toBe('end');
    expect(handleAt(one.start, one, false, one.start - 2)).toBe('start');
    expect(handleAt(one.start, one, true)).toBe('both');
  });

  it('端は他方を追い越さない（最短 1 日）', () => {
    expect(dragDates('start', n('2026-10-01'), span)).toEqual({
      start: n('2026-10-01'),
      end: span.end,
    });
    expect(dragDates('start', n('2026-12-01'), span)).toEqual({ start: span.end, end: span.end });
    expect(dragDates('end', n('2026-12-01'), span)).toEqual({
      start: span.start,
      end: n('2026-12-01'),
    });
    expect(dragDates('end', n('2026-10-01'), span)).toEqual({
      start: span.start,
      end: span.start,
    });
    expect(dragDates('both', n('2026-12-24'), span)).toEqual({
      start: n('2026-12-24'),
      end: n('2026-12-24'),
    });
  });
});
