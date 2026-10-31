import { Checkbox } from '../glass/Checkbox';
import styles from './TreeHeader.module.css';

interface Props {
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: () => void;
}

export function TreeHeader({ allChecked, someChecked, onToggleAll }: Props) {
  return (
    <div className={styles.header}>
      <span className={styles.indent} />
      <Checkbox
        className={styles.check}
        aria-label="すべてのタスクを選択"
        checked={allChecked}
        indeterminate={someChecked && !allChecked}
        onChange={onToggleAll}
      />
      <span className={styles.status} />
      <span className={styles.name}>テーマ / タスク</span>
      <span className={styles.date}>開始</span>
      <span className={styles.date}>終了</span>
      <span className={styles.delete} />
    </div>
  );
}
