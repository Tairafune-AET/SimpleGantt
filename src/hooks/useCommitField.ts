import { useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent } from 'react';
import { isComposing } from '../lib/keyboard';

// 入力欄の共通の確定ルール（SPEC 8 章）。
// 編集中の文字列はローカル状態に持ち、Enter かフォーカス喪失で確定、Esc で破棄する。
// IME 変換中の Enter / Esc には反応しない。

type FieldElement = HTMLInputElement | HTMLTextAreaElement;

interface Options {
  /** 確定済みの値（表示用） */
  value: string;
  /** 確定時に呼ぶ。編集していなければ呼ばない（commitUnchanged なら呼ぶ） */
  onCommit: (draft: string) => void;
  /** Esc で破棄したときに呼ぶ */
  onCancel?: () => void;
  /** フォーカス時に全選択する */
  selectOnFocus?: boolean;
  /** 編集していなくても確定時に onCommit を呼ぶ（作成中の名前など） */
  commitUnchanged?: boolean;
  /** ↑ / ↓。その場で確定する操作なので、編集中の文字列は捨てる */
  onArrow?: (direction: 1 | -1) => void;
  /** Enter で確定しない（複数行のメモ） */
  multiline?: boolean;
}

export function useCommitField({
  value,
  onCommit,
  onCancel,
  selectOnFocus,
  commitUnchanged,
  onArrow,
  multiline,
}: Options) {
  const [draft, setDraft] = useState<string | null>(null);
  // blur() は同期的に onBlur を呼ぶので、Esc の直後の判定は再描画を待たずに ref で行う
  const draftRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);

  const updateDraft = (next: string | null) => {
    draftRef.current = next;
    setDraft(next);
  };

  return {
    draft,
    inputProps: {
      value: draft ?? value,
      onChange: (e: ChangeEvent<FieldElement>) => updateDraft(e.target.value),
      onFocus: (e: FocusEvent<FieldElement>) => {
        if (selectOnFocus) e.target.select();
      },
      onBlur: () => {
        if (cancelledRef.current) {
          cancelledRef.current = false;
          return;
        }
        const pending = draftRef.current;
        if (pending !== null) {
          updateDraft(null);
          onCommit(pending);
        } else if (commitUnchanged) {
          onCommit(value);
        }
      },
      onKeyDown: (e: KeyboardEvent<FieldElement>) => {
        if (isComposing(e)) return;
        if (e.key === 'Enter' && !multiline) {
          e.preventDefault();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          updateDraft(null);
          cancelledRef.current = true;
          onCancel?.();
          e.currentTarget.blur();
        } else if (onArrow && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          e.preventDefault();
          updateDraft(null);
          onArrow(e.key === 'ArrowUp' ? 1 : -1);
          // 動いた値を全選択して、続けて打ち直せるようにする
          const el = e.currentTarget;
          requestAnimationFrame(() => el.select());
        }
        // 入力欄の中のキーは全体のショートカット（Delete・矢印など）に渡さない
        e.stopPropagation();
      },
    },
  };
}
