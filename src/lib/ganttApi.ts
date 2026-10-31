import type { GanttFile } from '../model/types';

// preload が contextBridge で公開する window.gantt（SPEC A1）。renderer から main への受け口はこれだけ。
// main・preload・renderer の 3 者で同じ名前と形を使う。

export const IPC = {
  load: 'gantt:load',
  save: 'gantt:save',
  exportPng: 'gantt:exportPng',
  showInFolder: 'gantt:showInFolder',
} as const;

/** 保存で revision が一致しなかったときのエラーの印。main が投げ、renderer が見分ける */
export const CONFLICT = 'CONFLICT';

/** preload に追加引数で渡す表示用の情報（同期で返すため起動時に渡しておく） */
export const APP_INFO_ARG = {
  version: '--rg-version=',
  dataDir: '--rg-data-dir=',
} as const;

export interface AppInfo {
  version: string;
  dataDir: string;
}

export interface GanttApi {
  /** データファイルを読む。無ければ初期データ（空の Workspace1）を作って返す */
  load(): Promise<GanttFile>;
  /** ファイル側の revision が expectedRevision と一致すれば保存して新しい revision を返す。不一致なら CONFLICT */
  save(file: GanttFile, expectedRevision: number): Promise<{ revision: number }>;
  /**
   * PNG を保存ダイアログで選んだ場所に書く（SPEC A5）。既定のフォルダは前回保存したフォルダ（初回はピクチャ）。
   * キャンセルなら null
   */
  exportPng(png: Uint8Array, defaultName: string): Promise<{ path: string } | null>;
  /** エクスプローラーでファイルを選んだ状態で開く。このアプリが書き出したファイルだけ */
  showInFolder(path: string): Promise<void>;
  /** 版数とデータフォルダ（表示用） */
  getAppInfo(): AppInfo;
}

declare global {
  interface Window {
    /** Electron の preload が公開する。ブラウザで直接開いたときは無い */
    gantt?: GanttApi;
  }
}

/** invoke のエラーは「Error invoking remote method …: Error: CONFLICT」の形で届く */
export function isConflictError(e: unknown): boolean {
  return e instanceof Error && e.message.includes(CONFLICT);
}
