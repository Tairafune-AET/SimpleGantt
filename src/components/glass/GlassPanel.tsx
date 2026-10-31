import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';

type PanelTag = 'div' | 'section' | 'header' | 'aside';

interface Props extends HTMLAttributes<HTMLElement> {
  as?: PanelTag;
  /** 上部の光沢グラデーションの終点（%）。省略で光沢なし */
  gloss?: number;
  /** シート・メニュー類の濃いガラス */
  strong?: boolean;
  children?: ReactNode;
}

export const GlassPanel = forwardRef<HTMLDivElement, Props>(function GlassPanel(
  { as: Tag = 'div', gloss, strong, className, children, ...rest },
  ref,
) {
  const classes = [strong ? 'glass-strong' : 'glass', className].filter(Boolean).join(' ');
  return (
    <Tag ref={ref} className={classes} {...rest}>
      {gloss !== undefined && (
        <span
          aria-hidden="true"
          className="glass-gloss"
          style={{ '--gloss-stop': `${gloss}%` } as CSSProperties}
        />
      )}
      {children}
    </Tag>
  );
});
