import { addDays, fromDayNumber, todayISO, toDayNumber } from '../lib/date';
import { buildRows } from '../lib/layout';
import type { Status } from '../model/types';
import { useGanttStore, type DateChange } from './useGanttStore';
import { useUiStore } from './useUiStore';

// データの操作と画面の状態（選択・トースト・位置の動き）をまとめて行う操作。
// コンポーネントとキーボードはここを呼ぶ。データの変更 1 回 = Undo 1 ステップ。

const data = () => useGanttStore.getState();
const ui = () => useUiStore.getState();

/** 表示中（開いたテーマの中）のタスクの ID を表示順で */
export function visibleTaskIds(): string[] {
  const doc = data().doc;
  if (!doc) return [];
  return buildRows(doc.themes, doc.tasks).flatMap((r) => (r.kind === 'task' ? [r.task.id] : []));
}

export function deleteTasks(ids: string[]): void {
  if (ids.length === 0) return;
  data().deleteTasks(ids);
  ui().showToast(`${ids.length} 件のタスクを削除しました`);
}

/** ゴミ箱: その行が 2 件以上の選択に含まれていれば選択全体を消す */
export function deleteFromRow(id: string): void {
  const { selection } = ui();
  deleteTasks(selection.includes(id) && selection.length > 1 ? [...selection] : [id]);
}

export function deleteTheme(themeId: string): void {
  const doc = data().doc;
  const theme = doc?.themes.find((th) => th.id === themeId);
  if (!doc || !theme) return;
  const n = doc.tasks.filter((t) => t.themeId === themeId).length;
  data().deleteTheme(themeId);
  ui().showToast(`テーマ「${theme.name || '新しいテーマ'}」と ${n} 件のタスクを削除しました`);
}

export function undo(): void {
  data().undo();
  ui().hideToast();
}

export function redo(): void {
  data().redo();
}

/** PNG エクスポート（SPEC A5）。タスクが 0 件・書き出し中は何もしない。中身は App の useExportImage が作る */
export function exportImage(): void {
  if (!data().doc?.tasks.length || ui().exporting) return;
  ui().requestExport();
}

/** テーマの末尾に新規タスクを作り、名前欄を編集状態で開く */
export function addTaskTo(themeId: string): void {
  const id = data().addTask(themeId, todayISO(), ui().addKind);
  if (!id) return;
  ui().selectOnly(id);
  ui().markNew(id);
  ui().startEditing(id);
}

/** ツールバーの「＋」（切替で選んだタスクかマイルストーン）: 選択中タスクのテーマ、無選択なら先頭テーマ */
export function addTaskFromToolbar(): void {
  const doc = data().doc;
  if (!doc) return;
  const selected = doc.tasks.find((t) => t.id === ui().selection[0]);
  const first = [...doc.themes].sort((a, b) => a.order - b.order)[0];
  const themeId = selected?.themeId ?? first?.id;
  if (themeId) addTaskTo(themeId);
}

export function addTheme(): string | null {
  const id = data().addTheme();
  if (!id) return null;
  ui().markNew(id);
  ui().startEditing(id);
  return id;
}

/** インライン名前変更の確定。作成中なら作成を確定（空なら取り消し）、既存なら空は元に戻す */
export function commitName(id: string, name: string): void {
  if (data().creatingId === id) data().commitCreate(id, name);
  else if (data().doc?.themes.some((th) => th.id === id)) data().renameTheme(id, name);
  else data().renameTask(id, name);
  ui().stopEditing();
}

export function cancelName(id: string): void {
  if (data().creatingId === id) data().cancelCreate(id);
  ui().stopEditing();
}

export function setStatus(ids: string[], status: Status): void {
  data().setStatus(ids, status);
  ui().closeMenu();
}

/** 日付の確定（入力・ドラッグ・矢印キー）。動かしたタスクだけ位置を滑らせる */
export function setDates(changes: DateChange[]): boolean {
  const ok = data().setTaskDates(changes);
  if (ok) ui().animate(changes.map((c) => c.id));
  return ok;
}

/** ← → / Shift+← →: 選択中のタスクを移動 */
export function shiftSelected(days: number): void {
  const doc = data().doc;
  const ids = ui().selection;
  if (!doc || ids.length === 0) return;
  setDates(
    doc.tasks
      .filter((t) => ids.includes(t.id))
      .map((t) => ({ id: t.id, start: addDays(t.start, days), end: addDays(t.end, days) })),
  );
}

/** Ctrl+← →: 選択中のタスクの終了日を ±1 日（開始より前にはしない。マイルストーンは動かさない） */
export function nudgeSelectedEnd(days: number): void {
  const doc = data().doc;
  const ids = ui().selection;
  if (!doc) return;
  const changes = doc.tasks
    .filter((t) => ids.includes(t.id) && t.kind === 'task')
    .map((t) => {
      const end = Math.max(toDayNumber(t.start), toDayNumber(t.end) + days);
      return { id: t.id, start: t.start, end: fromDayNumber(end) };
    })
    .filter((c) => c.end !== doc.tasks.find((t) => t.id === c.id)?.end);
  if (changes.length) setDates(changes);
}

/** クリック（タスク名・バー共通）。修飾キーがあれば選択、なければ詳細シートの開閉 */
export function clickTask(id: string, mods: { ctrl: boolean; shift: boolean }): void {
  if (mods.ctrl) ui().toggleSelect(id);
  else if (mods.shift) ui().selectRange(id, visibleTaskIds());
  else ui().toggleSheet(id);
}
