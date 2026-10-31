import { themeColorVars } from '../../lib/colors';
import { barGeometry, type ThemeRow } from '../../lib/layout';
import styles from './Timeline.module.css';

interface Props {
  row: ThemeRow;
  rangeStart: number;
  ppd: number;
  /** 配下のタスクを動かした直後で、期間の変化を滑らせる */
  animated: boolean;
}

/** テーマ行の期間（配下タスクの min(start)〜max(end)）。ラベルは置かない */
export function SummaryBar({ row, rangeStart, ppd, animated }: Props) {
  if (!row.span) return null;
  const { x, width } = barGeometry(row.span.start, row.span.end, rangeStart, ppd);
  return (
    <div
      aria-hidden="true"
      className={`${styles.summary} ${animated ? styles.anim : ''}`}
      style={{ left: x, width, top: row.top + 16, ...themeColorVars(row.theme.color) }}
    />
  );
}
