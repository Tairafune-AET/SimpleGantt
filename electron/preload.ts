import { contextBridge, ipcRenderer } from 'electron';
import { APP_INFO_ARG, IPC, type AppInfo, type GanttApi } from '../src/lib/ganttApi';

// preload（SPEC A1）。sandbox で動くので、electron 以外を require しない 1 ファイルにビルドする。
// renderer には Node API も ipcRenderer そのものも渡さず、window.gantt の関数だけを公開する。

function argValue(prefix: string): string {
  const arg = process.argv.find((a) => a.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : '';
}

const appInfo: AppInfo = Object.freeze({
  version: argValue(APP_INFO_ARG.version),
  dataDir: argValue(APP_INFO_ARG.dataDir),
});

const api: GanttApi = {
  load: () => ipcRenderer.invoke(IPC.load),
  save: (file, expectedRevision) => ipcRenderer.invoke(IPC.save, file, expectedRevision),
  exportPng: (png, defaultName) => ipcRenderer.invoke(IPC.exportPng, png, defaultName),
  showInFolder: (path) => ipcRenderer.invoke(IPC.showInFolder, path),
  getAppInfo: () => appInfo,
};

contextBridge.exposeInMainWorld('gantt', api);
