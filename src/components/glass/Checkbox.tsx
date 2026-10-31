import { useEffect, useRef, type InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** 一部選択の中間表示（横線） */
  indeterminate?: boolean;
}

export function Checkbox({ indeterminate = false, className, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);

  // indeterminate は属性ではなくプロパティでしか設定できない
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      className={['chk', className].filter(Boolean).join(' ')}
      {...rest}
    />
  );
}
