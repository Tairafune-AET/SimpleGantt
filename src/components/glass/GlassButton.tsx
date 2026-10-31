import type { ButtonHTMLAttributes } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'accent';
  /** 36 × 36 の正方形（アイコンのみ） */
  square?: boolean;
}

export function GlassButton({ variant = 'default', square, className, type, ...rest }: Props) {
  const classes = ['btn', variant === 'accent' && 'btn-accent', square && 'btn-square', className]
    .filter(Boolean)
    .join(' ');
  return <button type={type ?? 'button'} className={classes} {...rest} />;
}
