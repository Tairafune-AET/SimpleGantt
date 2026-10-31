import { beforeEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../src/model/seed';
import { HISTORY_LIMIT } from '../../src/store/history';
import { useGanttStore } from '../../src/store/useGanttStore';

const store = () => useGanttStore.getState();
const doc = () => {
  const d = store().doc;
  if (!d) throw new Error('未読込');
  return d;
};
const themeId = () => doc().themes[0]!.id;

beforeEach(() => {
  store().load(createSeed('2026-10-30T00:00:00.000Z'));
});

describe('Undo / Redo', () => {
  it('ワークスペース名の変更を戻してやり直せる', () => {
    store().renameWorkspace('  新しい名前 ');
    expect(doc().workspace.name).toBe('新しい名前');
    store().undo();
    expect(doc().workspace.name).toBe('275GHz TWT development');
    store().redo();
    expect(doc().workspace.name).toBe('新しい名前');
  });

  it('空の名前・変化のない操作は履歴に積まない', () => {
    store().renameWorkspace('   ');
    store().renameWorkspace('275GHz TWT development');
    expect(store().canUndo).toBe(false);
  });

  it('外観・ズーム・折りたたみは保存対象だが履歴に積まない', () => {
    const v = store().version;
    store().setZoom('month');
    store().setAppearance('dark');
    store().setThemeCollapsed(themeId(), true);
    expect(store().version).toBe(v + 3);
    expect(store().canUndo).toBe(false);
  });

  it('テーマ削除は配下のタスクごと 1 回の Undo で戻る', () => {
    const before = doc();
    store().deleteTheme(themeId());
    expect(doc().themes).toHaveLength(0);
    expect(doc().tasks).toHaveLength(0);
    store().undo();
    expect(doc()).toEqual(before);
  });

  it('一括のステータス変更と削除はそれぞれ 1 ステップ', () => {
    const ids = doc()
      .tasks.slice(0, 3)
      .map((t) => t.id);
    store().setStatus(ids, 'hold');
    store().deleteTasks(ids);
    expect(doc().tasks).toHaveLength(5);
    store().undo();
    expect(
      doc()
        .tasks.filter((t) => ids.includes(t.id))
        .map((t) => t.status),
    ).toEqual(['hold', 'hold', 'hold']);
    store().undo();
    expect(doc().tasks[0]!.status).toBe('done');
  });

  it('新しい操作で Redo は消え、履歴は最大 100 件', () => {
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) store().renameWorkspace(`名前 ${i}`);
    store().undo();
    store().renameWorkspace('分岐');
    expect(store().canRedo).toBe(false);
    let n = 0;
    while (store().canUndo) {
      store().undo();
      n++;
    }
    expect(n).toBe(HISTORY_LIMIT);
  });
});

describe('作成', () => {
  it('名前を確定すると作成と命名で 1 ステップ', () => {
    const id = store().addTask(themeId(), '2026-10-30');
    expect(store().creatingId).toBe(id);
    const t = doc().tasks.find((x) => x.id === id)!;
    expect(t).toMatchObject({ start: '2026-10-30', end: '2026-11-05', status: 'todo', order: 8 });
    store().commitCreate(id!, ' 新タスク ');
    expect(store().creatingId).toBeNull();
    expect(doc().tasks.find((x) => x.id === id)?.name).toBe('新タスク');
    store().undo();
    expect(doc().tasks.some((x) => x.id === id)).toBe(false);
    expect(store().canUndo).toBe(false);
  });

  it('空のまま確定すると作らず、履歴にも残さない', () => {
    const n = doc().tasks.length;
    const id = store().addTask(themeId(), '2026-10-30');
    store().commitCreate(id!, '   ');
    expect(doc().tasks).toHaveLength(n);
    expect(store().canUndo).toBe(false);
  });

  it('閉じたテーマに追加すると開く', () => {
    store().setThemeCollapsed(themeId(), true);
    const id = store().addTask(themeId(), '2026-10-30');
    expect(doc().themes[0]!.collapsed).toBe(false);
    store().cancelCreate(id!);
    expect(doc().tasks.some((x) => x.id === id)).toBe(false);
  });

  it('新規テーマの色は c4 → c2 → c1 → c3 で循環する', () => {
    const colors: string[] = [];
    for (let i = 0; i < 4; i++) {
      const id = store().addTheme();
      store().commitCreate(id!, `T${i}`);
      colors.push(doc().themes.find((x) => x.id === id)!.color);
    }
    // 既存 1 件なので 2 番目から
    expect(colors).toEqual(['c2', 'c1', 'c3', 'c4']);
  });
});

describe('日付', () => {
  it('start > end や milestone の幅ありは受け付けない', () => {
    const [t, , , , , , , ms] = doc().tasks;
    expect(store().setTaskDates([{ id: t!.id, start: '2026-10-10', end: '2026-10-09' }])).toBe(
      false,
    );
    expect(store().setTaskDates([{ id: ms!.id, start: '2026-12-24', end: '2026-12-25' }])).toBe(
      false,
    );
    expect(store().canUndo).toBe(false);
    expect(store().setTaskDates([{ id: t!.id, start: '2026-09-14', end: '2026-10-09' }])).toBe(
      true,
    );
  });

  it('移動は期間を保ち、年をまたげる', () => {
    const t = doc().tasks[6]!; // 12/07〜12/23
    store().shiftTasks([t.id], 14);
    expect(doc().tasks[6]).toMatchObject({ start: '2026-12-21', end: '2027-01-06' });
  });
});
