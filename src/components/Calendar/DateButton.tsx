import { useCallback, useEffect, useRef } from 'react';
import type { CalendarField, Span } from '../../lib/calendar';
import { formatMonthDay, fromDayNumber, toDayNumber } from '../../lib/date';
import type { Task } from '../../model/types';
import { setDates } from '../../store/commands';
import { useUiStore, type CalendarState } from '../../store/useUiStore';
import { CalendarPopover } from './CalendarPopover';
import styles from './Calendar.module.css';

interface Props {
  task: Task;
  field: CalendarField;
  /** tree: ツリーの 58 × 26 のセル、sheet: 詳細シートの高さ 36 の欄（アイコン付き） */
  place: CalendarState['place'];
  label: string;
  className?: string;
  /** マイルストーンの終了欄など。「—」を出して押せなくする */
  disabled?: boolean;
}

/**
 * 開始日・終了日のボタン（SPEC A4）。押すとカレンダーが開き、同じボタンをもう一度押すと閉じる。
 * 日のクリック・両端のドラッグで決めたら確定して閉じ、Undo 1 ステップ
 */
export function DateButton({ task, field, place, label, className, disabled }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const { id } = task;
  const open = useUiStore(
    (s) => s.calendar?.taskId === id && s.calendar.field === field && s.calendar.place === place,
  );
  const value = field === 'start' ? task.start : task.end;
  const shown = disabled ? '—' : formatMonthDay(value);

  const close = useCallback((restoreFocus: boolean) => {
    useUiStore.getState().closeCalendar();
    if (restoreFocus) ref.current?.focus();
  }, []);

  // 行が仮想化で外れた・シートが閉じたなど、ボタンごと消えたらカレンダーも閉じる
  useEffect(() => {
    if (!open) return;
    return () => {
      const cur = useUiStore.getState().calendar;
      if (cur?.taskId === id && cur.field === field && cur.place === place) {
        useUiStore.getState().closeCalendar();
      }
    };
  }, [open, id, field, place]);

  const start = toDayNumber(task.start);
  const end = toDayNumber(task.end);
  const onCommit = (next: Span) => {
    if (next.start !== start || next.end !== end) {
      setDates([{ id, start: fromDayNumber(next.start), end: fromDayNumber(next.end) }]);
    }
    close(true);
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={[
          place === 'tree' ? styles.treeCell : styles.field,
          open && styles.open,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label={disabled ? label : `${label} ${shown}（クリックでカレンダー）`}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => useUiStore.getState().toggleCalendar({ taskId: id, field, place })}
      >
        <span>{shown}</span>
        {place === 'sheet' && <CalendarIcon />}
      </button>
      {open && ref.current && (
        <CalendarPopover
          anchor={ref.current}
          field={field}
          milestone={task.kind === 'milestone'}
          span={{ start, end }}
          onCommit={onCommit}
          onClose={close}
        />
      )}
    </>
  );
}

function CalendarIcon() {
  return (
    <svg
      className={styles.fieldIcon}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <rect x="2" y="3" width="12" height="11" rx="2" />
      <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" />
    </svg>
  );
}
