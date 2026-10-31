import { describe, expect, it } from 'vitest';
import { migrate } from '../../src/model/migrate';
import { parseGanttFile, serializeGanttFile } from '../../src/model/schema';
import { createSeed } from '../../src/model/seed';
import type { GanttFile } from '../../src/model/types';

const NOW = '2026-10-30T01:00:00.000Z';

function seq() {
  let i = 0;
  return () => `id-${++i}`;
}

describe('seed', () => {
  it('研究テーマ1 と 8 件、マイルストーンは start = end', () => {
    const f = createSeed(NOW, seq());
    expect(f.workspace.name).toBe('275GHz TWT development');
    expect(f.themes).toHaveLength(1);
    expect(f.themes[0]?.color).toBe('c4');
    expect(f.tasks).toHaveLength(8);
    const ms = f.tasks.filter((t) => t.kind === 'milestone');
    expect(ms).toHaveLength(1);
    expect(ms[0]?.start).toBe(ms[0]?.end);
    expect(() => parseGanttFile(f)).not.toThrow();
  });
});

describe('zod スキーマ', () => {
  const base = () => createSeed(NOW, seq());

  it('start > end を拒否する', () => {
    const f = base();
    f.tasks[0] = { ...f.tasks[0]!, start: '2026-10-09', end: '2026-10-08' };
    expect(() => parseGanttFile(f)).toThrow(/start ≤ end/);
  });

  it('milestone の start ≠ end を拒否する', () => {
    const f = base();
    f.tasks[7] = { ...f.tasks[7]!, end: '2026-12-25' };
    expect(() => parseGanttFile(f)).toThrow(/milestone/);
  });

  it('実在しない日付・存在しないテーマ・重複 ID を拒否する', () => {
    const a = base();
    a.tasks[0] = { ...a.tasks[0]!, start: '2026-02-30' };
    expect(() => parseGanttFile(a)).toThrow();

    const b = base();
    b.tasks[0] = { ...b.tasks[0]!, themeId: 'nope' };
    expect(() => parseGanttFile(b)).toThrow(/存在しないテーマ/);

    const c = base();
    c.tasks[1] = { ...c.tasks[1]!, id: c.tasks[0]!.id };
    expect(() => parseGanttFile(c)).toThrow(/重複/);
  });

  it('未知のキーは落とす', () => {
    const f = { ...base(), extra: 1 } as GanttFile & { extra: number };
    expect('extra' in parseGanttFile(f)).toBe(false);
  });
});

describe('serializeGanttFile', () => {
  it('2 スペース・キー順固定・LF・末尾改行', () => {
    const f = createSeed(NOW, seq());
    // キーの順番を崩して渡す
    const shuffled = {
      settings: { zoom: f.settings.zoom, appearance: f.settings.appearance },
      tasks: f.tasks.map((t) => ({ ...t, order: t.order, id: t.id })),
      themes: f.themes,
      workspace: f.workspace,
      revision: f.revision,
      schemaVersion: f.schemaVersion,
    } as GanttFile;
    const text = serializeGanttFile(shuffled);
    expect(text).toBe(serializeGanttFile(f));
    expect(text.endsWith('}\n')).toBe(true);
    expect(text.includes('\r')).toBe(false);
    expect(Object.keys(JSON.parse(text) as object)).toEqual([
      'schemaVersion',
      'revision',
      'workspace',
      'themes',
      'tasks',
      'settings',
    ]);
    expect(text.split('\n')[1]).toBe('  "schemaVersion": 2,');
  });
});

describe('migrate', () => {
  it('v2 はそのまま', () => {
    const f = createSeed(NOW, seq());
    const r = migrate(JSON.parse(JSON.stringify(f)), NOW);
    expect(r.migrated).toBe(false);
    expect(r.file).toEqual(f);
  });

  it('v1 の progress / dependencies を捨て、blocked を hold に読み替える', () => {
    const v1 = {
      schemaVersion: 1,
      workspace: { name: 'old', createdAt: 'a', updatedAt: 'b' },
      themes: [{ id: 'th', name: 'T', color: 'c2' }],
      tasks: [
        {
          id: 't1',
          themeId: 'th',
          name: 'A',
          kind: 'task',
          start: '2026-10-01',
          end: '2026-10-05',
          status: 'blocked',
          progress: 40,
          dependencies: ['t2'],
        },
        {
          id: 't2',
          themeId: 'th',
          name: 'B',
          start: '2026-10-06',
          end: '2026-10-06',
          status: 'done',
          notes: 'memo',
        },
      ],
    };
    const r = migrate(v1, NOW);
    expect(r.migrated).toBe(true);
    expect(r.file.schemaVersion).toBe(2);
    expect(r.file.revision).toBe(0);
    expect(r.file.workspace.name).toBe('old');
    expect(r.file.themes[0]).toEqual({
      id: 'th',
      name: 'T',
      color: 'c2',
      order: 0,
      collapsed: false,
    });
    expect(r.file.tasks[0]).toEqual({
      id: 't1',
      themeId: 'th',
      name: 'A',
      kind: 'task',
      start: '2026-10-01',
      end: '2026-10-05',
      status: 'hold',
      order: 0,
    });
    expect(r.file.tasks[1]?.notes).toBe('memo');
    expect(r.file.tasks[1]?.kind).toBe('task');
    expect(r.file.settings).toEqual({ appearance: 'system', zoom: 'week' });
  });

  it('未対応の版は拒否する', () => {
    expect(() => migrate({ schemaVersion: 3 }, NOW)).toThrow(/未対応/);
    expect(() => migrate([], NOW)).toThrow();
  });
});
