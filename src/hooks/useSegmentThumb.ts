import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * セグメント切替の「つまみ」（ユーザー指定、DECISIONS.md）。押されているボタン（aria-pressed="true"）の
 * 位置と幅を測って、その下に敷いた 1 枚の面（.seg-thumb）を滑らせる。
 * 最初の位置は動かさずに置き、それ以降の切り替えだけ動かす。文字の太さで幅が変わっても追う
 */
export function useSegmentThumb(value: string) {
  const groupRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  const [placed, setPlaced] = useState(false);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const measure = () => {
      const on = group.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!on) return;
      setBox((b) =>
        b && b.left === on.offsetLeft && b.width === on.offsetWidth
          ? b
          : { left: on.offsetLeft, width: on.offsetWidth },
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const el of group.querySelectorAll('[aria-pressed]')) ro.observe(el);
    return () => ro.disconnect();
  }, [value]);

  // 最初の位置を描いた次のフレームから動きを付ける
  useEffect(() => {
    if (!box || placed) return;
    const id = requestAnimationFrame(() => setPlaced(true));
    return () => cancelAnimationFrame(id);
  }, [box, placed]);

  const style: CSSProperties = box
    ? { width: box.width, transform: `translateX(${box.left}px)` }
    : { opacity: 0 };
  return {
    groupRef,
    thumbClass: placed ? 'seg-thumb seg-thumb-moving' : 'seg-thumb',
    thumbStyle: style,
  };
}
