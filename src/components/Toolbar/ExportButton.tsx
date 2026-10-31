import { GlassButton } from '../glass/GlassButton';
import styles from './Toolbar.module.css';

interface Props {
  /** タスクが 0 件の間は使えない（SPEC A3） */
  canExport: boolean;
  exporting: boolean;
  onExport: () => void;
}

/** 「エクスポート」（SPEC A5）。書き出し中はスピナー付きの「エクスポート中…」にして押せなくする */
export function ExportButton({ canExport, exporting, onExport }: Props) {
  return (
    <GlassButton
      className={styles.exportButton}
      title="表示中の期間を画像（PNG）でエクスポート（Ctrl+Shift+E）"
      aria-keyshortcuts="Control+Shift+E"
      disabled={!canExport || exporting}
      aria-busy={exporting}
      onClick={onExport}
    >
      {exporting ? (
        <span className={styles.spinner} aria-hidden="true" />
      ) : (
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="2" y="3" width="14" height="11" rx="2.5" />
          <path d="m2.5 12 3.8-3.8a1 1 0 0 1 1.4 0L10 10.5l1.6-1.6a1 1 0 0 1 1.4 0L15.5 11.5" />
          <circle cx="12" cy="6.5" r="1.2" />
        </svg>
      )}
      {exporting ? 'エクスポート中…' : 'エクスポート'}
    </GlassButton>
  );
}
