import { STATUS_LABEL, STATUS_ORDER } from '../../lib/colors';
import { deleteTasks, setStatus } from '../../store/commands';
import { useUiStore } from '../../store/useUiStore';
import { GlassPanel } from '../glass/GlassPanel';
import { IconButton } from '../glass/IconButton';
import styles from './Overlays.module.css';

/** 2 件以上選択すると画面下中央に出る一括操作（SPEC 7 章） */
export function BulkBar() {
  const selection = useUiStore((s) => s.selection);
  if (selection.length < 2) return null;
  return (
    <GlassPanel
      strong
      role="toolbar"
      data-keep-sheet=""
      aria-label="選択中のタスクの一括操作"
      className={`${styles.bulk} anim-bulk-in`}
    >
      <span className={styles.bulkCount}>{selection.length} 件を選択中</span>
      <span className={styles.divider} aria-hidden="true" />
      {STATUS_ORDER.map((st) => (
        <button
          key={st}
          type="button"
          className={`${styles.bulkStatus} ${styles[`pill-${st}`]}`}
          onClick={() => setStatus([...selection], st)}
        >
          {STATUS_LABEL[st]}
        </button>
      ))}
      <span className={styles.divider} aria-hidden="true" />
      <button
        type="button"
        className={`${styles.dangerButton} ${styles.bulkDelete}`}
        onClick={() => deleteTasks([...selection])}
      >
        削除
      </button>
      <IconButton
        className={styles.iconClose}
        aria-label="選択を解除"
        onClick={() => useUiStore.getState().clearSelection()}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 14 14"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M3 3l8 8M11 3l-8 8" />
        </svg>
      </IconButton>
    </GlassPanel>
  );
}
