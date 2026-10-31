import { useEffect, useMemo, useState, type RefObject } from 'react';
import type { Row } from '../lib/layout';

// 行の仮想化（SPEC 12 章）。200 行を超えたら、見えている範囲の前後だけを描く。
// ツリーとタイムラインは同じ行位置（row.top）で絶対配置しているので、同じ行の集合を両方に渡せばよい。

export const VIRTUALIZE_ABOVE = 200;
/** 見えている範囲の上下に余分に描く高さ。速いスクロールで空白が見えないように */
const OVERSCAN_PX = 800;

/**
 * @param scrollRef 縦スクロールの基準にする要素（タイムライン。行は時間軸ヘッダの下から始まる）
 * @param keepKey 範囲外でも描き続ける行（名前を編集中の行など）
 */
export function useRowWindow(
  rows: readonly Row[],
  scrollRef: RefObject<HTMLElement>,
  keepKey: string | null,
): readonly Row[] {
  const enabled = rows.length > VIRTUALIZE_ABOVE;
  const [view, setView] = useState({ top: 0, height: 0 });

  useEffect(() => {
    const el = scrollRef.current;
    if (!enabled || !el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      setView({ top: el.scrollTop, height: el.clientHeight });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(el);
    update();
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [enabled, scrollRef]);

  return useMemo(() => {
    if (!enabled) return rows;
    const lo = view.top - OVERSCAN_PX;
    const hi = view.top + Math.max(view.height, 1000) + OVERSCAN_PX;
    return rows.filter((r) => (r.top + r.height >= lo && r.top <= hi) || r.key === keepKey);
  }, [enabled, rows, view, keepKey]);
}
