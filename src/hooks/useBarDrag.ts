import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent,
  type RefObject,
} from 'react';
import { addDays, toDayNumber } from '../lib/date';
import type { Task } from '../model/types';
import { clickTask, setDates } from '../store/commands';
import { useGanttStore } from '../store/useGanttStore';
import { useUiStore } from '../store/useUiStore';

// バーのドラッグ（SPEC 6 章）。Pointer Events でマウス・タッチパッド・ペン・タッチを一本化する。
// ドラッグ中の値はストアに書かずローカル状態で描き（requestAnimationFrame で 1 フレーム 1 回）、
// 離したときだけ日単位に丸めて確定する。ドラッグ 1 回 = Undo 1 ステップ。
// 表示範囲の端に寄せると横に自動でスクロールし、範囲の外へも伸ばせる（ユーザー指定、DECISIONS.md）。

export type DragEdge = 'move' | 'l' | 'r';

export interface DragState {
  /** 掴んだタスク */
  id: string;
  /** 一緒に動くタスク（移動で、掴んだバーが 2 件以上の選択に含まれていれば選択全体） */
  ids: string[];
  edge: DragEdge;
  /** 生の移動量（px） */
  dx: number;
}

/** 移動量 3px 未満で離したらクリック扱い */
const CLICK_SLOP_PX = 3;
/** タイムラインの左右の端からこの距離に入ったら自動でスクロールする（1 フレームの最大 px） */
const AUTO_EDGE = 48;
const AUTO_MAX = 24;

/** 生の移動量を日数に丸める。端の伸縮では期間が 1 日未満にならないよう制限する */
export function snapDays(task: Task, edge: DragEdge, dx: number, ppd: number): number {
  // 小さな負の移動量の Math.round は -0 になるので 0 に揃える
  const k = Math.round(dx / ppd) || 0;
  const span = toDayNumber(task.end) - toDayNumber(task.start);
  if (edge === 'l') return Math.min(k, span);
  if (edge === 'r') return Math.max(k, -span);
  return k;
}

export function draggedDates(task: Task, edge: DragEdge, k: number) {
  return {
    start: edge === 'r' ? task.start : addDays(task.start, k),
    end: edge === 'l' ? task.end : addDays(task.end, k),
  };
}

interface Pending {
  id: string;
  ids: string[];
  edge: DragEdge;
  x0: number;
  /** いまのポインタの x */
  x: number;
  /** 押したときのスクロール位置と表示範囲の開始日 */
  sl0: number;
  rs0: number;
  dx: number;
  moved: boolean;
  ctrl: boolean;
  shift: boolean;
  pointerId: number;
}

/**
 * scrollRef: タイムラインのスクロール領域。rangeStart: 表示範囲の開始日（ドラッグ中に前へ広がると
 * Timeline が同じだけスクロール位置をずらすので、その分を移動量から引く）
 */
export function useBarDrag(
  ppd: number,
  scrollRef: RefObject<HTMLDivElement>,
  rangeStart: MutableRefObject<number>,
) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const pending = useRef<Pending | null>(null);
  const raf = useRef(0);
  const autoRaf = useRef(0);

  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      cancelAnimationFrame(autoRaf.current);
    },
    [],
  );

  /** 内容の座標での移動量: ポインタの移動 + スクロールした量 − 範囲が前へ広がった量 */
  const measure = useCallback(
    (p: Pending) => {
      const sl = scrollRef.current?.scrollLeft ?? p.sl0;
      return p.x - p.x0 + (sl - p.sl0) - (p.rs0 - rangeStart.current) * ppd;
    },
    [ppd, scrollRef, rangeStart],
  );

  const scheduleDraw = useCallback(() => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const cur = pending.current;
      if (cur) setDrag({ id: cur.id, ids: cur.ids, edge: cur.edge, dx: cur.dx });
    });
  }, []);

  /** 左右の端にいる間、毎フレーム少しずつスクロールしてバーを追わせる */
  const autoScroll = useCallback(() => {
    autoRaf.current = 0;
    const p = pending.current;
    const el = scrollRef.current;
    if (!p || !p.moved || !el) return;
    const r = el.getBoundingClientRect();
    let v = 0;
    if (p.x > r.right - AUTO_EDGE) v = Math.min(AUTO_MAX, (p.x - (r.right - AUTO_EDGE)) / 2);
    else if (p.x < r.left + AUTO_EDGE) v = -Math.min(AUTO_MAX, (r.left + AUTO_EDGE - p.x) / 2);
    if (v !== 0) {
      const before = el.scrollLeft;
      el.scrollLeft = before + v;
      if (el.scrollLeft !== before) {
        p.dx = measure(p);
        scheduleDraw();
      }
    }
    autoRaf.current = requestAnimationFrame(autoScroll);
  }, [measure, scheduleDraw, scrollRef]);

  const end = useCallback(() => {
    pending.current = null;
    cancelAnimationFrame(raf.current);
    cancelAnimationFrame(autoRaf.current);
    raf.current = 0;
    autoRaf.current = 0;
    setDrag(null);
    document.body.classList.remove('is-dragging');
  }, []);

  const onPointerDown = useCallback(
    (task: Task, e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const edgeEl = (e.target as HTMLElement).closest<HTMLElement>('[data-edge]');
      const edge: DragEdge =
        task.kind === 'milestone'
          ? 'move'
          : ((edgeEl?.dataset.edge as DragEdge | undefined) ?? 'move');
      const { selection } = useUiStore.getState();
      // 端の伸縮は単体のみ。移動は、掴んだバーが 2 件以上の選択に含まれていれば一緒に動かす
      const ids =
        edge === 'move' && selection.includes(task.id) && selection.length > 1
          ? [...selection]
          : [task.id];
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
      pending.current = {
        id: task.id,
        ids,
        edge,
        x0: e.clientX,
        x: e.clientX,
        sl0: scrollRef.current?.scrollLeft ?? 0,
        rs0: rangeStart.current,
        dx: 0,
        moved: false,
        ctrl: e.ctrlKey || e.metaKey,
        shift: e.shiftKey,
        pointerId: e.pointerId,
      };
    },
    [scrollRef, rangeStart],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const p = pending.current;
      if (!p || e.pointerId !== p.pointerId) return;
      p.x = e.clientX;
      if (!p.moved && Math.abs(p.x - p.x0) < CLICK_SLOP_PX) return;
      if (!p.moved) {
        document.body.classList.add('is-dragging');
        autoRaf.current = requestAnimationFrame(autoScroll);
      }
      p.moved = true;
      p.dx = measure(p);
      scheduleDraw();
    },
    [autoScroll, measure, scheduleDraw],
  );

  const onPointerUp = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const p = pending.current;
      if (!p || e.pointerId !== p.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (!p.moved) {
        end();
        clickTask(p.id, { ctrl: p.ctrl, shift: p.shift });
        return;
      }
      const doc = useGanttStore.getState().doc;
      const grabbed = doc?.tasks.find((t) => t.id === p.id);
      if (doc && grabbed) {
        const k = snapDays(grabbed, p.edge, measure(p), ppd);
        if (k !== 0) {
          setDates(
            doc.tasks
              .filter((t) => p.ids.includes(t.id))
              .map((t) => ({ id: t.id, ...draggedDates(t, p.edge, k) })),
          );
        } else {
          // 動かなかったときも、ずれた位置から元の位置へ滑らせて戻す
          useUiStore.getState().animate(p.ids);
        }
      }
      end();
    },
    [end, measure, ppd],
  );

  /** Windows のタッチ・ペンのジェスチャ割込みなど。元の位置に戻す */
  const onPointerCancel = useCallback(() => end(), [end]);

  return { drag, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } };
}

export type BarDragHandlers = ReturnType<typeof useBarDrag>['handlers'];
