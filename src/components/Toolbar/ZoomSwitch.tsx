import { useEffect, useRef, useState } from 'react';
import { useSegmentThumb } from '../../hooks/useSegmentThumb';
import type { Zoom } from '../../model/types';
import styles from './ZoomSwitch.module.css';

const ZOOMS: ReadonlyArray<{ key: Zoom; label: string }> = [
  { key: 'day', label: '日' },
  { key: 'week', label: '週' },
  { key: 'month', label: '月' },
  { key: 'quarter', label: '四半期' },
];

interface Props {
  value: Zoom;
  onChange: (zoom: Zoom) => void;
}

/**
 * 選んだ面は、つまみが前の位置から滑って移る（ユーザー指定、DECISIONS.md）。
 * ズームの切替はタイムライン全体を描き直して重いので、先につまみを動かし始め、
 * その動きが画面に出た次のフレームでズームを変える（描き直しの間につまみが飛ばないように）
 */
export function ZoomSwitch({ value, onChange }: Props) {
  const [shown, setShown] = useState(value);
  const raf = useRef(0);
  useEffect(() => setShown(value), [value]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const { groupRef, thumbClass, thumbStyle } = useSegmentThumb(shown);

  const choose = (zoom: Zoom) => {
    setShown(zoom);
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      raf.current = requestAnimationFrame(() => onChange(zoom));
    });
  };

  return (
    <div ref={groupRef} role="group" aria-label="ズーム" className={styles.group}>
      <span aria-hidden="true" className={thumbClass} style={thumbStyle} />
      {ZOOMS.map((z) => (
        <button
          key={z.key}
          type="button"
          className={styles.item}
          aria-pressed={shown === z.key}
          onClick={() => choose(z.key)}
        >
          {z.label}
        </button>
      ))}
    </div>
  );
}
