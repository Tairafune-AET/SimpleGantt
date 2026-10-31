import { STATUS_LABEL, themeColorVars } from '../../lib/colors';
import { formatMonthDay, spanDays, toDayNumber } from '../../lib/date';
import { barGeometry, type TaskRow } from '../../lib/layout';
import {
  draggedDates,
  snapDays,
  type BarDragHandlers,
  type DragState,
} from '../../hooks/useBarDrag';
import { BarLabel } from './BarLabel';
import { DragTip } from './DragTip';
import styles from './Timeline.module.css';

export interface BarProps {
  row: TaskRow;
  rangeStart: number;
  ppd: number;
  drag: DragState | null;
  handlers: BarDragHandlers;
  selected: boolean;
  /** 操作した直後で、確定した位置へ滑らせる */
  animated: boolean;
  dimmed: boolean;
}

/** 期間のバー（行上端から 6）と、その右 10px の名前。両端（外側 3px を含む幅 12px）で伸縮 */
export function Bar({
  row,
  rangeStart,
  ppd,
  drag,
  handlers,
  selected,
  animated,
  dimmed,
}: BarProps) {
  const { task, theme } = row;
  const base = barGeometry(toDayNumber(task.start), toDayNumber(task.end), rangeStart, ppd);
  let { x, width } = base;
  let tip: string | null = null;

  const dragging = drag !== null && drag.ids.includes(task.id);
  if (dragging) {
    // ドラッグ中は生の移動量でカーソルに遅れなく追従し、チップには吸着後の日付を出す
    if (drag.edge === 'l') {
      const d = Math.min(drag.dx, width - ppd);
      x += d;
      width -= d;
    } else if (drag.edge === 'r') {
      width = Math.max(ppd, width + drag.dx);
    } else {
      x += drag.dx;
    }
    x = Math.round(x);
    width = Math.round(width);
    if (drag.id === task.id) {
      const d = draggedDates(task, drag.edge, snapDays(task, drag.edge, drag.dx, ppd));
      tip = `${formatMonthDay(d.start)} → ${formatMonthDay(d.end)}・${spanDays(d.start, d.end)}日`;
    }
  }

  const motion = dragging ? styles.dragging : animated ? styles.anim : undefined;
  const classes = [
    styles.bar,
    styles[task.status],
    motion,
    selected && styles.selectedBar,
    dimmed && styles.dimmed,
  ];
  return (
    <>
      <div
        className={classes.filter(Boolean).join(' ')}
        aria-label={`${task.name}、${formatMonthDay(task.start)} から ${formatMonthDay(task.end)}、${STATUS_LABEL[task.status]}。ドラッグで移動、端をドラッグで期間変更`}
        style={{ left: x, width, top: row.top + 6, ...themeColorVars(theme.color) }}
        data-no-pan=""
        data-keep-sheet=""
        onPointerDown={(e) => handlers.onPointerDown(task, e)}
        onPointerMove={handlers.onPointerMove}
        onPointerUp={handlers.onPointerUp}
        onPointerCancel={handlers.onPointerCancel}
      >
        <span data-edge="l" className={`${styles.edge} ${styles.edgeLeft}`}>
          <span data-edge="l" className={styles.grip} />
        </span>
        <span data-edge="r" className={`${styles.edge} ${styles.edgeRight}`}>
          <span data-edge="r" className={styles.grip} />
        </span>
      </div>
      <BarLabel
        task={task}
        left={x + width + 10}
        top={row.top + 8}
        animated={animated && !dragging}
        dimmed={dimmed}
      />
      {tip && <DragTip text={tip} left={x} top={row.top - 20} />}
    </>
  );
}
