// データモデル（SPEC 3 章）。進捗率・依存関係のフィールドは持たない

export type ISODate = string; // 'YYYY-MM-DD'
export type ColorKey = 'c1' | 'c2' | 'c3' | 'c4';
export type Status = 'todo' | 'doing' | 'hold' | 'done';
export type TaskKind = 'task' | 'milestone';
export type Appearance = 'system' | 'light' | 'dark';
export type Zoom = 'day' | 'week' | 'month' | 'quarter';

export const SCHEMA_VERSION = 2;

export interface Workspace {
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  appearance: Appearance;
  zoom: Zoom;
}

export interface Theme {
  id: string;
  name: string;
  color: ColorKey;
  order: number;
  collapsed: boolean;
}

export interface Task {
  id: string;
  themeId: string;
  name: string;
  kind: TaskKind;
  start: ISODate;
  end: ISODate; // 両端含む。milestone では start と同じ
  status: Status;
  notes?: string; // Markdown
  order: number; // Theme 内の並び
}

export interface GanttFile {
  schemaVersion: typeof SCHEMA_VERSION;
  revision: number; // 保存ごとに +1（外部更新の検出用）
  workspace: Workspace;
  themes: Theme[];
  tasks: Task[];
  settings: Settings;
}

/** 新規 Theme の色は既存数に応じて c4 → c2 → c1 → c3 の順に循環する */
export const THEME_COLOR_CYCLE: readonly ColorKey[] = ['c4', 'c2', 'c1', 'c3'];

export const DEFAULT_WORKSPACE_NAME = '275GHz TWT development';
