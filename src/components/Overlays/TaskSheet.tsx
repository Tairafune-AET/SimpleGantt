import { useEffect, useRef } from 'react';
import { STATUS_LABEL, STATUS_ORDER, themeColorVars } from '../../lib/colors';
import { useCommitField } from '../../hooks/useCommitField';
import { spanDays } from '../../lib/date';
import { KEEP_SHEET_ATTR } from '../../lib/domAttrs';
import type { Task } from '../../model/types';
import { deleteTasks, setStatus } from '../../store/commands';
import { useGanttStore } from '../../store/useGanttStore';
import { useUiStore } from '../../store/useUiStore';
import { DateButton } from '../Calendar/DateButton';
import { GlassPanel } from '../glass/GlassPanel';
import { IconButton } from '../glass/IconButton';
import styles from './Overlays.module.css';

/**
 * 詳細シート（SPEC 7 章）。変更は即時反映で、保存ボタンはない。
 * key にタスク ID を渡して開くので、別のタスクに切り替えると編集中の文字列も入れ替わる
 */
export function TaskSheet() {
  const sheetId = useUiStore((s) => s.sheetId);
  const task = useGanttStore((s) => s.doc?.tasks.find((t) => t.id === sheetId));
  const theme = useGanttStore((s) => s.doc?.themes.find((th) => th.id === task?.themeId));
  if (!task || !theme) return null;
  return <SheetBody key={task.id} task={task} themeName={theme.name} themeColor={theme.color} />;
}

interface BodyProps {
  task: Task;
  themeName: string;
  themeColor: Parameters<typeof themeColorVars>[0];
}

function SheetBody({ task, themeName, themeColor }: BodyProps) {
  const isMilestone = task.kind === 'milestone';
  const close = () => useUiStore.getState().closeSheet();
  const ref = useRef<HTMLDivElement>(null);

  // シートの外（チャート・ツリー・ツールバーなど）を押したら閉じる（ユーザー指定、DECISIONS.md）。
  // 編集中の欄があれば、先にフォーカスを外して確定させてから閉じる
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      const sheet = ref.current;
      if (!sheet || !target || sheet.contains(target)) return;
      if (target.closest(`[${KEEP_SHEET_ATTR}]`)) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && sheet.contains(active)) active.blur();
      useUiStore.getState().closeSheet();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, []);

  const name = useCommitField({
    value: task.name,
    // 空のまま確定したら元の名前に戻す（renameTask が空を無視する）
    onCommit: (text) => useGanttStore.getState().renameTask(task.id, text),
  });

  const notes = useCommitField({
    value: task.notes ?? '',
    multiline: true,
    onCommit: (text) => useGanttStore.getState().setNotes(task.id, text),
  });

  return (
    <GlassPanel
      ref={ref}
      as="aside"
      strong
      aria-label="タスクの詳細"
      className={`${styles.sheet} anim-sheet-in`}
      style={themeColorVars(themeColor)}
    >
      <div className={styles.sheetHead}>
        <span className={styles.sheetDot} aria-hidden="true" />
        <span className={styles.sheetTheme} title={themeName}>
          {themeName || '新しいテーマ'}
        </span>
        <IconButton className={styles.close} aria-label="詳細を閉じる" onClick={close}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M3 3l8 8M11 3l-8 8" />
          </svg>
        </IconButton>
      </div>

      <label className={styles.field}>
        {/* マイルストーンは「マイルストーン名」（ユーザー指定、DECISIONS.md） */}
        <span className={styles.fieldLabel}>
          {task.kind === 'milestone' ? 'マイルストーン名' : 'タスク名'}
        </span>
        <input
          {...name.inputProps}
          className={`in ${styles.sheetInput} ${styles.sheetName}`}
          spellCheck={false}
          autoComplete="off"
        />
      </label>

      {/* 開始・終了はカレンダー（SPEC A4）。日数は開始・終了から求めて表示するだけ（DECISIONS.md） */}
      <div className={styles.dateGrid}>
        <div className={styles.field}>
          <span className={styles.fieldLabel}>開始</span>
          <DateButton task={task} field="start" place="sheet" label="開始日" />
        </div>
        <div className={styles.field}>
          <span className={styles.fieldLabel}>終了</span>
          <DateButton task={task} field="end" place="sheet" label="終了日" disabled={isMilestone} />
        </div>
        <div className={styles.field}>
          <span className={styles.fieldLabel}>日数</span>
          <output className={styles.days} aria-label="日数">
            {isMilestone ? '—' : `${spanDays(task.start, task.end)} 日`}
          </output>
        </div>
      </div>

      <div className={styles.field}>
        <span className={styles.fieldLabel}>ステータス</span>
        <div role="group" aria-label="ステータス" className={styles.segments}>
          {STATUS_ORDER.map((st) => (
            <button
              key={st}
              type="button"
              className={styles.segment}
              aria-pressed={task.status === st}
              onClick={() => setStatus([task.id], st)}
            >
              {STATUS_LABEL[st]}
            </button>
          ))}
        </div>
      </div>

      <label className={`${styles.field} ${styles.notesField}`}>
        <span className={styles.fieldLabel}>メモ（Markdown）</span>
        <textarea
          {...notes.inputProps}
          className={`in ${styles.notes}`}
          placeholder="DOI、CST プロジェクトのパス、検討メモなど"
        />
      </label>

      <button type="button" className={styles.dangerButton} onClick={() => deleteTasks([task.id])}>
        このタスクを削除
      </button>
    </GlassPanel>
  );
}
