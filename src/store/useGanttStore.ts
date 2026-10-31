import { applyPatches, enablePatches, produceWithPatches, type Draft } from 'immer';
import { create } from 'zustand';
import { addDays, toDayNumber, type ISODate } from '../lib/date';
import {
  SCHEMA_VERSION,
  THEME_COLOR_CYCLE,
  type Appearance,
  type GanttFile,
  type Settings,
  type Status,
  type Task,
  type Theme,
  type Workspace,
  type Zoom,
} from '../model/types';
import { History, type HistoryEntry } from './history';

// ストア（SPEC 2 章・7 章）。更新はアクション関数経由に限り、各アクションは Undo 履歴に 1 エントリだけ積む。
// 外観・ズーム・折りたたみは表示の好みなので履歴に積まずに保存だけする（DECISIONS.md）。

enablePatches();

export interface GanttDoc {
  workspace: Workspace;
  themes: Theme[];
  tasks: Task[];
  settings: Settings;
}

export type LoadStatus = 'loading' | 'ready' | 'error';
export type SaveState = 'saved' | 'saving' | 'error';

export interface DateChange {
  id: string;
  start: ISODate;
  end: ISODate;
}

interface GanttState {
  status: LoadStatus;
  loadError: string | null;
  doc: GanttDoc | null;
  /** ファイル側の revision（保存に成功するたびに更新） */
  revision: number;
  /** doc を変えるたびに +1。自動保存の未保存判定に使う */
  version: number;
  canUndo: boolean;
  canRedo: boolean;
  /** 作成中（名前未確定）のテーマ・タスクの ID */
  creatingId: string | null;
  saveState: SaveState;
  saveError: string | null;

  load: (file: GanttFile) => void;
  failLoad: (message: string) => void;
  setSaveState: (saveState: SaveState, saveError?: string | null) => void;
  setRevision: (revision: number) => void;

  undo: () => void;
  redo: () => void;

  renameWorkspace: (name: string) => void;
  setAppearance: (appearance: Appearance) => void;
  setZoom: (zoom: Zoom) => void;
  setThemeCollapsed: (themeId: string, collapsed: boolean) => void;

  addTheme: () => string | null;
  /** kind が milestone なら開始 = 終了 = 今日、task なら今日から 7 日 */
  addTask: (themeId: string, today: ISODate, kind?: Task['kind']) => string | null;
  /** 作成中の項目の名前を確定する。空なら作成を取り消す */
  commitCreate: (id: string, name: string) => void;
  cancelCreate: (id: string) => void;

  renameTheme: (id: string, name: string) => void;
  renameTask: (id: string, name: string) => void;
  setTaskDates: (changes: DateChange[]) => boolean;
  shiftTasks: (ids: string[], days: number) => void;
  setStatus: (ids: string[], status: Status) => void;
  setNotes: (id: string, notes: string) => void;
  deleteTasks: (ids: string[]) => void;
  deleteTheme: (id: string) => void;
}

type Recipe = (draft: Draft<GanttDoc>) => void;

export function isValidSpan(kind: Task['kind'], start: ISODate, end: ISODate): boolean {
  if (kind === 'milestone') return start === end;
  return toDayNumber(start) <= toDayNumber(end);
}

function nextOrder(items: ReadonlyArray<{ order: number }>): number {
  return items.reduce((m, x) => Math.max(m, x.order + 1), 0);
}

export function toGanttFile(doc: GanttDoc, revision: number): GanttFile {
  return { schemaVersion: SCHEMA_VERSION, revision, ...doc };
}

export const useGanttStore = create<GanttState>()((set, get) => {
  const history = new History();
  // 作成中の項目の生成パッチ。名前の確定で 1 エントリにまとめて履歴に積む
  let pending: { id: string; entry: HistoryEntry } | null = null;

  function syncFlags() {
    return { canUndo: history.canUndo, canRedo: history.canRedo };
  }

  /** doc を変える。record=false なら履歴に積まない。変化がなければ null */
  function change(recipe: Recipe, record = true): HistoryEntry | null {
    const { doc, version } = get();
    if (!doc) return null;
    if (record) settlePending();
    const [next, patches, inverse] = produceWithPatches(doc, recipe);
    if (patches.length === 0) return null;
    const entry = { patches, inverse };
    if (record) history.push(entry);
    set({ doc: next, version: version + 1, ...syncFlags() });
    return entry;
  }

  /** 作成中のまま別の操作をしたら、その時点の内容で作成を確定して履歴に積む */
  function settlePending() {
    if (!pending) return;
    history.push(pending.entry);
    pending = null;
    set({ creatingId: null, ...syncFlags() });
  }

  function applyEntry(patchesOf: (e: HistoryEntry) => HistoryEntry['patches'], e: HistoryEntry) {
    const doc = get().doc;
    if (!doc) return;
    set({ doc: applyPatches(doc, patchesOf(e)), version: get().version + 1, ...syncFlags() });
  }

  function beginCreate(id: string, recipe: Recipe): string | null {
    settlePending();
    const entry = change(recipe, false);
    if (!entry) return null;
    pending = { id, entry };
    set({ creatingId: id });
    return id;
  }

  return {
    status: 'loading',
    loadError: null,
    doc: null,
    revision: 0,
    version: 0,
    canUndo: false,
    canRedo: false,
    creatingId: null,
    saveState: 'saved',
    saveError: null,

    load: (file) => {
      history.clear();
      pending = null;
      const { workspace, themes, tasks, settings } = file;
      set({
        status: 'ready',
        loadError: null,
        doc: { workspace, themes, tasks, settings },
        revision: file.revision,
        version: get().version + 1,
        creatingId: null,
        saveState: 'saved',
        saveError: null,
        ...syncFlags(),
      });
    },
    failLoad: (message) => set({ status: 'error', loadError: message }),
    setSaveState: (saveState, saveError = null) => set({ saveState, saveError }),
    setRevision: (revision) => set({ revision }),

    undo: () => {
      settlePending();
      const e = history.undo();
      if (e) applyEntry((x) => x.inverse, e);
    },
    redo: () => {
      settlePending();
      const e = history.redo();
      if (e) applyEntry((x) => x.patches, e);
    },

    renameWorkspace: (name) => {
      const v = name.trim();
      if (!v) return;
      change((d) => {
        d.workspace.name = v;
      });
    },
    setAppearance: (appearance) => {
      change((d) => {
        d.settings.appearance = appearance;
      }, false);
    },
    setZoom: (zoom) => {
      change((d) => {
        d.settings.zoom = zoom;
      }, false);
    },
    setThemeCollapsed: (themeId, collapsed) => {
      change((d) => {
        const th = d.themes.find((x) => x.id === themeId);
        if (th) th.collapsed = collapsed;
      }, false);
    },

    addTheme: () => {
      const doc = get().doc;
      if (!doc) return null;
      const id = crypto.randomUUID();
      const color = THEME_COLOR_CYCLE[doc.themes.length % THEME_COLOR_CYCLE.length] ?? 'c4';
      return beginCreate(id, (d) => {
        d.themes.push({ id, name: '', color, order: nextOrder(d.themes), collapsed: false });
      });
    },
    addTask: (themeId, today, kind = 'task') => {
      const doc = get().doc;
      if (!doc?.themes.some((th) => th.id === themeId)) return null;
      const id = crypto.randomUUID();
      return beginCreate(id, (d) => {
        const th = d.themes.find((x) => x.id === themeId);
        if (th) th.collapsed = false;
        d.tasks.push({
          id,
          themeId,
          name: '',
          kind,
          start: today,
          end: kind === 'milestone' ? today : addDays(today, 6),
          status: 'todo',
          order: nextOrder(d.tasks.filter((t) => t.themeId === themeId)),
        });
      });
    },
    commitCreate: (id, name) => {
      if (pending?.id !== id) return;
      const v = name.trim();
      if (!v) {
        get().cancelCreate(id);
        return;
      }
      const created = pending.entry;
      pending = null;
      const renamed = change((d) => {
        const item = d.tasks.find((t) => t.id === id) ?? d.themes.find((th) => th.id === id);
        if (item) item.name = v;
      }, false);
      history.push({
        patches: [...created.patches, ...(renamed?.patches ?? [])],
        inverse: [...(renamed?.inverse ?? []), ...created.inverse],
      });
      set({ creatingId: null, ...syncFlags() });
    },
    cancelCreate: (id) => {
      if (pending?.id !== id) return;
      const created = pending.entry;
      pending = null;
      set({ creatingId: null });
      applyEntry((x) => x.inverse, created);
    },

    renameTheme: (id, name) => {
      const v = name.trim();
      if (!v) return;
      change((d) => {
        const th = d.themes.find((x) => x.id === id);
        if (th) th.name = v;
      });
    },
    renameTask: (id, name) => {
      const v = name.trim();
      if (!v) return;
      change((d) => {
        const t = d.tasks.find((x) => x.id === id);
        if (t) t.name = v;
      });
    },
    setTaskDates: (changes) => {
      const doc = get().doc;
      if (!doc) return false;
      const ok = changes.every((c) => {
        const t = doc.tasks.find((x) => x.id === c.id);
        return t !== undefined && isValidSpan(t.kind, c.start, c.end);
      });
      if (!ok) return false;
      change((d) => {
        for (const c of changes) {
          const t = d.tasks.find((x) => x.id === c.id);
          if (t) {
            t.start = c.start;
            t.end = c.end;
          }
        }
      });
      return true;
    },
    shiftTasks: (ids, days) => {
      if (days === 0) return;
      change((d) => {
        for (const t of d.tasks) {
          if (!ids.includes(t.id)) continue;
          t.start = addDays(t.start, days);
          t.end = addDays(t.end, days);
        }
      });
    },
    setStatus: (ids, status) => {
      change((d) => {
        for (const t of d.tasks) if (ids.includes(t.id)) t.status = status;
      });
    },
    setNotes: (id, notes) => {
      change((d) => {
        const t = d.tasks.find((x) => x.id === id);
        if (!t) return;
        if (notes) t.notes = notes;
        else delete t.notes;
      });
    },
    deleteTasks: (ids) => {
      change((d) => {
        d.tasks = d.tasks.filter((t) => !ids.includes(t.id));
      });
    },
    deleteTheme: (id) => {
      change((d) => {
        d.themes = d.themes.filter((th) => th.id !== id);
        d.tasks = d.tasks.filter((t) => t.themeId !== id);
      });
    },
  };
});
