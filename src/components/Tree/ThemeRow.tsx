import { themeColorVars } from '../../lib/colors';
import type { ThemeRow as ThemeRowData } from '../../lib/layout';
import { deleteTheme } from '../../store/commands';
import { groupCheck } from '../../store/selection';
import { useUiStore } from '../../store/useUiStore';
import { Checkbox } from '../glass/Checkbox';
import { IconButton } from '../glass/IconButton';
import { InlineName } from './InlineName';
import { TrashIcon } from './TrashIcon';
import styles from './Tree.module.css';

interface Props {
  row: ThemeRowData;
  onToggleCollapse: (themeId: string, collapsed: boolean) => void;
}

export function ThemeRow({ row, onToggleCollapse }: Props) {
  const { theme, tasks } = row;
  const expanded = !theme.collapsed;
  const name = theme.name || '新しいテーマ';
  const ids = tasks.map((t) => t.id);
  const check = useUiStore((s) => groupCheck(s.selection, ids));
  const editing = useUiStore((s) => s.editingId === theme.id);
  const isNew = useUiStore((s) => s.newRowId === theme.id);

  return (
    <div
      className={[styles.row, styles.themeRow, expanded && styles.expanded, isNew && 'anim-row-in']
        .filter(Boolean)
        .join(' ')}
      style={themeColorVars(theme.color)}
      role="gridcell"
    >
      <IconButton
        className={styles.chevron}
        aria-label={expanded ? `${name} を折りたたむ` : `${name} を展開`}
        aria-expanded={expanded}
        onClick={() => onToggleCollapse(theme.id, expanded)}
      >
        <svg
          className={styles.chevronIcon}
          width="12"
          height="12"
          viewBox="0 0 12 12"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M4 2.5 7.5 6 4 9.5" />
        </svg>
      </IconButton>
      <Checkbox
        aria-label={`${name} のタスクをすべて選択`}
        checked={check === 'all'}
        indeterminate={check === 'some'}
        disabled={ids.length === 0}
        onChange={() => useUiStore.getState().toggleGroup(ids)}
      />
      <span className={styles.themeDot} aria-hidden="true" />
      {editing ? (
        <InlineName
          id={theme.id}
          value={theme.name}
          label="テーマ名"
          placeholder="テーマ名を入力して Enter"
          className={`${styles.nameInput} ${styles.themeNameInput}`}
        />
      ) : (
        <button
          data-row-focus=""
          type="button"
          className={`${styles.name} ${styles.themeName}`}
          title={`${name}\nダブルクリックで名前を変更`}
          onDoubleClick={() => useUiStore.getState().startEditing(theme.id)}
        >
          {name}
        </button>
      )}
      <span className={styles.count}>{tasks.length} 件</span>
      <IconButton
        className={styles.trash}
        aria-label={`テーマ ${name} を削除`}
        title="テーマを削除"
        onClick={() => deleteTheme(theme.id)}
      >
        <TrashIcon />
      </IconButton>
    </div>
  );
}
