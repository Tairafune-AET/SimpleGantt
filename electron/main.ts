import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  screen,
  session,
  shell,
  type IpcMainInvokeEvent,
} from 'electron';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ZodError } from 'zod';
import { APP_INFO_ARG, CONFLICT, IPC } from '../src/lib/ganttApi';
import type { GanttFile } from '../src/model/types';
import { APP_HOST, APP_SCHEME, APP_URL, handleAppScheme, registerAppScheme } from './appProtocol';
import { PRODUCTION_CSP } from './csp';
import { checkPngArgs, createExportSettings, withPngExtension } from './exportFile';
import { applyChromiumSwitches, lockDownNavigation, lockDownSession } from './networkGuard';
import { ConflictError, createStorage, type StorageDeps } from './storage';
import { MIN_SIZE, resolveWindowState } from './windowState';

// Electron の main プロセス（SPEC A1・A2・A3）。ウィンドウ、単一起動、外部通信の遮断、IPC、ファイル I/O。

const APP_NAME = 'Research Gantt';
const APP_USER_MODEL_ID = 'jp.local.research-gantt';
/** 開発時だけ。scripts/dev.mjs が渡す Vite の dev サーバー（127.0.0.1） */
const devServerUrl = app.isPackaged ? undefined : process.env.RG_DEV_SERVER_URL;

/** 読み込んでよい URL: app://research-gantt/ と devtools:、開発時だけ 127.0.0.1 の dev サーバー（SPEC A2） */
function isAllowedUrl(url: string): boolean {
  if (url.startsWith(`${APP_SCHEME}://${APP_HOST}/`) || url.startsWith('devtools://')) return true;
  if (!devServerUrl) return false;
  const ws = devServerUrl.replace(/^http/, 'ws');
  return [devServerUrl, ws].some((base) => url === base || url.startsWith(`${base}/`));
}

// ── 保存先: %APPDATA%\Research Gantt。e2e だけ未パッケージ時に環境変数で差し替える ──
app.setName(APP_NAME);
const userDataOverride = app.isPackaged ? undefined : process.env.RG_USER_DATA_DIR;
app.setPath('userData', userDataOverride ?? path.join(app.getPath('appData'), APP_NAME));
const dataDir = app.getPath('userData');
const windowStateFile = path.join(dataDir, 'window-state.json');
// Chromium のキャッシュ類（Cache・GPUCache・Local Storage など）は Chromium\ にまとめ、
// gantt.json・backups・window-state.json と分ける（DECISIONS.md 2026-10-30）
app.setPath('sessionData', path.join(dataDir, 'Chromium'));

app.setAppUserModelId(APP_USER_MODEL_ID);
registerAppScheme();
// 外部通信の遮断（SPEC A2）: Chromium の起動スイッチと、すべての画面での遷移・新規ウィンドウの禁止
applyChromiumSwitches();
lockDownNavigation(isAllowedUrl);

// ── 単一起動: 2 つ目は既存のウィンドウを前面に出して終わる ──
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  void app.whenReady().then(start);
}

app.on('window-all-closed', () => app.quit());

async function makeInitial(): Promise<StorageDeps['makeInitial'] | undefined> {
  // 開発で `npm run dev -- --seed` のときだけ seed を使う。本番ビルドではこの枝ごと消える
  if (__DEV__ && process.argv.includes('--seed')) {
    const { createSeed } = await import('../src/model/seed');
    return (nowIso) => createSeed(nowIso);
  }
  return undefined;
}

async function start(): Promise<void> {
  Menu.setApplicationMenu(null);
  lockDownSession(session.defaultSession, isAllowedUrl);
  handleAppScheme(path.join(__dirname, '..', 'dist'), {
    'Content-Security-Policy': PRODUCTION_CSP,
  });

  const initial = await makeInitial();
  const storage = createStorage(dataDir, initial ? { makeInitial: initial } : {});
  const win = createWindow();
  registerIpc(win, storage);

  if (devServerUrl) await win.loadURL(devServerUrl);
  else await win.loadURL(APP_URL);
}

function createWindow(): BrowserWindow {
  let saved: unknown;
  try {
    saved = JSON.parse(readFileSync(windowStateFile, 'utf8'));
  } catch {
    saved = undefined;
  }
  const state = resolveWindowState(
    saved,
    screen.getAllDisplays().map((d) => d.workArea),
    screen.getPrimaryDisplay().workArea,
  );

  const win = new BrowserWindow({
    title: APP_NAME,
    x: state.x,
    y: state.y,
    width: state.width,
    height: state.height,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    // ウィンドウとタスクバーのアイコン（SPEC A6）。build/icon.ico を scripts/build-electron.mjs が横に置く
    icon: path.join(__dirname, 'icon.ico'),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged,
      additionalArguments: [
        `${APP_INFO_ARG.version}${app.getVersion()}`,
        `${APP_INFO_ARG.dataDir}${dataDir}`,
      ],
    },
  });
  if (state.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());

  // 位置・サイズ・最大化を閉じるときに保存する（最大化中は元の大きさを覚える）
  win.on('close', () => {
    const b = win.getNormalBounds();
    try {
      mkdirSync(dataDir, { recursive: true });
      writeFileSync(
        windowStateFile,
        JSON.stringify({ ...b, maximized: win.isMaximized() }, null, 2) + '\n',
        'utf8',
      );
    } catch (e) {
      console.warn('[window-state]', e);
    }
  });

  if (app.isPackaged) lockDownShortcuts(win);
  return win;
}

/** 本番では再読込（Ctrl+R / F5）と表示倍率の変更（Ctrl+ホイール / Ctrl+±）を効かせない */
function lockDownShortcuts(win: BrowserWindow): void {
  const wc = win.webContents;
  wc.setVisualZoomLevelLimits(1, 1);
  wc.on('zoom-changed', () => wc.setZoomLevel(0));
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = input.key.toLowerCase();
    const reload = key === 'f5' || (input.control && key === 'r');
    const zoom = input.control && ['+', '-', '=', '0', ';'].includes(key);
    if (reload || zoom) event.preventDefault();
  });
}

/** IPC の受け口は SPEC A1 の表のものだけ。送り主が自分の画面かも確かめる */
function registerIpc(win: BrowserWindow, storage: ReturnType<typeof createStorage>): void {
  const trusted = (event: IpcMainInvokeEvent): boolean => {
    const url = event.senderFrame?.url ?? '';
    return (
      event.sender === win.webContents &&
      (url.startsWith(`${APP_SCHEME}://${APP_HOST}/`) ||
        (devServerUrl !== undefined && url.startsWith(devServerUrl)))
    );
  };

  // 未保存のまま閉じようとしたら renderer が beforeunload で止めて保存を急ぐ。
  // 止められたことを覚えておき、保存が済んだら改めて閉じる（v1.0 の警告の置き換え）
  let closeRequested = false;
  win.webContents.on('will-prevent-unload', () => {
    closeRequested = true;
  });

  ipcMain.handle(IPC.load, async (event) => {
    if (!trusted(event)) throw new Error('forbidden');
    return storage.read();
  });

  // PNG エクスポート（SPEC A5）。「フォルダを開く」は、このアプリが書き出したファイルにだけ効かせる
  const exportSettings = createExportSettings(dataDir);
  const exported = new Set<string>();

  ipcMain.handle(IPC.exportPng, async (event, png: unknown, defaultName: unknown) => {
    if (!trusted(event)) throw new Error('forbidden');
    const args = checkPngArgs(png, defaultName);
    const dir = (await exportSettings.lastDir()) ?? app.getPath('pictures');
    const result = await dialog.showSaveDialog(win, {
      defaultPath: path.join(dir, args.name),
      filters: [{ name: 'PNG 画像', extensions: ['png'] }],
      properties: ['showOverwriteConfirmation'],
    });
    if (result.canceled || !result.filePath) return null;
    const target = withPngExtension(result.filePath);
    await writeFile(target, args.png);
    exported.add(target);
    try {
      await exportSettings.rememberDir(path.dirname(target));
    } catch (e) {
      console.warn('[settings]', e);
    }
    return { path: target };
  });

  ipcMain.handle(IPC.showInFolder, async (event, file: unknown) => {
    if (!trusted(event)) throw new Error('forbidden');
    if (typeof file !== 'string' || !exported.has(file)) throw new Error('開けないパスです');
    shell.showItemInFolder(file);
  });

  ipcMain.handle(IPC.save, async (event, file: unknown, expectedRevision: unknown) => {
    if (!trusted(event)) throw new Error('forbidden');
    if (
      typeof expectedRevision !== 'number' ||
      !Number.isInteger(expectedRevision) ||
      expectedRevision < 0
    ) {
      throw new Error('expectedRevision が不正です');
    }
    try {
      const saved: GanttFile = await storage.write(file, expectedRevision);
      if (closeRequested) {
        // もう一度閉じてみる。まだ未保存があれば renderer がまた止め、次の保存の後に閉じる
        closeRequested = false;
        setImmediate(() => win.close());
      }
      return { revision: saved.revision };
    } catch (e) {
      if (e instanceof ConflictError) throw new Error(CONFLICT);
      if (e instanceof ZodError) throw new Error('保存する内容が不正です');
      throw e;
    }
  });
}
