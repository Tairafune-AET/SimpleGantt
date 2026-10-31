import { useEffect, useRef, type KeyboardEvent } from 'react';
import { STATUS_LABEL, STATUS_ORDER } from '../../lib/colors';
import { setStatus } from '../../store/commands';
import { useGanttStore } from '../../store/useGanttStore';
import { useUiStore } from '../../store/useUiStore';
import { GlassPanel } from '../glass/GlassPanel';
import styles from './Overlays.module.css';

/**
 * ステータスメニュー（SPEC 7 章）。並びは 進行中・未着手・保留・完了 で、現在値にチェック印。
 * その行が 2 件以上の選択に含まれていれば選択全体に適用する。外側のクリックか Esc で閉じる
 */
export function StatusMenu() {
  const menu = useUiStore((s) => s.menu);
  const selection = useUiStore((s) => s.selection);
  const task = useGanttStore((s) => s.doc?.tasks.find((t) => t.id === menu?.taskId));
  const listRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<Element | null>(null);

  const targets =
    menu && selection.includes(menu.taskId) && selection.length > 1
      ? selection
      : menu
        ? [menu.taskId]
        : [];
  const multi = targets.length > 1;

  // 開いたら現在値（無ければ先頭）にフォーカスし、閉じたら元の場所へ戻す
  useEffect(() => {
    if (!menu) return;
    returnFocus.current = document.activeElement;
    const items = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]');
    const current = listRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]');
    (current ?? items?.[0])?.focus();
    return () => {
      if (returnFocus.current instanceof HTMLElement) returnFocus.current.focus();
    };
  }, [menu]);

  if (!menu || !task) return null;
  const close = () => useUiStore.getState().closeMenu();

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [
      ...(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []),
    ];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items[e.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      close();
    }
    e.stopPropagation();
  };

  return (
    <>
      <button
        type="button"
        className={styles.menuBackdrop}
        aria-label="メニューを閉じる"
        tabIndex={-1}
        data-keep-sheet=""
        onClick={close}
      />
      <GlassPanel
        strong
        ref={listRef}
        role="menu"
        data-keep-sheet=""
        aria-label="ステータスを変更"
        className={`${styles.menu} anim-menu-in`}
        style={{ left: menu.x, top: menu.y }}
        onKeyDown={onKeyDown}
      >
        {multi && <span className={styles.menuNote}>選択中の {targets.length} 件に適用</span>}
        {STATUS_ORDER.map((st) => {
          const active = !multi && task.status === st;
          return (
            <button
              key={st}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              className={`icon-btn ${styles.menuItem}`}
              onClick={() => setStatus(targets, st)}
            >
              <span className={`${styles.statusDot} ${styles[`dot-${st}`]}`} />
              <span className={styles.menuLabel}>{STATUS_LABEL[st]}</span>
              {active && (
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path d="M2.5 6.2 5 8.5l4.5-5" />
                </svg>
              )}
            </button>
          );
        })}
      </GlassPanel>
    </>
  );
}
