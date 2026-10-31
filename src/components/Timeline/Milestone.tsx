import { STATUS_LABEL, themeColorVars } from '../../lib/colors';
import { formatMonthDay, toDayNumber } from '../../lib/date';
import { dayCenterX } from '../../lib/layout';
import { draggedDates, snapDays } from '../../hooks/useBarDrag';
import type { BarProps } from './Bar';
import { BarLabel } from './BarLabel';
import { DragTip } from './DragTip';
import styles from './Timeline.module.css';

/** 名前の位置（ひし形の中心から）。選択中の枠（2px・オフセット 2px）に重ならないよう SPEC の 14 から広げた（ユーザー指定） */
export const MILESTONE_LABEL_OFFSET = 20;

/** 日の中央のひし形と、その右の名前。移動のみ */
export function Milestone({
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
  let cx = dayCenterX(toDayNumber(task.start), rangeStart, ppd);
  let tip: string | null = null;
  const dragging = drag !== null && drag.ids.includes(task.id);
  if (dragging) {
    cx = Math.round(cx + drag.dx);
    if (drag.id === task.id) {
      tip = formatMonthDay(draggedDates(task, 'move', snapDays(task, 'move', drag.dx, ppd)).start);
    }
  }
  const motion = dragging ? styles.dragging : animated ? styles.anim : undefined;
  return (
    <>
      <div
        className={[
          styles.milestone,
          styles[task.status],
          motion,
          selected && styles.selectedBar,
          dimmed && styles.dimmed,
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label={`${task.name}、${formatMonthDay(task.start)}、${STATUS_LABEL[task.status]}。ドラッグで移動`}
        style={{ left: cx - 8, top: row.top + 9, ...themeColorVars(theme.color) }}
        data-no-pan=""
        data-keep-sheet=""
        onPointerDown={(e) => handlers.onPointerDown(task, e)}
        onPointerMove={handlers.onPointerMove}
        onPointerUp={handlers.onPointerUp}
        onPointerCancel={handlers.onPointerCancel}
      />
      <BarLabel
        task={task}
        left={cx + MILESTONE_LABEL_OFFSET}
        top={row.top + 8}
        animated={animated && !dragging}
        dimmed={dimmed}
      />
      {tip && <DragTip text={tip} left={cx - 20} top={row.top - 20} />}
    </>
  );
}
