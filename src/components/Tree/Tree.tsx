import { useMemo, type KeyboardEvent, type ReactNode, type Ref, type UIEvent } from 'react';
import type { Row } from '../../lib/layout';
import type { Task } from '../../model/types';
import { groupCheck } from '../../store/selection';
import { useUiStore } from '../../store/useUiStore';
import { AddTaskRow } from './AddTaskRow';
import { TaskRow } from './TaskRow';
import { ThemeRow } from './ThemeRow';
import { TreeHeader } from './TreeHeader';
import styles from './Tree.module.css';

interface Props {
  rows: readonly Row[];
  /** 実際に描く行（200 行を超えると見えている範囲の前後だけ。useRowWindow） */
  windowRows: readonly Row[];
  bodyHeight: number;
  scrollRef: Ref<HTMLDivElement>;
  onScroll: (e: UIEvent<HTMLDivElement>) => void;
  /** タイムラインの横スクロールバーの太さ。その分だけ下に余白を足して縦スクロールの量を揃える */
  extraBottom: number;
  onToggleCollapse: (themeId: string, collapsed: boolean) => void;
  /** 検索で一致したか。null なら絞り込みなし */
  matcher: ((task: Task) => boolean) | null;
  /** 読込エラーなど、行の代わりに出すもの */
  notice?: ReactNode;
}

export function Tree({
  rows,
  windowRows,
  bodyHeight,
  scrollRef,
  onScroll,
  extraBottom,
  onToggleCollapse,
  matcher,
  notice,
}: Props) {
  const visibleIds = useMemo(
    () => rows.flatMap((r) => (r.kind === 'task' ? [r.task.id] : [])),
    [rows],
  );
  const all = useUiStore((s) => groupCheck(s.selection, visibleIds));
  const selection = useUiStore((s) => s.selection);
  // 仮想化で一部だけ描いても、支援技術には全体の何行目かを伝える
  const rowIndex = useMemo(() => new Map(rows.map((r, i) => [r.key, i + 1])), [rows]);

  return (
    <>
      <TreeHeader
        allChecked={all === 'all'}
        someChecked={all !== 'none'}
        onToggleAll={() => useUiStore.getState().toggleGroup(visibleIds)}
      />
      <div ref={scrollRef} className={`scroll ${styles.body}`} onScroll={onScroll}>
        {notice}
        {/* 行はタイムラインと同じ row.top に絶対配置する（仮想化で一部だけ描いても位置が変わらない） */}
        <div
          role="treegrid"
          aria-label="テーマとタスク"
          aria-rowcount={rows.length}
          aria-multiselectable
          className={styles.rows}
          style={{ minHeight: bodyHeight + extraBottom }}
          onKeyDown={moveFocusByArrow}
        >
          {windowRows.map((row) => (
            <div
              key={row.key}
              role="row"
              aria-rowindex={rowIndex.get(row.key)}
              aria-level={row.kind === 'theme' ? 1 : 2}
              aria-expanded={row.kind === 'theme' ? !row.theme.collapsed : undefined}
              aria-selected={row.kind === 'task' ? selection.includes(row.task.id) : undefined}
              className={styles.slot}
              style={{ top: row.top }}
            >
              {row.kind === 'theme' ? (
                <ThemeRow row={row} onToggleCollapse={onToggleCollapse} />
              ) : row.kind === 'task' ? (
                <TaskRow row={row} dimmed={matcher !== null && !matcher(row.task)} />
              ) : (
                <AddTaskRow theme={row.theme} />
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/**
 * ↑ / ↓ で前後の行の名前（追加行は「タスクを追加」）へフォーカスを移す。
 * 月日入力の ↑↓ は入力欄の中で止めているのでここには来ない
 */
function moveFocusByArrow(e: KeyboardEvent<HTMLDivElement>): void {
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
  const row = (e.target as Element).closest('[role="row"]');
  if (!row) return;
  const rows = [...e.currentTarget.querySelectorAll(':scope > [role="row"]')];
  const next = rows[rows.indexOf(row) + (e.key === 'ArrowDown' ? 1 : -1)];
  const target = next?.querySelector<HTMLElement>('[data-row-focus]');
  if (!target) return;
  e.preventDefault();
  target.focus();
  target.scrollIntoView({ block: 'nearest' });
}
