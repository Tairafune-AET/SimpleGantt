import type { ButtonHTMLAttributes } from 'react';

/** 枠も面もないアイコンボタン。aria-label を必ず付ける */
export function IconButton({ className, type, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type ?? 'button'}
      className={['icon-btn', className].filter(Boolean).join(' ')}
      {...rest}
    />
  );
}
