import * as fsp from 'node:fs/promises';
import path from 'node:path';
import { createInitialFile } from '../src/model/initial';
import { migrate } from '../src/model/migrate';
import { parseGanttFile, serializeGanttFile } from '../src/model/schema';
import type { GanttFile } from '../src/model/types';

// gantt.json の読み書き（SPEC 11 章・A3）。main プロセスで動く。保存先は %APPDATA%\Research Gantt。
// 書込みは「一時ファイル → rename」。Windows のウイルス対策や OneDrive が一時的にファイルを掴んだときの
// EPERM / EBUSY / EACCES は 50 → 100 → 200 → 400ms の間隔で最大 4 回再試行する。

export const DATA_FILE = 'gantt.json';
export const BACKUP_DIR = 'backups';
export const BACKUP_INTERVAL_MS = 10 * 60 * 1000;
export const MAX_BACKUPS = 50;
const RETRY_DELAYS_MS = [50, 100, 200, 400];
const RETRYABLE = new Set(['EPERM', 'EBUSY', 'EACCES']);
const BACKUP_RE = /^gantt-(\d{8})-(\d{6})\.json$/;

export interface StorageDeps {
  rename: (from: string, to: string) => Promise<void>;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  /** gantt.json が無いときに作る内容。既定は空の Workspace1（開発の --seed のときだけ差し替える） */
  makeInitial: (nowIso: string) => GanttFile;
}

const defaultDeps: StorageDeps = {
  rename: (from, to) => fsp.rename(from, to),
  now: () => new Date(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  makeInitial: createInitialFile,
};

export class ConflictError extends Error {
  constructor(readonly currentRevision: number) {
    super(`revision が一致しません（ファイル側: ${currentRevision}）`);
  }
}

function errorCode(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null && 'code' in e ? String(e.code) : undefined;
}

function pad(n: number, w = 2): string {
  return String(n).padStart(w, '0');
}

/** バックアップ名に使うローカル時刻 YYYYMMDD-HHmmss */
function stamp(d: Date): string {
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

function stampToTime(name: string): number | null {
  const m = BACKUP_RE.exec(name);
  if (!m?.[1] || !m[2]) return null;
  const [d, t] = [m[1], m[2]];
  return new Date(
    Number(d.slice(0, 4)),
    Number(d.slice(4, 6)) - 1,
    Number(d.slice(6, 8)),
    Number(t.slice(0, 2)),
    Number(t.slice(2, 4)),
    Number(t.slice(4, 6)),
  ).getTime();
}

export function createStorage(dataDir: string, deps: Partial<StorageDeps> = {}) {
  const { rename, now, sleep, makeInitial } = { ...defaultDeps, ...deps };
  const filePath = path.join(dataDir, DATA_FILE);
  const backupDir = path.join(dataDir, BACKUP_DIR);
  // 同時に来た保存を 1 本ずつ処理する
  let queue: Promise<unknown> = Promise.resolve();

  function serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = queue.then(fn, fn);
    queue = run.catch(() => undefined);
    return run;
  }

  async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fn();
      } catch (e) {
        const delay = RETRY_DELAYS_MS[attempt];
        if (delay === undefined || !RETRYABLE.has(errorCode(e) ?? '')) throw e;
        await sleep(delay);
      }
    }
  }

  async function writeAtomic(text: string): Promise<void> {
    await fsp.mkdir(dataDir, { recursive: true });
    const tmp = path.join(dataDir, `.${DATA_FILE}.${process.pid}.${Date.now()}.tmp`);
    await withRetry(() => fsp.writeFile(tmp, text, { encoding: 'utf8' }));
    try {
      await withRetry(() => rename(tmp, filePath));
    } catch (e) {
      await fsp.rm(tmp, { force: true });
      throw e;
    }
  }

  async function readRaw(): Promise<string | null> {
    try {
      return await withRetry(() => fsp.readFile(filePath, 'utf8'));
    } catch (e) {
      if (errorCode(e) === 'ENOENT') return null;
      throw e;
    }
  }

  /** 直近のバックアップが 10 分以上前なら、いまのファイルを backups/ に写す。最大 50 個 */
  async function backupIfDue(): Promise<void> {
    await fsp.mkdir(backupDir, { recursive: true });
    const names = (await fsp.readdir(backupDir)).filter((n) => BACKUP_RE.test(n)).sort();
    const latest = names.length ? stampToTime(names[names.length - 1] ?? '') : null;
    const t = now();
    if (latest !== null && t.getTime() - latest < BACKUP_INTERVAL_MS) return;

    const name = `gantt-${stamp(t)}.json`;
    if (!names.includes(name)) {
      await withRetry(() => fsp.copyFile(filePath, path.join(backupDir, name)));
      names.push(name);
    }
    for (const old of names.slice(0, Math.max(0, names.length - MAX_BACKUPS))) {
      await fsp.rm(path.join(backupDir, old), { force: true });
    }
  }

  return {
    filePath,

    /** ファイルを返す。無ければ初期データ（空の Workspace1）を書き出す。古い schemaVersion は migrate() を通す */
    read(): Promise<GanttFile> {
      return serial(async () => {
        const text = await readRaw();
        if (text === null) {
          const initial = makeInitial(now().toISOString());
          await writeAtomic(serializeGanttFile(initial));
          return initial;
        }
        return migrate(JSON.parse(text), now().toISOString()).file;
      });
    },

    /**
     * ファイル側の revision が expectedRevision と一致すれば +1 して保存し、保存した内容を返す。
     * 不一致なら ConflictError。本文が不正なら ZodError
     */
    write(body: unknown, expectedRevision: number): Promise<GanttFile> {
      return serial(async () => {
        const incoming = parseGanttFile(body);
        const text = await readRaw();
        const current = text === null ? null : migrate(JSON.parse(text), now().toISOString()).file;
        const currentRevision = current?.revision ?? 0;
        if (expectedRevision !== currentRevision) throw new ConflictError(currentRevision);

        if (text !== null) await backupIfDue();
        const next: GanttFile = {
          ...incoming,
          revision: currentRevision + 1,
          workspace: { ...incoming.workspace, updatedAt: now().toISOString() },
        };
        await writeAtomic(serializeGanttFile(next));
        return next;
      });
    },
  };
}

export type Storage = ReturnType<typeof createStorage>;
