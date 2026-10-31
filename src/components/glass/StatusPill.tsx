import type { ButtonHTMLAttributes } from 'react';
import { STATUS_LABEL } from '../../lib/colors';
import type { Status } from '../../model/types';
import styles from './StatusPill.module.css';

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  status: Status;
}

export function StatusPill({ status, className, type, ...rest }: Props) {
  return (
    <button
      type={type ?? 'button'}
      className={[styles.pill, styles[status], className].filter(Boolean).join(' ')}
      {...rest}
    >
      <span className={styles.dot} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </button>
  );
}
