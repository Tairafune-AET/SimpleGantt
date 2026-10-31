import type { Theme } from '../../model/types';
import { addTaskTo } from '../../store/commands';
import { useUiStore } from '../../store/useUiStore';
import { IconButton } from '../glass/IconButton';
import styles from './Tree.module.css';

interface Props {
  theme: Theme;
}

/** 各テーマの末尾に常に置く。押すとそのテーマの末尾に新規タスク（またはマイルストーン）を作り、名前欄を編集状態で開く */
export function AddTaskRow({ theme }: Props) {
  // ツールバーの切替に合わせて、タスクかマイルストーンを作る
  const what = useUiStore((s) => (s.addKind === 'milestone' ? 'マイルストーン' : 'タスク'));
  return (
    <div className={styles.addRow} role="gridcell">
      <IconButton
        data-row-focus=""
        className={styles.addButton}
        aria-label={`${theme.name || '新しいテーマ'} に${what}を追加`}
        onClick={() => addTaskTo(theme.id)}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M6 2v8M2 6h8" />
        </svg>
        {what}を追加
      </IconButton>
    </div>
  );
}
