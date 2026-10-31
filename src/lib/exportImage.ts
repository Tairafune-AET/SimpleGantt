import type { Task, Theme, Zoom } from '../model/types';
import { buildRows, type Row, type TaskRow, type ThemeRow } from './layout';

// PNG エクスポート（SPEC A5）の計算。DOM を触らない純粋関数だけを置く（main プロセスからも使う）。

/** 画像の行の高さ（デザイン案「エクスポート（PNG）」） */
export const EXPORT_ROW_HEIGHT = { theme: 36, task: 32 } as const;

export const ZOOM_LABEL: Record<Zoom, string> = {
  day: '日表示',
  week: '週表示',
  month: '月表示',
  quarter: '四半期表示',
};

/** Chromium のキャンバスの上限（一辺・総画素） */
export const CANVAS_LIMIT = { side: 16_384, area: 268_435_456 } as const;

/**
 * 書き出す期間（両端含む、通し日数）。タイムラインのスクロール位置と表示幅から、左端の日〜右端の日。
 * 端が日の途中ならその日も含める。内容が表示幅より狭いときは範囲全体
 */
export function exportDays(
  range: { start: number; end: number },
  ppd: number,
  scrollLeft: number,
  clientWidth: number,
): { start: number; end: number } {
  const last = range.end - range.start;
  const a = Math.min(last, Math.max(0, Math.floor(scrollLeft / ppd)));
  const b = Math.min(last, Math.max(a, Math.ceil((scrollLeft + clientWidth) / ppd) - 1));
  return { start: range.start + a, end: range.start + b };
}

export type ExportRow = ThemeRow | TaskRow;

/** 画像の行。展開中の行をすべて（画面外も）。閉じたテーマはテーマ行だけ。「タスクを追加」行は出さない */
export function exportRows(themes: readonly Theme[], tasks: readonly Task[]): ExportRow[] {
  const out: ExportRow[] = [];
  let y = 0;
  for (const row of buildRows(themes, tasks) as Row[]) {
    if (row.kind === 'add') continue;
    const height = EXPORT_ROW_HEIGHT[row.kind];
    out.push({ ...row, top: y, height });
    y += height;
  }
  return out;
}

/** 2 倍で収まれば 2、だめなら 1、それでも超えるなら null（書き出さない） */
export function fitPixelRatio(width: number, height: number): 2 | 1 | null {
  for (const r of [2, 1] as const) {
    const w = Math.ceil(width * r);
    const h = Math.ceil(height * r);
    if (w <= CANVAS_LIMIT.side && h <= CANVAS_LIMIT.side && w * h <= CANVAS_LIMIT.area) return r;
  }
  return null;
}

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const MAX_NAME = 120;

/**
 * Windows で使えるファイル名にする（SPEC A5）。\ / : * ? " < > | と制御文字を _ に、
 * 末尾のピリオドと空白を除き、予約名（CON など）は先頭に _ を付け、全体を 120 文字以内に切る
 */
export function safeFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  let s = name.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '_');
  s = Array.from(s).slice(0, MAX_NAME).join('');
  s = s.replace(/[. ]+$/, '');
  const stem = s.split('.')[0] ?? '';
  if (RESERVED.test(stem)) s = `_${s}`;
  s = Array.from(s)
    .slice(0, MAX_NAME)
    .join('')
    .replace(/[. ]+$/, '');
  return s || 'Research Gantt';
}

/** 既定のファイル名「＜ワークスペース名＞_＜開始 YYYY-MM-DD＞_＜終了 YYYY-MM-DD＞.png」 */
export function defaultFileName(workspace: string, start: string, end: string): string {
  const base = Array.from(safeFileName(`${workspace.trim() || 'Workspace'}_${start}_${end}`))
    .slice(0, MAX_NAME - 4)
    .join('')
    .replace(/[. ]+$/, '');
  return `${base || 'Research Gantt'}.png`;
}
