import type { SaveState } from '../../store/useGanttStore';
import styles from './SaveStatus.module.css';

interface Props {
  state: SaveState;
  error: string | null;
  onRetry: () => void;
}

export function SaveStatus({ state, error, onRetry }: Props) {
  if (state === 'error') {
    return (
      <button
        type="button"
        className={`${styles.status} ${styles.error}`}
        onClick={onRetry}
        title={error ? `${error}\nクリックで再送` : 'クリックで再送'}
      >
        <span className={`${styles.dot} ${styles.errorDot}`} aria-hidden="true" />
        保存エラー（再試行）
      </button>
    );
  }
  return (
    <span className={styles.status} role="status">
      {state === 'saving' ? (
        <>
          <span className={styles.ring} aria-hidden="true" />
          保存中…
        </>
      ) : (
        <>
          <span className={styles.dot} aria-hidden="true" />
          保存済み
        </>
      )}
    </span>
  );
}
