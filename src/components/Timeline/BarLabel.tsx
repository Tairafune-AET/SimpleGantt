import type { Task } from '../../model/types';
import { clickTask } from '../../store/commands';
import styles from './Timeline.module.css';

interface Props {
  task: Task;
  left: number;
  top: number;
  animated: boolean;
  dimmed: boolean;
}

/**
 * バー横の名前。完了は先頭に緑丸の白チェック、保留は後ろに「保留」チップ。
 * クリックはバーのクリックと同じ（詳細シートの開閉、Ctrl / Shift で選択。ユーザー指定、DECISIONS.md）
 */
export function BarLabel({ task, left, top, animated, dimmed }: Props) {
  const hold = task.status === 'hold';
  const classes = [
    styles.label,
    hold && styles.labelHold,
    animated && styles.anim,
    dimmed && styles.dimmed,
  ];
  return (
    <div
      className={classes.filter(Boolean).join(' ')}
      style={{ left, top }}
      data-no-pan=""
      data-keep-sheet=""
      title="クリックで詳細の開閉（Ctrl / Shift で複数選択）"
      onClick={(e) => clickTask(task.id, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey })}
    >
      {task.status === 'done' && (
        <svg className={styles.doneMark} width="16" height="16" viewBox="0 0 16 16" role="img">
          <title>完了</title>
          <circle className={styles.doneMarkCircle} cx="8" cy="8" r="8" />
          <path
            className={styles.doneMarkCheck}
            d="M4.6 8.3 7 10.6l4.4-4.9"
            fill="none"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <span className={styles.labelName}>{task.name || '（無題）'}</span>
      {hold && <span className={styles.holdChip}>保留</span>}
    </div>
  );
}
