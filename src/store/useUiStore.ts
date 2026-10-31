import { create } from 'zustand';
import { rangeIds, toggleGroup, toggleId } from './selection';
import { useGanttStore } from './useGanttStore';

// 画面だけの状態（選択・詳細シート・名前の編集・メニュー・日付カレンダー・トースト・位置の動き・検索）。
// 保存も Undo もしない。データ側で消えた ID はここからも外す。

export const TOAST_MS = 7000;
/** 位置の遷移を付ける時間（SPEC 10 章）。CSS の 0.26 秒より少し長く保つ */
export const ANIM_HOLD_MS = 320;
const NEW_ROW_MS = 300;

/** 開いている日付カレンダー。place は開いたボタンの場所（ツリーの行か詳細シートか） */
export interface CalendarState {
  taskId: string;
  field: 'start' | 'end';
  place: 'tree' | 'sheet';
}

/** 「＋」で作る種類（ツールバーの切替。この PC に覚えておく） */
export type AddKind = 'task' | 'milestone';
const ADD_KIND_KEY = 'rg-add-kind';

function loadAddKind(): AddKind {
  try {
    return localStorage.getItem(ADD_KIND_KEY) === 'milestone' ? 'milestone' : 'task';
  } catch {
    return 'task';
  }
}

export interface MenuState {
  taskId: string;
  x: number;
  y: number;
}

interface UiState {
  selection: string[];
  /** Shift+クリックの起点（最後に単独選択した行） */
  anchor: string | null;
  sheetId: string | null;
  /** インライン名前変更中のテーマ・タスク */
  editingId: string | null;
  /** 作成直後でフェードインさせる行 */
  newRowId: string | null;
  menu: MenuState | null;
  calendar: CalendarState | null;
  addKind: AddKind;
  toast: Toast | null;
  /** PNG エクスポート中（ボタンを「エクスポート中…」にして多重実行を防ぐ） */
  exporting: boolean;
  /** 押されるたびに 1 増える。App がこれを見て書き出しを始める */
  exportRequest: number;
  /** 位置の遷移を付けるタスク（操作したものだけ） */
  animIds: string[];
  query: string;
  /** ファイルが外部で更新され、再読込か上書きかを尋ねている */
  conflict: boolean;

  selectOnly: (id: string) => void;
  toggleSelect: (id: string) => void;
  selectRange: (id: string, order: readonly string[]) => void;
  toggleGroup: (ids: readonly string[]) => void;
  setSelection: (ids: string[]) => void;
  clearSelection: () => void;
  /** 開いているタスクなら閉じ、別のタスクなら中身を切り替えて単独選択する */
  toggleSheet: (id: string) => void;
  openSheet: (id: string) => void;
  closeSheet: () => void;
  startEditing: (id: string) => void;
  stopEditing: () => void;
  markNew: (id: string) => void;
  openMenu: (menu: MenuState) => void;
  closeMenu: () => void;
  /** 同じボタンからもう一度呼ぶと閉じる */
  toggleCalendar: (calendar: CalendarState) => void;
  closeCalendar: () => void;
  setAddKind: (kind: AddKind) => void;
  /** 既定の操作は「元に戻す」 */
  showToast: (text: string, action?: ToastAction) => void;
  hideToast: () => void;
  animate: (ids: string[]) => void;
  setQuery: (query: string) => void;
  setConflict: (conflict: boolean) => void;
  requestExport: () => void;
  setExporting: (exporting: boolean) => void;
}

/**
 * トーストの右のボタン。undo: 「元に戻す」（削除）、reveal: 「フォルダを開く」（エクスポートの保存後、SPEC A5）、
 * none: ボタンなし（お知らせだけ）
 */
export type ToastAction = { kind: 'undo' } | { kind: 'reveal'; path: string } | { kind: 'none' };

export interface Toast {
  key: number;
  text: string;
  action: ToastAction;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let animTimer: ReturnType<typeof setTimeout> | undefined;
let newRowTimer: ReturnType<typeof setTimeout> | undefined;

export const useUiStore = create<UiState>()((set, get) => ({
  selection: [],
  anchor: null,
  sheetId: null,
  editingId: null,
  newRowId: null,
  menu: null,
  calendar: null,
  addKind: loadAddKind(),
  toast: null,
  exporting: false,
  exportRequest: 0,
  animIds: [],
  query: '',
  conflict: false,

  selectOnly: (id) => set({ selection: [id], anchor: id, menu: null }),
  toggleSelect: (id) =>
    set((s) => ({ selection: toggleId(s.selection, id), anchor: id, menu: null })),
  selectRange: (id, order) =>
    set((s) => ({ selection: rangeIds(order, s.anchor, id), menu: null })),
  toggleGroup: (ids) =>
    set((s) => ({ selection: toggleGroup(s.selection, ids), anchor: ids.at(-1) ?? s.anchor })),
  setSelection: (ids) => set({ selection: ids }),
  clearSelection: () => set({ selection: [], menu: null }),

  toggleSheet: (id) => {
    if (get().sheetId === id) set({ sheetId: null, menu: null });
    else set({ sheetId: id, selection: [id], anchor: id, menu: null });
  },
  openSheet: (id) => set({ sheetId: id, selection: [id], anchor: id, menu: null }),
  closeSheet: () => set({ sheetId: null }),

  startEditing: (id) => set({ editingId: id, menu: null }),
  stopEditing: () => set({ editingId: null }),
  markNew: (id) => {
    clearTimeout(newRowTimer);
    set({ newRowId: id });
    newRowTimer = setTimeout(() => set({ newRowId: null }), NEW_ROW_MS);
  },

  openMenu: (menu) => set({ menu }),
  closeMenu: () => set({ menu: null }),
  toggleCalendar: (calendar) => {
    const cur = get().calendar;
    const same =
      cur?.taskId === calendar.taskId &&
      cur.field === calendar.field &&
      cur.place === calendar.place;
    set({ calendar: same ? null : calendar, menu: null });
  },
  closeCalendar: () => set({ calendar: null }),
  setAddKind: (addKind) => {
    set({ addKind });
    try {
      localStorage.setItem(ADD_KIND_KEY, addKind);
    } catch {
      // 保存できなくても今回の起動中は効く
    }
  },

  showToast: (text, action = { kind: 'undo' }) => {
    clearTimeout(toastTimer);
    set({ toast: { key: Date.now(), text, action } });
    toastTimer = setTimeout(() => set({ toast: null }), TOAST_MS);
  },
  hideToast: () => {
    clearTimeout(toastTimer);
    set({ toast: null });
  },

  animate: (ids) => {
    clearTimeout(animTimer);
    set({ animIds: ids });
    animTimer = setTimeout(() => set({ animIds: [] }), ANIM_HOLD_MS);
  },

  setQuery: (query) => set({ query }),
  setConflict: (conflict) => set(conflict ? { conflict, toast: null } : { conflict }),
  requestExport: () => set((s) => ({ exportRequest: s.exportRequest + 1 })),
  setExporting: (exporting) => set({ exporting }),
}));

// データ側から消えたタスク・テーマ（削除・Undo・作成の取り消し）を、選択・シート・編集からも外す
useGanttStore.subscribe((s, prev) => {
  if (s.doc === prev.doc || !s.doc) return;
  const taskIds = new Set(s.doc.tasks.map((t) => t.id));
  const themeIds = new Set(s.doc.themes.map((th) => th.id));
  const ui = useUiStore.getState();
  const selection = ui.selection.filter((id) => taskIds.has(id));
  const patch: Partial<UiState> = {};
  if (selection.length !== ui.selection.length) patch.selection = selection;
  if (ui.sheetId && !taskIds.has(ui.sheetId)) patch.sheetId = null;
  if (ui.menu && !taskIds.has(ui.menu.taskId)) patch.menu = null;
  if (ui.calendar && !taskIds.has(ui.calendar.taskId)) patch.calendar = null;
  if (ui.editingId && !taskIds.has(ui.editingId) && !themeIds.has(ui.editingId)) {
    patch.editingId = null;
  }
  if (ui.anchor && !taskIds.has(ui.anchor)) patch.anchor = null;
  if (Object.keys(patch).length) useUiStore.setState(patch);
});
