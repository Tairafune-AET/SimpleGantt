import { useCallback, useEffect, useRef, useState, type UIEvent } from 'react';

// ツリーとタイムラインの縦スクロールの双方向同期（SPEC 5 章）。
// こちらが相手の scrollTop を書くと、相手から 1 フレーム遅れて scroll イベントが返ってくる。
// その「こだま」を相手の変化と取り違えると、速いスクロールやパンの途中で古い位置へ引き戻されるので、
// 自分が書いた値のこだまは読み捨てる。

export function useScrollSync() {
  const treeRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const echoes = useRef(new WeakMap<Element, number>());

  const sync = useCallback((source: HTMLDivElement, target: HTMLDivElement | null) => {
    const top = source.scrollTop;
    const expected = echoes.current.get(source);
    if (expected !== undefined) {
      echoes.current.delete(source);
      if (Math.abs(expected - top) < 1) return;
    }
    if (!target || Math.abs(target.scrollTop - top) < 1) return;
    target.scrollTop = top;
    // 端で切り詰められた値も含め、実際に入った値をこだまとして覚える
    echoes.current.set(target, target.scrollTop);
  }, []);

  const onTreeScroll = useCallback(
    (e: UIEvent<HTMLDivElement>) => sync(e.currentTarget, timelineRef.current),
    [sync],
  );
  const onTimelineScroll = useCallback(
    (e: UIEvent<HTMLDivElement>) => sync(e.currentTarget, treeRef.current),
    [sync],
  );

  // タイムラインの横スクロールバーの太さ。その分だけタイムラインは縦に長くスクロールできるので、
  // ツリーも同じだけ伸ばして下端まで行を揃える（overlay スクロールバーの環境では 0）
  const [hScrollbar, setHScrollbar] = useState(0);
  useEffect(() => {
    const el = timelineRef.current;
    if (!el) return;
    const measure = () => setHScrollbar(Math.max(0, el.offsetHeight - el.clientHeight));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  return { treeRef, timelineRef, onTreeScroll, onTimelineScroll, hScrollbar };
}
