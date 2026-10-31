import { GlassButton } from '../glass/GlassButton';
import { GlassPanel } from '../glass/GlassPanel';
import styles from './EmptyState.module.css';

interface Props {
  onCreateTheme: () => void;
}

/** テーマが 0 件のときに左ペインの中央に出すカード（SPEC A3「空の状態の表示」） */
export function EmptyState({ onCreateTheme }: Props) {
  return (
    <GlassPanel strong className={styles.card} role="note" aria-label="はじめに">
      <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">
        <rect className={styles.glyph1} x="10" y="15" width="32" height="10" rx="5" />
        <rect className={styles.glyph2} x="22" y="27" width="32" height="10" rx="5" />
        <rect className={styles.glyph3} x="14" y="39" width="22" height="10" rx="5" />
      </svg>
      <span className={styles.title}>まだ研究テーマがありません</span>
      <span className={styles.body}>
        テーマを作り、その下にタスクを追加していきます。
        <br />
        ワークスペース名は左上をクリックして変更できます。
      </span>
      <GlassButton variant="accent" className={styles.button} onClick={onCreateTheme}>
        ＋ 最初のテーマを作成
      </GlassButton>
    </GlassPanel>
  );
}
