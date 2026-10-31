import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useToday } from '../../hooks/useToday';
import {
  addMonthsClamped,
  dragDates,
  firstOfMonth,
  handleAt,
  isSelectable,
  monthOf,
  moveByKey,
  pickDates,
  shiftMonth,
  weekStart,
  type CalendarField,
  type DragHandle,
  type Span,
  type YearMonth,
} from '../../lib/calendar';
import { civilFromDays } from '../../lib/date';
import { KEEP_SHEET_ATTR } from '../../lib/domAttrs';
import { isComposing } from '../../lib/keyboard';
import { GlassPanel } from '../glass/GlassPanel';
import styles from './Calendar.module.css';

/** 幅 300（SPEC A4）。セルとの間 6px、画面の端から 12px は空ける（Calendar.dc.html） */
const WIDTH = 300;
const GAP = 6;
const MARGIN = 12;
const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'];
/** 1 週の行の高さ（マス 34 + 行間 2）と、見えている週の数（SPEC A4 の 6 行） */
const ROW = 36;
const VISIBLE_WEEKS = 6;
const VIEW_HEIGHT = VISIBLE_WEEKS * ROW - 2;
/** 前後に描いておく週。端に近づいたら足す */
const BUFFER_WEEKS = 52;
const EXTEND_WEEKS = 26;
/** ドラッグ中、上下の端からこの距離に入ったら自動でスクロールする（1 フレームの最大 px） */
const AUTO_EDGE = 28;
const AUTO_MAX = 12;
const CLICK_SLOP_PX = 3;

interface Props {
  anchor: HTMLElement;
  field: CalendarField;
  milestone: boolean;
  /** 開始日・終了日（通し日数） */
  span: Span;
  /** 日のクリック・ドラッグで決まった期間。同じなら呼び出し側で何もしない */
  onCommit: (span: Span) => void;
  /** restoreFocus: Esc・決定のときは元のセルにフォーカスを戻す。外側のクリックでは戻さない */
  onClose: (restoreFocus: boolean) => void;
}

interface DragState {
  /** 押した端の日 */
  from: number;
  handle: DragHandle | null;
  pointerId: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  moved: boolean;
}

/**
 * 日付入力カレンダー（SPEC A4）。元のセルの右端にそろえて直下に開き、画面下端に近ければ直上に開く。
 * 月は縦につながった週の並びで、スクロール・‹ ›・「今日」で送る（ユーザー指定）。日のクリックで決定、
 * 期間の両端はドラッグでも動かせる（上下の端に寄せると自動でスクロールして月をまたぐ）。
 * 外側のクリック・Esc で変更せずに閉じる。開いている間は、キーもクリックも外へ通さない
 */
export function CalendarPopover({ anchor, field, milestone, span, onCommit, onClose }: Props) {
  const today = useToday();
  const editing = field === 'start' ? span.start : span.end;
  const [focusDay, setFocusDay] = useState(editing);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);
  /** 描いている週の範囲（先頭の週の月曜と週の数） */
  const [weeks, setWeeks] = useState(() => ({
    first: weekStart(firstOfMonth(monthOf(editing))) - BUFFER_WEEKS * 7,
    count: BUFFER_WEEKS * 2 + VISIBLE_WEEKS,
  }));
  const [shown, setShown] = useState<YearMonth>(() => monthOf(editing));
  /** ドラッグ中の期間（離すまでストアには書かない） */
  const [draft, setDraft] = useState<Span | null>(null);
  const draftRef = useRef<Span | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** 開いた直後とキー移動の後だけ、描き直した日にフォーカスを移す */
  const wantFocus = useRef(true);
  /** 前に週を足したぶん、スクロール位置をずらして見えている位置を保つ */
  const shiftPending = useRef(0);
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const autoRaf = useRef(0);

  const cur = draft ?? span;
  const rowTop = (week: number) => ((week - weeks.first) / 7) * ROW;

  useLayoutEffect(() => {
    const place = () => {
      const pop = popRef.current;
      if (!pop) return;
      const r = anchor.getBoundingClientRect();
      const h = pop.offsetHeight;
      const left = Math.max(MARGIN, Math.min(r.right - WIDTH, window.innerWidth - MARGIN - WIDTH));
      const fitsBelow = r.bottom + GAP + h + MARGIN <= window.innerHeight;
      const above = !fitsBelow && r.top - GAP - h >= MARGIN;
      const top = above ? r.top - GAP - h : r.bottom + GAP;
      setPos((p) =>
        p && p.left === left && p.top === top && p.above === above ? p : { left, top, above },
      );
    };
    place();
    // ツリーやシートがスクロールしても、元のセルについていく（カレンダー自身のスクロールは除く）
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && popRef.current?.contains(e.target)) return;
      place();
    };
    window.addEventListener('resize', place);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [anchor]);

  // 開いたときは、編集する日の月の 1 日を含む週を一番上に置く
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = rowTop(weekStart(firstOfMonth(monthOf(editing))));
    // 開いたときだけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && shiftPending.current) {
      el.scrollTop += shiftPending.current;
      shiftPending.current = 0;
    }
  }, [weeks.first]);

  // 外側を押したら変更せずに閉じる。元のセルは自分で開閉するので除く
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target instanceof Node ? e.target : null;
      if (!target || popRef.current?.contains(target) || anchor.contains(target)) return;
      onClose(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [anchor, onClose]);

  useEffect(() => {
    if (!wantFocus.current || !pos) return;
    wantFocus.current = false;
    const el = scrollRef.current;
    const btn = el?.querySelector<HTMLElement>(`[data-day="${focusDay}"]`);
    if (!el || !btn) return;
    // 見えていなければ最小限だけスクロールしてから移す
    const top = rowTop(weekStart(focusDay));
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW - 2 > el.scrollTop + el.clientHeight) {
      el.scrollTop = top + ROW - 2 - el.clientHeight;
    }
    btn.focus({ preventScroll: true });
    // rowTop は weeks から決まり、weeks が変わるときは focusDay か pos も変わる
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusDay, pos, weeks]);

  useEffect(
    () => () => {
      cancelAnimationFrame(autoRaf.current);
      document.body.classList.remove('is-dragging');
    },
    [],
  );

  /** day の週が描かれていなければ、前か後ろに週を足す */
  const ensureRendered = (day: number) => {
    const w = weekStart(day);
    setWeeks((ws) => {
      if (w < ws.first) {
        const add = Math.ceil((ws.first - w) / 7) + EXTEND_WEEKS;
        shiftPending.current += add * ROW;
        return { first: ws.first - add * 7, count: ws.count + add };
      }
      const last = ws.first + (ws.count - 1) * 7;
      if (w > last) return { ...ws, count: ws.count + Math.ceil((w - last) / 7) + EXTEND_WEEKS };
      return ws;
    });
  };

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    // 見出しは、見えている範囲の真ん中の週の木曜が属する月
    const mid = weeks.first + Math.floor((el.scrollTop + el.clientHeight / 2) / ROW) * 7 + 3;
    const m = monthOf(mid);
    setShown((s) => (s.year === m.year && s.month === m.month ? s : m));
    if (el.scrollTop < 4 * ROW) ensureRendered(weeks.first - 7);
    else if (el.scrollTop + el.clientHeight > el.scrollHeight - 4 * ROW) {
      ensureRendered(weeks.first + weeks.count * 7);
    }
  };

  /** その月の 1 日を含む週を一番上へ（‹ ›・「今日」・PageUp / PageDown） */
  const scrollToMonth = (ym: YearMonth, smooth: boolean) => {
    const first = firstOfMonth(ym);
    ensureRendered(first - 7);
    ensureRendered(first + 42);
    // 週を足した描画の後で位置を決める
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      const top = el?.querySelector<HTMLElement>(`[data-day="${weekStart(first)}"]`)?.parentElement
        ?.parentElement?.offsetTop;
      if (!el || top === undefined) return;
      el.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
    });
  };

  const moveFocus = (day: number, alignMonth: boolean) => {
    ensureRendered(day);
    wantFocus.current = true;
    setFocusDay(day);
    if (alignMonth) scrollToMonth(monthOf(day), false);
  };

  const showMonth = (delta: number) => {
    scrollToMonth(shiftMonth(shown, delta), true);
    setFocusDay((d) => addMonthsClamped(d, delta));
  };

  const pick = (day: number) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const next = pickDates(field, day, span, milestone);
    if (next) onCommit(next);
  };

  // ── 両端のドラッグ ──

  /** ポインタの下の日。スクロール領域の外なら、内側に寄せて探す */
  const dayAt = (x: number, y: number): number | null => {
    const el = scrollRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cx = Math.min(r.right - 4, Math.max(r.left + 4, x));
    const cy = Math.min(r.bottom - 4, Math.max(r.top + 4, y));
    const hit = document.elementFromPoint(cx, cy)?.closest<HTMLElement>('[data-day]');
    return hit && el.contains(hit) ? Number(hit.dataset.day) : null;
  };

  const updateDrag = () => {
    const d = drag.current;
    if (!d) return;
    const day = dayAt(d.x, d.y);
    if (day === null) return;
    const handle = d.handle ?? handleAt(d.from, span, milestone, day);
    if (!handle) return;
    d.handle = handle;
    const next = dragDates(handle, day, span);
    const p = draftRef.current;
    if (p && p.start === next.start && p.end === next.end) return;
    draftRef.current = next;
    setDraft(next);
  };

  const autoScroll = () => {
    autoRaf.current = 0;
    const d = drag.current;
    const el = scrollRef.current;
    if (!d || !d.moved || !el) return;
    const r = el.getBoundingClientRect();
    let v = 0;
    if (d.y < r.top + AUTO_EDGE) v = -Math.min(AUTO_MAX, (r.top + AUTO_EDGE - d.y) / 2);
    else if (d.y > r.bottom - AUTO_EDGE) {
      v = Math.min(AUTO_MAX, (d.y - (r.bottom - AUTO_EDGE)) / 2);
    }
    if (v !== 0) {
      el.scrollTop += v;
      updateDrag();
    }
    autoRaf.current = requestAnimationFrame(autoScroll);
  };

  const onDayPointerDown = (day: number, e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const isEnd = milestone ? day === span.start : day === span.start || day === span.end;
    if (!isEnd) return;
    drag.current = {
      from: day,
      handle: handleAt(day, span, milestone),
      pointerId: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
    // 押したまま日の外やポップオーバーの外へ出ても追えるよう、window で受ける
    const onMove = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d || ev.pointerId !== d.pointerId) return;
      d.x = ev.clientX;
      d.y = ev.clientY;
      if (!d.moved && Math.hypot(d.x - d.x0, d.y - d.y0) < CLICK_SLOP_PX) return;
      if (!d.moved) {
        d.moved = true;
        document.body.classList.add('is-dragging');
        autoRaf.current = requestAnimationFrame(autoScroll);
      }
      ev.preventDefault();
      updateDrag();
    };
    const finish = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d || ev.pointerId !== d.pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      cancelAnimationFrame(autoRaf.current);
      document.body.classList.remove('is-dragging');
      drag.current = null;
      if (!d.moved) return; // クリックとして日の onClick に任せる
      // 離した直後のクリックで日を選び直さない。クリックが来なかったときは次のタスクで戻す
      suppressClick.current = true;
      setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      const result = draftRef.current;
      draftRef.current = null;
      setDraft(null);
      if (ev.type === 'pointerup' && result) onCommit(result);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // 外のショートカット（Delete・Ctrl+Z など）とツリーの行のキー操作に通さない
    e.stopPropagation();
    if (isComposing(e)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose(true);
      return;
    }
    if (e.key === 'Tab') {
      trapTab(e, popRef.current);
      return;
    }
    if (!(e.target instanceof Element) || !scrollRef.current?.contains(e.target)) return;
    const next = moveByKey(focusDay, e.key);
    if (next !== null) {
      e.preventDefault();
      moveFocus(next, e.key === 'PageUp' || e.key === 'PageDown');
    }
  };

  // ポータルでも React のイベントは元のセルの祖先（ツリーの行など）へ伝わるので、ここで止める
  const stop = (e: SyntheticEvent) => e.stopPropagation();

  const rows = Array.from({ length: weeks.count }, (_, i) => weeks.first + i * 7);
  const mdLabel = (day: number) => {
    const [, m, d] = civilFromDays(day);
    return `${m}/${d}`;
  };
  const title = milestone
    ? 'マイルストーンの日付を選択'
    : field === 'start'
      ? '開始日を選択'
      : '終了日を選択';
  const hint = milestone
    ? 'マイルストーンの日付を選びます'
    : field === 'start'
      ? `終了日（${mdLabel(span.end)}）より後は選べません`
      : `開始日（${mdLabel(span.start)}）より前は選べません`;
  const monthLabel = `${shown.year}年${shown.month}月`;

  return createPortal(
    <GlassPanel
      ref={popRef}
      strong
      role="dialog"
      aria-label={title}
      {...{ [KEEP_SHEET_ATTR]: '' }}
      className={`${styles.pop} ${pos?.above ? styles.above : ''}`}
      style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}
      onKeyDown={onKeyDown}
      onPointerDown={stop}
      onMouseDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
    >
      <div className={styles.head}>
        <span className={styles.month} aria-live="polite">
          {monthLabel}
        </span>
        <button
          type="button"
          className={styles.iconBtn}
          aria-label="前の月"
          onClick={() => showMonth(-1)}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M7.5 2.5 4 6l3.5 3.5" />
          </svg>
        </button>
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.todayBtn}`}
          onClick={() => {
            scrollToMonth(monthOf(today), true);
            setFocusDay(today);
          }}
        >
          今日
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          aria-label="次の月"
          onClick={() => showMonth(1)}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M4.5 2.5 8 6l-3.5 3.5" />
          </svg>
        </button>
      </div>

      <div role="grid" aria-label={monthLabel} className={styles.grid}>
        <div role="row" className={styles.weekdays}>
          {WEEKDAYS.map((w, i) => (
            <span key={w} role="columnheader" className={i >= 5 ? styles.weekend : undefined}>
              {w}
            </span>
          ))}
        </div>
        <div
          ref={scrollRef}
          role="presentation"
          className={styles.weeks}
          style={{ height: VIEW_HEIGHT }}
          onScroll={onScroll}
        >
          {rows.map((week) => (
            <div key={week} role="row" className={styles.week}>
              {[0, 1, 2, 3, 4, 5, 6].map((col) => {
                const day = week + col;
                const [y, m, d] = civilFromDays(day);
                const isEditing = day === (field === 'start' ? cur.start : cur.end);
                const isOther = !milestone && day === (field === 'start' ? cur.end : cur.start);
                const disabled = !isSelectable(day, field, span, milestone);
                const isEnd = milestone
                  ? day === span.start
                  : day === span.start || day === span.end;
                const startEdge = day === cur.start || col === 0;
                const endEdge = day === cur.end || col === 6;
                return (
                  <div key={day} className={styles.cell}>
                    {day >= cur.start && day <= cur.end && (
                      <span
                        aria-hidden="true"
                        className={[
                          styles.band,
                          startEdge && styles.bandStart,
                          endEdge && styles.bandEnd,
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      />
                    )}
                    <button
                      type="button"
                      role="gridcell"
                      data-day={day}
                      tabIndex={day === focusDay ? 0 : -1}
                      aria-selected={isEditing}
                      aria-disabled={disabled || undefined}
                      aria-label={`${y}年${m}月${d}日${day === today ? '（今日）' : ''}${isEditing ? '（選択中）' : ''}`}
                      title={isEnd && !draft ? 'ドラッグで動かせます' : undefined}
                      className={[
                        styles.day,
                        col >= 5 && styles.weekend,
                        (y !== shown.year || m !== shown.month) && styles.outside,
                        isEditing && styles.selected,
                        isOther && styles.other,
                        disabled && styles.disabled,
                        isEnd && styles.handle,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onPointerDown={(e) => onDayPointerDown(day, e)}
                      onClick={() => pick(day)}
                    >
                      {d}
                      {day === today && <span aria-hidden="true" className={styles.todayDot} />}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.foot}>
        <span aria-hidden="true" className={styles.legend} />
        <span className={styles.hint}>{hint}</span>
      </div>
    </GlassPanel>,
    document.body,
  );
}

/** Tab / Shift+Tab をポップオーバーの中で回す */
function trapTab(e: KeyboardEvent, root: HTMLElement | null): void {
  if (!root) return;
  const items = [...root.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])')];
  const first = items[0];
  const last = items.at(-1);
  if (!first || !last) return;
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}
