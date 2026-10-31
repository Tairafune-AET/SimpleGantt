import { describe, expect, it } from 'vitest';
import { DEFAULT_SIZE, MIN_SIZE, resolveWindowState } from '../../electron/windowState';
import { createInitialFile } from '../../src/model/initial';
import { parseGanttFile } from '../../src/model/schema';

describe('初期データの生成（SPEC A3）', () => {
  it('空の Workspace1・revision 1・system / week', () => {
    const f = createInitialFile('2026-10-30T00:00:00.000Z');
    expect(f).toEqual({
      schemaVersion: 2,
      revision: 1,
      workspace: {
        name: 'Workspace1',
        createdAt: '2026-10-30T00:00:00.000Z',
        updatedAt: '2026-10-30T00:00:00.000Z',
      },
      themes: [],
      tasks: [],
      settings: { appearance: 'system', zoom: 'week' },
    });
    expect(() => parseGanttFile(f)).not.toThrow();
  });
});

describe('ウィンドウの位置・サイズの復元', () => {
  const screen = { x: 0, y: 0, width: 1920, height: 1040 };

  it('保存が無い・壊れているときは 1440 × 900 で中央', () => {
    for (const saved of [undefined, null, 'x', {}, { x: 'a', y: 0, width: 1, height: 1 }]) {
      expect(resolveWindowState(saved, [screen], screen)).toEqual({
        ...DEFAULT_SIZE,
        maximized: false,
      });
    }
  });

  it('画面に入っていれば位置・サイズ・最大化をそのまま使う', () => {
    expect(
      resolveWindowState(
        { x: 100, y: 50, width: 1600, height: 950, maximized: true },
        [screen],
        screen,
      ),
    ).toEqual({ x: 100, y: 50, width: 1600, height: 950, maximized: true });
  });

  it('最小 1024 × 700 より小さい保存値は最小に広げる', () => {
    const s = resolveWindowState({ x: 10, y: 10, width: 500, height: 300 }, [screen], screen);
    expect(s.width).toBe(MIN_SIZE.width);
    expect(s.height).toBe(MIN_SIZE.height);
  });

  it('外したモニターの上の位置なら、大きさだけ引き継いで中央に開く', () => {
    const s = resolveWindowState({ x: 2500, y: 100, width: 1300, height: 800 }, [screen], screen);
    expect(s).toEqual({ width: 1300, height: 800, maximized: false });
  });

  it('作業領域が 1440 × 900 より小さい画面では、初期の窓を作業領域まで縮める（最小 1024 × 700 は守る）', () => {
    const laptop = { x: 0, y: 0, width: 1366, height: 728 };
    expect(resolveWindowState(undefined, [laptop], laptop)).toEqual({
      width: 1366,
      height: 728,
      maximized: false,
    });
    const tiny = { x: 0, y: 0, width: 1000, height: 600 };
    expect(resolveWindowState(undefined, [tiny], tiny)).toEqual({
      width: 1024,
      height: 700,
      maximized: false,
    });
  });

  it('画面外の保存位置から中央に戻すときも作業領域に収める', () => {
    const laptop = { x: 0, y: 0, width: 1366, height: 728 };
    expect(
      resolveWindowState({ x: 3000, y: 0, width: 1600, height: 1000 }, [laptop], laptop),
    ).toEqual({ width: 1366, height: 728, maximized: false });
  });

  it('2 枚目の画面の上ならそのまま', () => {
    const second = { x: 1920, y: 0, width: 2560, height: 1400 };
    expect(
      resolveWindowState({ x: 2500, y: 100, width: 1300, height: 800 }, [screen, second], screen).x,
    ).toBe(2500);
  });
});
