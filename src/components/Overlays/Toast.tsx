import { undo } from '../../store/commands';
import { useUiStore } from '../../store/useUiStore';
import { GlassButton } from '../glass/GlassButton';
import { GlassPanel } from '../glass/GlassPanel';
import styles from './Overlays.module.css';

/**
 * 左下のトースト（7 秒）。削除の直後は「元に戻す」（直前の Undo と同じ、SPEC 7 章）、
 * エクスポートの保存後は緑丸と「フォルダを開く」（SPEC A5）
 */
export function Toast() {
  const toast = useUiStore((s) => s.toast);
  if (!toast) return null;
  const { action } = toast;
  return (
    <GlassPanel
      key={toast.key}
      strong
      role="status"
      data-keep-sheet=""
      aria-live="polite"
      className={`${styles.toast} anim-fade-in`}
    >
      {action.kind === 'reveal' && (
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          role="img"
          aria-label="完了"
          className={styles.toastIcon}
        >
          <circle cx="8" cy="8" r="8" className={styles.toastIconCircle} />
          <path
            d="M4.6 8.3 7 10.6l4.4-4.9"
            fill="none"
            className={styles.toastIconCheck}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <span className={styles.toastText} title={toast.text}>
        {toast.text}
      </span>
      {action.kind === 'undo' && (
        <GlassButton variant="accent" className={styles.toastButton} onClick={undo}>
          元に戻す
        </GlassButton>
      )}
      {action.kind === 'reveal' && (
        <GlassButton
          variant="accent"
          className={styles.toastButton}
          onClick={() => void window.gantt?.showInFolder(action.path)}
        >
          フォルダを開く
        </GlassButton>
      )}
    </GlassPanel>
  );
}
