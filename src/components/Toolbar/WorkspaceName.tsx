import { useLayoutEffect, useRef, useState } from 'react';
import { useCommitField } from '../../hooks/useCommitField';
import styles from './WorkspaceName.module.css';

interface Props {
  name: string;
  onCommit: (name: string) => void;
  /** データを読み込むまでは編集させない（確定しても保存先がないため） */
  disabled?: boolean;
}

const MIN_WIDTH = 80;
const MAX_WIDTH = 320;
/** 左右の余白 6px × 2 と枠 1px × 2 */
const CHROME = 16;

export function WorkspaceName({ name, onCommit, disabled = false }: Props) {
  const { draft, inputProps } = useCommitField({
    value: name,
    onCommit: (text) => {
      const trimmed = text.trim();
      // 空のまま確定したら元の名前に戻す
      if (trimmed && trimmed !== name) onCommit(trimmed);
    },
  });

  // 幅は文字数に合わせて伸縮する。概算だと欧文で切れるので隠し要素で実測する（SPEC 8 章）
  const text = draft ?? name;
  const measureRef = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(MIN_WIDTH);
  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const measure = () =>
      setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.ceil(el.scrollWidth) + CHROME)));
    measure();
    // Web フォントの読込完了で幅が変わる
    void document.fonts.ready.then(measure);
  }, [text]);

  return (
    <>
      <span ref={measureRef} className={styles.measure} aria-hidden="true">
        {text}
      </span>
      <input
        {...inputProps}
        className={`in ${styles.input}`}
        aria-label="ワークスペース名"
        title={disabled ? 'データを読み込めていないため変更できません' : 'クリックして名前を変更'}
        readOnly={disabled}
        spellCheck={false}
        autoComplete="off"
        style={{ width }}
      />
    </>
  );
}
