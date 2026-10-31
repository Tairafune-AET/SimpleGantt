import { parseGanttFile } from '../model/schema';
import type { GanttFile } from '../model/types';
import { toGanttFile, useGanttStore } from '../store/useGanttStore';
import { useUiStore } from '../store/useUiStore';
import { isConflictError, type GanttApi } from './ganttApi';

// gantt.json との読み書きと自動保存（SPEC 11 章・A1・A3）。読み書きは main プロセスが行い、ここからは
// preload の window.gantt（IPC）だけを呼ぶ。確定した変更から 800ms のデバウンスで保存する。
// 保存時に revision が合わなかった（ファイルが外で書き換えられた）ときは「再読込／自分の変更で上書き」を尋ねる。
// 外部更新の定期確認は、単一起動になったので行わない（DECISIONS.md 2026-10-30 確認 4）。

export const AUTOSAVE_DELAY_MS = 800;
const CONFLICT_MESSAGE = 'ファイルが外部で更新されました';

function api(): GanttApi {
  if (!window.gantt) {
    throw new Error('Research Gantt のアプリから開いてください（ブラウザでは保存できません）');
  }
  return window.gantt;
}

export async function fetchData(): Promise<GanttFile> {
  // main でも検証しているが、型を確かめてキー順をそろえる
  return parseGanttFile(await api().load());
}

let savedVersion = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let inflight: Promise<void> | null = null;

export function hasUnsavedChanges(): boolean {
  const s = useGanttStore.getState();
  return s.status === 'ready' && s.version !== savedVersion;
}

function showConflict(): void {
  useUiStore.getState().setConflict(true);
  useGanttStore.getState().setSaveState('error', CONFLICT_MESSAGE);
}

/** 読んだ内容でストアを置き換える。読んだ内容は保存済みとして扱う */
function loadFile(file: GanttFile): void {
  // load() は version を 1 進めるので、先に保存済み版として覚えておく
  savedVersion = useGanttStore.getState().version + 1;
  useGanttStore.getState().load(file);
}

function flush(): Promise<void> {
  clearTimeout(timer);
  if (inflight) return inflight;
  const s = useGanttStore.getState();
  if (!s.doc || s.status !== 'ready' || s.version === savedVersion) return Promise.resolve();
  // 再読込か上書きかを尋ねている間は送らない
  if (useUiStore.getState().conflict) return Promise.resolve();

  const version = s.version;
  const file = toGanttFile(s.doc, s.revision);
  s.setSaveState('saving');
  inflight = (async () => {
    try {
      const { revision } = await api().save(file, file.revision);
      savedVersion = version;
      useGanttStore.getState().setRevision(revision);
      useGanttStore.getState().setSaveState(hasUnsavedChanges() ? 'saving' : 'saved');
    } catch (e) {
      if (isConflictError(e)) {
        showConflict();
      } else {
        console.error('[autosave]', e);
        useGanttStore.getState().setSaveState('error', e instanceof Error ? e.message : String(e));
      }
      return;
    } finally {
      inflight = null;
    }
    // 保存中に入った変更を続けて保存する
    if (hasUnsavedChanges()) schedule();
  })();
  return inflight;
}

function schedule(): void {
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
}

/** 保存エラー表示のクリックで再送する */
export function retrySave(): void {
  void flush();
}

/** 「再読込」: 自分の未保存の変更を捨ててファイルの内容にする */
export async function resolveConflictByReload(): Promise<void> {
  try {
    loadFile(await fetchData());
    useUiStore.getState().setConflict(false);
  } catch (e) {
    useGanttStore.getState().setSaveState('error', e instanceof Error ? e.message : String(e));
  }
}

/** 「自分の変更で上書き」: ファイル側の revision に合わせて自分の内容を保存し直す */
export async function resolveConflictByOverwrite(): Promise<void> {
  try {
    const onDisk = await fetchData();
    useGanttStore.getState().setRevision(onDisk.revision);
    useUiStore.getState().setConflict(false);
    // 未保存の変更がなくても、自分の内容で書き直す
    savedVersion = -1;
    await flush();
  } catch (e) {
    useGanttStore.getState().setSaveState('error', e instanceof Error ? e.message : String(e));
  }
}

/** 読み込んで自動保存を始める。戻り値で停止 */
export function startPersistence(): () => void {
  let stopped = false;

  void fetchData()
    .then((file) => {
      if (!stopped) loadFile(file);
    })
    .catch((e: unknown) => {
      if (!stopped) useGanttStore.getState().failLoad(e instanceof Error ? e.message : String(e));
    });

  const unsubscribe = useGanttStore.subscribe((s, prev) => {
    if (s.version === prev.version || s.status !== 'ready' || s.version === savedVersion) return;
    // 未保存の変更があれば、デバウンス中も「保存中…」を出す
    if (s.saveState !== 'saving' && !useUiStore.getState().conflict) s.setSaveState('saving');
    schedule();
  });

  // 未保存のまま閉じようとしたら、閉じるのを止めてすぐ保存する。main は保存が済んだら改めて閉じる。
  // 保存できない状態（保存エラー・外部更新の確認中）では止めずに閉じる（閉じられなくなるのを防ぐ）
  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    const blocked =
      useUiStore.getState().conflict || useGanttStore.getState().saveState === 'error';
    if (blocked || (!hasUnsavedChanges() && !inflight)) return;
    void flush();
    e.preventDefault();
    e.returnValue = '';
  };
  window.addEventListener('beforeunload', onBeforeUnload);

  return () => {
    stopped = true;
    clearTimeout(timer);
    unsubscribe();
    window.removeEventListener('beforeunload', onBeforeUnload);
  };
}
