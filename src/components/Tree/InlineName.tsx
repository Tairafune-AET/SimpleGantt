import { useEffect, useRef } from 'react';
import { useCommitField } from '../../hooks/useCommitField';
import { cancelName, commitName } from '../../store/commands';

interface Props {
  id: string;
  value: string;
  label: string;
  placeholder: string;
  className: string;
}

/**
 * テーマ・タスク名のインライン編集（SPEC 8 章）。開いたら自動でフォーカスして全選択する。
 * 確定は前後の空白を除き、作成中で空なら作らずに消す。Esc は作成の取り消し／元の名前に戻す
 */
export function InlineName({ id, value, label, placeholder, className }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const { inputProps } = useCommitField({
    value,
    commitUnchanged: true,
    onCommit: (text) => commitName(id, text),
    onCancel: () => cancelName(id),
  });

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  return (
    <input
      ref={ref}
      {...inputProps}
      className={`in ${className}`}
      aria-label={label}
      placeholder={placeholder}
      spellCheck={false}
      autoComplete="off"
    />
  );
}
