import { useEffect, useRef, type MouseEvent } from 'react';
import { STATUS_LABEL, themeColorVars } from '../../lib/colors';
import type { TaskRow as TaskRowData } from '../../lib/layout';
import { clickTask, deleteFromRow } from '../../store/commands';
import { useUiStore } from '../../store/useUiStore';
import { Checkbox } from '../glass/Checkbox';
import { IconButton } from '../glass/IconButton';
import { StatusPill } from '../glass/StatusPill';
import { DateButton } from '../Calendar/DateButton';
import band from '../rowBand.module.css';
import { InlineName } from './InlineName';
import { TrashIcon } from './TrashIcon';
import styles from './Tree.module.css';

/** シングルとダブルを区別するための待ち時間（SPEC 7 章） */
const CLICK_DELAY_MS = 230;
/** ステータスメニューのおおよその高さ。画面下端に近ければピルの上に開く */
const MENU_HEIGHT = 190;

interface Props {
  row: TaskRowData;
  dimmed: boolean;
}

export function TaskRow({ row, dimmed }: Props) {
  const { task, theme } = row;
  const id = task.id;
  const name = task.name || '（無題）';
  const isMilestone = task.kind === 'milestone';
  const selected = useUiStore((s) => s.selection.includes(id));
  const editing = useUiStore((s) => s.editingId === id);
  const isNew = useUiStore((s) => s.newRowId === id);
  const { startEditing, openMenu } = useUiStore.getState();

  const clickTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(clickTimer.current), []);

  // クリック: 230ms 後に詳細シートを開閉。その間にダブルクリックが来たら取り消して名前変更
  const onNameClick = (e: MouseEvent<HTMLButtonElement>) => {
    clearTimeout(clickTimer.current);
    if (e.detail >= 2) {
      startEditing(id);
      return;
    }
    const mods = { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey };
    if (mods.ctrl || mods.shift || e.detail === 0) {
      clickTask(id, mods);
      return;
    }
    clickTimer.current = setTimeout(() => clickTask(id, mods), CLICK_DELAY_MS);
  };

  const onPillClick = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const below = r.bottom + 6;
    const y = below + MENU_HEIGHT > window.innerHeight ? r.top - MENU_HEIGHT + 4 : below;
    openMenu({ taskId: id, x: r.left, y });
  };

  return (
    <div
      className={[
        styles.row,
        styles.taskRow,
        band.band,
        band[task.status],
        selected && band.selected,
        selected && styles.selectedRow,
        dimmed && styles.dimmed,
        isNew && 'anim-row-in',
      ]
        .filter(Boolean)
        .join(' ')}
      style={themeColorVars(theme.color)}
      role="gridcell"
    >
      <span className={styles.indent} />
      <Checkbox
        aria-label={`${name} を選択`}
        checked={selected}
        onChange={() => useUiStore.getState().toggleSelect(id)}
      />
      <StatusPill
        status={task.status}
        aria-haspopup="menu"
        aria-label={`ステータス: ${STATUS_LABEL[task.status]}（クリックで変更）`}
        onClick={onPillClick}
      />
      {editing ? (
        <InlineName
          id={id}
          value={task.name}
          label="タスク名"
          placeholder={
            isMilestone ? 'マイルストーン名を入力して Enter' : 'タスク名を入力して Enter'
          }
          className={`${styles.nameInput}`}
        />
      ) : (
        <button
          data-keep-sheet=""
          data-row-focus=""
          type="button"
          className={`${styles.name} ${task.status === 'hold' ? styles.holdName : ''}`}
          title={`${name}\nクリックで詳細の開閉、ダブルクリックで名前を変更（Ctrl / Shift で複数選択）`}
          onClick={onNameClick}
        >
          {name}
        </button>
      )}
      <DateButton task={task} field="start" place="tree" label={`${name} の開始日`} />
      {isMilestone ? (
        <span className={`${styles.date} ${styles.dateNone}`}>—</span>
      ) : (
        <DateButton task={task} field="end" place="tree" label={`${name} の終了日`} />
      )}
      <IconButton
        className={styles.trash}
        aria-label={`${name} を削除`}
        title="削除（Delete）"
        onClick={() => deleteFromRow(id)}
      >
        <TrashIcon />
      </IconButton>
    </div>
  );
}
