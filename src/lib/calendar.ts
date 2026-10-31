import { civilFromDays, dayOfWeek, daysFromCivil, daysInMonth } from './date';

// 日付入力カレンダーの計算（SPEC A4・DECISIONS.md のユーザー指定）。日付はすべて通し日数の整数で扱う。
// 月は縦につながった週の並びとしてスクロールで送る。週は月曜始まり（チャートと同じ）。

/** 表示している月 */
export interface YearMonth {
  year: number;
  month: number;
}

/** 月曜 = 0 … 日曜 = 6 */
export function mondayIndex(day: number): number {
  return (dayOfWeek(day) + 6) % 7;
}

/** その日を含む週の月曜 */
export function weekStart(day: number): number {
  return day - mondayIndex(day);
}

export function monthOf(day: number): YearMonth {
  const [year, month] = civilFromDays(day);
  return { year, month };
}

export function firstOfMonth({ year, month }: YearMonth): number {
  return daysFromCivil(year, month, 1);
}

export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
  const i = year * 12 + (month - 1) + delta;
  return { year: Math.floor(i / 12), month: (((i % 12) + 12) % 12) + 1 };
}

/** 前後の月の同じ日。無ければその月の末日 */
export function addMonthsClamped(day: number, delta: number): number {
  const [y, m, d] = civilFromDays(day);
  const target = shiftMonth({ year: y, month: m }, delta);
  return daysFromCivil(
    target.year,
    target.month,
    Math.min(d, daysInMonth(target.year, target.month)),
  );
}

/** キーによるフォーカスの移動先。対象外のキーなら null */
export function moveByKey(day: number, key: string): number | null {
  switch (key) {
    case 'ArrowLeft':
      return day - 1;
    case 'ArrowRight':
      return day + 1;
    case 'ArrowUp':
      return day - 7;
    case 'ArrowDown':
      return day + 7;
    case 'PageUp':
      return addMonthsClamped(day, -1);
    case 'PageDown':
      return addMonthsClamped(day, 1);
    case 'Home':
      return weekStart(day);
    case 'End':
      return weekStart(day) + 6;
    default:
      return null;
  }
}

export type CalendarField = 'start' | 'end';

export interface Span {
  start: number;
  end: number;
}

/** 開始は終了より後、終了は開始より前を選べない。マイルストーンはどの日でも選べる */
export function isSelectable(
  day: number,
  field: CalendarField,
  span: Span,
  milestone: boolean,
): boolean {
  if (milestone) return true;
  return field === 'start' ? day <= span.end : day >= span.start;
}

/**
 * 日をクリックしたときの新しい期間。開始・終了はその日だけを変える（期間は保たない。ユーザー指定）。
 * マイルストーンは開始 = 終了。選べない日なら null
 */
export function pickDates(
  field: CalendarField,
  day: number,
  span: Span,
  milestone: boolean,
): Span | null {
  if (milestone) return { start: day, end: day };
  if (!isSelectable(day, field, span, milestone)) return null;
  return field === 'start' ? { start: day, end: span.end } : { start: span.start, end: day };
}

/** ドラッグで動かす端。マイルストーンは 1 つの日をそのまま動かす */
export type DragHandle = 'start' | 'end' | 'both';

/**
 * 端を押したときに動かす側。開始 = 終了の 1 日のタスクは、どちらへ動かすかで決める（null = まだ決めない）
 */
export function handleAt(
  day: number,
  span: Span,
  milestone: boolean,
  target?: number,
): DragHandle | null {
  if (milestone) return day === span.start ? 'both' : null;
  if (span.start === span.end) {
    if (day !== span.start) return null;
    if (target === undefined || target === day) return null;
    return target > day ? 'end' : 'start';
  }
  if (day === span.start) return 'start';
  if (day === span.end) return 'end';
  return null;
}

/** 端を day までドラッグしたときの期間。端どうしは追い越さない（期間は最短 1 日） */
export function dragDates(handle: DragHandle, day: number, span: Span): Span {
  if (handle === 'both') return { start: day, end: day };
  if (handle === 'start') return { start: Math.min(day, span.end), end: span.end };
  return { start: span.start, end: Math.max(day, span.start) };
}
