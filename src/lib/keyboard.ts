import type { KeyboardEvent } from 'react';

/** IME 変換中のキー入力か（SPEC 8 章・12 章）。isComposing と keyCode 229 の両方を見る */
export function isComposing(e: KeyboardEvent): boolean {
  return e.nativeEvent.isComposing || e.keyCode === 229;
}
