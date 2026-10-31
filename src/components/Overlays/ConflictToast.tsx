import { resolveConflictByOverwrite, resolveConflictByReload } from '../../lib/persistence';
import { useUiStore } from '../../store/useUiStore';
import { GlassButton } from '../glass/GlassButton';
import { GlassPanel } from '../glass/GlassPanel';
import styles from './Overlays.module.css';

/**
 * ファイルが外部で更新され、こちらにも未保存の変更があるとき（409 のときも）に尋ねる（SPEC 11 章）。
 * どちらかを選ぶまで自動保存は止める
 */
export function ConflictToast() {
  const conflict = useUiStore((s) => s.conflict);
  if (!conflict) return null;
  return (
    <GlassPanel
      strong
      role="alertdialog"
      aria-label="ファイルが外部で更新されました"
      data-keep-sheet=""
      className={`${styles.toast} anim-fade-in`}
    >
      <span className={styles.toastText}>ファイルが外部で更新されました</span>
      <GlassButton
        variant="accent"
        className={styles.toastButton}
        onClick={() => void resolveConflictByReload()}
      >
        再読込
      </GlassButton>
      <GlassButton className={styles.toastButton} onClick={() => void resolveConflictByOverwrite()}>
        自分の変更で上書き
      </GlassButton>
    </GlassPanel>
  );
}
