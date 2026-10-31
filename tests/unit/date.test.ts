import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayOfWeek,
  formatMonthDay,
  fromDayNumber,
  isValidISODate,
  spanDays,
  toDayNumber,
  todayISO,
} from '../../src/lib/date';

describe('通し日数変換', () => {
  it('1970-01-01 が 0', () => {
    expect(toDayNumber('1970-01-01')).toBe(0);
    expect(fromDayNumber(0)).toBe('1970-01-01');
  });

  it('1900〜2200 年の全日で Date.UTC と一致し、往復で元に戻る', () => {
    const from = Date.UTC(1900, 0, 1) / 86400000;
    const to = Date.UTC(2200, 11, 31) / 86400000;
    for (let n = from; n <= to; n++) {
      const iso = fromDayNumber(n);
      const d = new Date(n * 86400000);
      expect(iso).toBe(d.toISOString().slice(0, 10));
      expect(toDayNumber(iso)).toBe(n);
    }
  });

  it('年またぎ・うるう日をまたいで日を足せる', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('日数は両端を含む', () => {
    expect(spanDays('2026-10-19', '2026-11-13')).toBe(26);
    expect(spanDays('2026-12-24', '2026-12-24')).toBe(1);
  });

  it('曜日', () => {
    expect(dayOfWeek(toDayNumber('2026-10-30'))).toBe(5); // 金曜
    expect(dayOfWeek(toDayNumber('2026-11-02'))).toBe(1); // 月曜
  });
});

describe('isValidISODate', () => {
  it('実在する日付だけ通す', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('2026-1-01')).toBe(false);
  });
});

describe('表示', () => {
  it('M/D は先頭ゼロなし', () => {
    expect(formatMonthDay('2026-10-19')).toBe('10/19');
    expect(formatMonthDay('2026-09-03')).toBe('9/3');
  });

  it('今日はローカルの年月日から決める', () => {
    expect(todayISO(new Date(2026, 9, 30, 23, 59))).toBe('2026-10-30');
    expect(todayISO(new Date(2026, 9, 31, 0, 0))).toBe('2026-10-31');
  });
});
