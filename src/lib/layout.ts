import type { Task, Theme, Zoom } from '../model/types';
import { civilFromDays, daysFromCivil, daysInMonth, dayOfWeek, toDayNumber } from './date';

// ツリーとタイムラインの行配置・表示範囲・時間軸の計算（SPEC 4 章・6 章）。
// 日付はすべて通し日数で扱い、x 座標は 125% / 150% 倍率でにじまないよう整数 px に丸める（SPEC 12 章）。

export const ROW_HEIGHT = { theme: 40, task: 34, add: 30 } as const;
export const PX_PER_DAY: Record<Zoom, number> = { day: 32, week: 14, month: 4, quarter: 1.6 };
/** 行の下に足す余白 */
export const BODY_PADDING_BOTTOM = 60;
/** タスクが 0 件のときに今日から先に見せる日数（SPEC A3） */
const EMPTY_RANGE_AFTER = 52;
/** 「2026 Q4」（11px）が欠けずに入る幅 */
const QUARTER_LABEL_MIN_WIDTH = 60;

export interface ThemeRow {
  kind: 'theme';
  key: string;
  top: number;
  height: number;
  theme: Theme;
  tasks: Task[];
  /** 配下タスクの min(start)〜max(end)。タスクが無ければ null */
  span: { start: number; end: number } | null;
}

export interface TaskRow {
  kind: 'task';
  key: string;
  top: number;
  height: number;
  theme: Theme;
  task: Task;
}

export interface AddRow {
  kind: 'add';
  key: string;
  top: number;
  height: number;
  theme: Theme;
}

export type Row = ThemeRow | TaskRow | AddRow;

const byOrder = (a: { order: number }, b: { order: number }) => a.order - b.order;

/** 表示順の行。閉じたテーマは配下タスクと「タスクを追加」行を出さない */
export function buildRows(themes: readonly Theme[], tasks: readonly Task[]): Row[] {
  const rows: Row[] = [];
  let y = 0;
  for (const theme of [...themes].sort(byOrder)) {
    const own = tasks.filter((t) => t.themeId === theme.id).sort(byOrder);
    const span = own.length
      ? {
          start: Math.min(...own.map((t) => toDayNumber(t.start))),
          end: Math.max(...own.map((t) => toDayNumber(t.end))),
        }
      : null;
    rows.push({
      kind: 'theme',
      key: theme.id,
      top: y,
      height: ROW_HEIGHT.theme,
      theme,
      tasks: own,
      span,
    });
    y += ROW_HEIGHT.theme;
    if (theme.collapsed) continue;
    for (const task of own) {
      rows.push({ kind: 'task', key: task.id, top: y, height: ROW_HEIGHT.task, theme, task });
      y += ROW_HEIGHT.task;
    }
    rows.push({ kind: 'add', key: `add:${theme.id}`, top: y, height: ROW_HEIGHT.add, theme });
    y += ROW_HEIGHT.add;
  }
  return rows;
}

export function rowsHeight(rows: readonly Row[]): number {
  const last = rows[rows.length - 1];
  return last ? last.top + last.height : 0;
}

/** 直前の月曜（当日が月曜ならその日） */
export function startOfWeek(day: number): number {
  return day - ((dayOfWeek(day) + 6) % 7);
}

/**
 * 表示範囲（両端含む）。開始 = min(全タスクの start, 今日) − 14 日を直前の月曜に丸めた日、
 * 終了 = max(全タスクの end, 今日) + 28 日（SPEC 6 章）。
 * タスクが 0 件のときは今日 −14 日（直前の月曜に丸める）〜今日 +52 日（SPEC A3、DECISIONS.md）
 */
export function visibleRange(
  tasks: readonly Task[],
  today: number,
): { start: number; end: number } {
  if (tasks.length === 0) return { start: startOfWeek(today - 14), end: today + EMPTY_RANGE_AFTER };
  let min = today;
  let max = today;
  for (const t of tasks) {
    min = Math.min(min, toDayNumber(t.start));
    max = Math.max(max, toDayNumber(t.end));
  }
  return extendRange({ start: min, end: min }, min, max);
}

/**
 * 範囲を start〜end（通し日数）が入るよう広げる。余白は visibleRange と同じ（前 14 日を月曜に丸め、後 28 日）。
 * バーのドラッグ中、範囲の外へ動かした分だけタイムラインを広げるのに使う
 */
export function extendRange(
  range: { start: number; end: number },
  start: number,
  end: number,
): { start: number; end: number } {
  return {
    start: Math.min(range.start, startOfWeek(start - 14)),
    end: Math.max(range.end, end + 28),
  };
}

/** 範囲開始からの日数 → x（整数 px） */
export function dayToX(day: number, rangeStart: number, ppd: number): number {
  return Math.round((day - rangeStart) * ppd);
}

/** 期間（両端含む）のバーの x と幅 */
export function barGeometry(
  start: number,
  end: number,
  rangeStart: number,
  ppd: number,
): { x: number; width: number } {
  const x = dayToX(start, rangeStart, ppd);
  return { x, width: dayToX(end + 1, rangeStart, ppd) - x };
}

/** 日の中央の x（マイルストーン・今日線） */
export function dayCenterX(day: number, rangeStart: number, ppd: number): number {
  return Math.round((day - rangeStart + 0.5) * ppd);
}

export interface ScaleCell {
  key: string;
  left: number;
  width: number;
  label: string;
  weekend?: boolean;
}

export interface TimeScale {
  width: number;
  /** 上段（月） */
  months: ScaleCell[];
  /** 下段 */
  ticks: ScaleCell[];
  /** 縦グリッド。key は日付なので、ズームを変えても同じ線が同じ要素のまま動く */
  gridLines: Array<{ key: string; left: number }>;
  /** 週末の網掛け（土日の 2 日分） */
  weekends: Array<{ key: string; left: number; width: number }>;
}

export function buildTimeScale(range: { start: number; end: number }, zoom: Zoom): TimeScale {
  const ppd = PX_PER_DAY[zoom];
  const x = (day: number) => dayToX(day, range.start, ppd);
  const months: ScaleCell[] = [];
  const ticks: ScaleCell[] = [];
  const gridLines: TimeScale['gridLines'] = [];
  const weekends: TimeScale['weekends'] = [];

  // 上段: 月ごと。日・週・月では幅 90px 以下なら「10月」、四半期は常に「10月」
  let [y, m] = civilFromDays(range.start);
  for (;;) {
    const first = daysFromCivil(y, m, 1);
    if (first > range.end) break;
    const a = Math.max(first, range.start);
    const b = Math.min(daysFromCivil(y, m, daysInMonth(y, m)), range.end);
    const left = x(a);
    const width = x(b + 1) - left;
    const full = zoom !== 'quarter' && width > 90;
    months.push({ key: `${y}-${m}`, left, width, label: full ? `${y}年${m}月` : `${m}月` });
    if (zoom === 'quarter' && first >= range.start)
      gridLines.push({ key: String(first), left: x(first) });
    [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1];
  }

  // 下段と縦グリッド・週末
  for (let day = range.start; day <= range.end; day++) {
    const dow = dayOfWeek(day);
    const [, mo, d] = civilFromDays(day);
    if (zoom === 'day') {
      ticks.push({
        key: String(day),
        left: x(day),
        width: x(day + 1) - x(day),
        label: String(d),
        weekend: dow === 0 || dow === 6,
      });
    } else if (dow === 1 && (zoom === 'week' || zoom === 'month')) {
      ticks.push({
        key: String(day),
        left: x(day),
        width: x(day + 7) - x(day),
        label: zoom === 'week' ? `${mo}/${d}` : String(d),
      });
    }
    if (zoom !== 'quarter' && dow === 1) gridLines.push({ key: String(day), left: x(day) });
    if ((zoom === 'day' || zoom === 'week') && dow === 6) {
      weekends.push({ key: String(day), left: x(day), width: x(day + 2) - x(day) });
    }
  }

  // 四半期: 下段は四半期ごとの「2026 Q4」
  if (zoom === 'quarter') {
    let [qy, qm] = civilFromDays(range.start);
    qm = qm - ((qm - 1) % 3);
    for (;;) {
      const first = daysFromCivil(qy, qm, 1);
      if (first > range.end) break;
      const [ny, nm] = qm >= 10 ? [qy + 1, 1] : [qy, qm + 3];
      const a = Math.max(first, range.start);
      const b = Math.min(daysFromCivil(ny, nm, 1) - 1, range.end);
      const width = x(b + 1) - x(a);
      ticks.push({
        key: `${qy}Q${(qm + 2) / 3}`,
        left: x(a),
        width,
        // 範囲の端で欠けた四半期は、途中で切れた年が別の年に読めるので出さない
        label: width >= QUARTER_LABEL_MIN_WIDTH ? `${qy} Q${(qm + 2) / 3}` : '',
      });
      [qy, qm] = [ny, nm];
    }
  }

  return { width: x(range.end + 1), months, ticks, gridLines, weekends };
}
