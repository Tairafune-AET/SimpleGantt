import { useEffect } from 'react';
import {
  deleteTasks,
  exportImage,
  nudgeSelectedEnd,
  redo,
  shiftSelected,
  undo,
  visibleTaskIds,
} from '../store/commands';
import { useUiStore } from '../store/useUiStore';

// キーボード操作（SPEC 7 章・12 章）。入力欄の中と IME 変換中は無効。
// Ctrl を基本の修飾キーとし（⌘ も受け付ける）、Alt との組み合わせは割り当てない。

/** 文字を打つ欄（チェックボックスなどは含めない） */
const TYPING_SELECTOR =
  'input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable=""], [contenteditable="true"]';

export function useGlobalKeys(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      // Alt+← → はブラウザの「戻る / 進む」。割り当てず、意図せずページが移らないよう止める
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        return;
      }
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(TYPING_SELECTOR)) return;

      const ui = useUiStore.getState();
      // 日付カレンダーを開いている間は、Delete などの外のショートカットを効かせない（SPEC A4）
      if (ui.calendar) return;
      const selection = ui.selection;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      if (key === 'Delete' || key === 'Backspace') {
        // Backspace でブラウザが前のページへ戻らないよう、入力欄の外では常に止める
        e.preventDefault();
        if (selection.length) deleteTasks([...selection]);
      } else if (mod && e.shiftKey && key === 'e') {
        // Ctrl+Shift+E: 表示中の期間を PNG でエクスポート（SPEC A5）
        e.preventDefault();
        exportImage();
      } else if (mod && key === 'a') {
        e.preventDefault();
        ui.setSelection(visibleTaskIds());
      } else if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (key === 'Escape') {
        // メニュー → 詳細シート → 選択 の順に 1 段ずつ閉じる（メニューは自分で Esc を受ける）
        if (ui.menu) ui.closeMenu();
        else if (ui.sheetId) ui.closeSheet();
        else ui.clearSelection();
      } else if (key === 'Enter' && !mod) {
        // ボタンの上の Enter はそのボタンの操作に任せる
        if (target?.closest('button, a') || selection.length !== 1) return;
        e.preventDefault();
        ui.openSheet(selection[0] as string);
      } else if (key === 'F2' && selection.length === 1) {
        e.preventDefault();
        ui.startEditing(selection[0] as string);
      } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && selection.length) {
        e.preventDefault();
        const dir = key === 'ArrowRight' ? 1 : -1;
        if (mod) nudgeSelectedEnd(dir);
        else shiftSelected(dir * (e.shiftKey ? 7 : 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
