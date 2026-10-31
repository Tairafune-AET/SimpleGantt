import { mkdtemp, readFile, readdir, rename, rm, writeFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, createStorage, MAX_BACKUPS } from '../../electron/storage';

// 日本語と空白を含むパスでも動くこと（SPEC 11 章）
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'research gantt テスト '));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function clock(start: Date) {
  let t = start.getTime();
  return {
    now: () => new Date(t),
    advance: (ms: number) => {
      t += ms;
    },
  };
}

const noSleep = () => Promise.resolve();

describe('storage', () => {
  it('ファイルが無ければ空の Workspace1（revision 1）を書き出して返す', async () => {
    const s = createStorage(dir, { sleep: noSleep });
    const f = await s.read();
    expect(f.workspace.name).toBe('Workspace1');
    expect(f.revision).toBe(1);
    expect(f.themes).toEqual([]);
    expect(f.tasks).toEqual([]);
    const text = await readFile(path.join(dir, 'gantt.json'), 'utf8');
    expect(JSON.parse(text)).toEqual(f);
    expect(text.charCodeAt(0)).toBe('{'.charCodeAt(0)); // BOM なし
  });

  it('revision が一致すれば +1 して保存し、不一致なら ConflictError', async () => {
    const s = createStorage(dir, { sleep: noSleep });
    const f = await s.read();
    const saved = await s.write({ ...f, workspace: { ...f.workspace, name: '新しい名前' } }, 1);
    expect(saved.revision).toBe(2);
    const onDisk = JSON.parse(await readFile(s.filePath, 'utf8')) as typeof f;
    expect(onDisk.workspace.name).toBe('新しい名前');
    expect(onDisk.revision).toBe(2);

    await expect(s.write(f, 1)).rejects.toBeInstanceOf(ConflictError);
    await expect(s.write(f, 1)).rejects.toMatchObject({ currentRevision: 2 });
  });

  it('不正な本文は書かない', async () => {
    const s = createStorage(dir, { sleep: noSleep });
    const f = await s.read();
    await expect(s.write({ ...f, tasks: [{ id: 'x' }] }, f.revision)).rejects.toThrow();
    await expect(s.write({ ...f, tasks: [] }, 99)).rejects.toBeInstanceOf(ConflictError);
    const onDisk = JSON.parse(await readFile(s.filePath, 'utf8')) as typeof f;
    expect(onDisk).toEqual(f);
  });

  it('EPERM / EBUSY は 50→100→200→400ms で再試行し、5 回目で諦める', async () => {
    const waits: number[] = [];
    let failures = 2;
    const s = createStorage(dir, {
      sleep: (ms) => {
        waits.push(ms);
        return Promise.resolve();
      },
      rename: async (a, b) => {
        if (failures-- > 0) throw Object.assign(new Error('busy'), { code: 'EBUSY' });
        await rename(a, b);
      },
    });
    await s.read();
    expect(waits).toEqual([50, 100]);

    waits.length = 0;
    failures = 99;
    const f = JSON.parse(await readFile(s.filePath, 'utf8')) as { revision: number };
    await expect(s.write(f, f.revision)).rejects.toMatchObject({ code: 'EBUSY' });
    expect(waits).toEqual([50, 100, 200, 400]);
    // 一時ファイルを残さない
    expect((await readdir(dir)).filter((n) => n.endsWith('.tmp'))).toEqual([]);
  });

  it('再試行しないエラーはすぐ投げる', async () => {
    const waits: number[] = [];
    const s = createStorage(dir, {
      sleep: (ms) => {
        waits.push(ms);
        return Promise.resolve();
      },
      rename: () => Promise.reject(Object.assign(new Error('nope'), { code: 'ENOSPC' })),
    });
    await expect(s.read()).rejects.toMatchObject({ code: 'ENOSPC' });
    expect(waits).toEqual([]);
  });

  it('バックアップは 10 分以上空いたときだけ、保存前の内容で作る', async () => {
    const c = clock(new Date(2026, 9, 30, 9, 0, 0));
    const s = createStorage(dir, { sleep: noSleep, now: c.now });
    let f = await s.read();
    const original = await readFile(s.filePath, 'utf8');

    f = await s.write(f, f.revision);
    const backups = () => readdir(path.join(dir, 'backups'));
    expect(await backups()).toEqual(['gantt-20261030-090000.json']);
    expect(await readFile(path.join(dir, 'backups', 'gantt-20261030-090000.json'), 'utf8')).toBe(
      original,
    );

    c.advance(9 * 60 * 1000);
    f = await s.write(f, f.revision);
    expect(await backups()).toHaveLength(1);

    c.advance(60 * 1000);
    await s.write(f, f.revision);
    expect(await backups()).toEqual(['gantt-20261030-090000.json', 'gantt-20261030-091000.json']);
  });

  it('バックアップは最大 50 個で古い順に消す', async () => {
    const s = createStorage(dir, { sleep: noSleep, now: () => new Date(2026, 9, 30, 12, 0, 0) });
    const f = await s.read();
    const bdir = path.join(dir, 'backups');
    await mkdir(bdir);
    for (let i = 0; i < MAX_BACKUPS; i++) {
      await writeFile(path.join(bdir, `gantt-20261001-${String(i).padStart(6, '0')}.json`), '{}');
    }
    await s.write(f, f.revision);
    const names = (await readdir(bdir)).sort();
    expect(names).toHaveLength(MAX_BACKUPS);
    expect(names[0]).toBe('gantt-20261001-000001.json');
    expect(names[names.length - 1]).toBe('gantt-20261030-120000.json');
  });
});
