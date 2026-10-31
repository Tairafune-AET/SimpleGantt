import { useCallback, useRef, type PointerEvent } from 'react';

// タイムラインの何もないところをドラッグして、左右（縦スクロールがあれば上下にも）動かす（ユーザー指定、DECISIONS.md）。
// バーの上はバーのドラッグ（useBarDrag）に任せる。スクロールバーはそのまま使える。
// タッチはブラウザ標準のスクロールに任せ、マウスとペンだけを扱う。

/** バー・マイルストーンなど、パンを始めない要素に付ける属性 */
export const NO_PAN_ATTR = 'data-no-pan';

interface PanStart {
  pointerId: number;
  x: number;
  y: number;
  left: number;
  top: number;
}

export function usePan() {
  const start = useRef<PanStart | null>(null);

  const onPointerDown = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const el = e.currentTarget;
    if ((e.target as Element).closest(`[${NO_PAN_ATTR}]`)) return;
    // スクロールバーの上の操作はブラウザに任せる
    const r = el.getBoundingClientRect();
    if (e.clientX >= r.left + el.clientWidth || e.clientY >= r.top + el.clientHeight) return;
    el.setPointerCapture(e.pointerId);
    // 文字の選択やブラウザのドラッグ画像を出さない
    e.preventDefault();
    start.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left: el.scrollLeft,
      top: el.scrollTop,
    };
    document.body.classList.add('is-panning');
  }, []);

  const onPointerMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || e.pointerId !== s.pointerId) return;
    const el = e.currentTarget;
    el.scrollLeft = s.left - (e.clientX - s.x);
    el.scrollTop = s.top - (e.clientY - s.y);
  }, []);

  const end = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || e.pointerId !== s.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    start.current = null;
    document.body.classList.remove('is-panning');
  }, []);

  return { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end };
}
