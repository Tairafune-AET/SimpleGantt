import type { KeyboardEvent } from 'react';
import { isComposing } from '../../lib/keyboard';
import styles from './Search.module.css';

interface Props {
  value: string;
  onChange: (query: string) => void;
}

export function Search({ value, onChange }: Props) {
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(e)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onChange('');
    }
    e.stopPropagation();
  };

  return (
    <label className={styles.box}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.5 10.5 14 14" />
      </svg>
      <input
        className={styles.input}
        type="search"
        aria-label="タスクを検索"
        placeholder="タスク・メモを検索"
        spellCheck={false}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </label>
  );
}
