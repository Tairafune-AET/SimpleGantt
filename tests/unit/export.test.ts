import { describe, expect, it } from 'vitest';
import { checkPngArgs, withPngExtension } from '../../electron/exportFile';
import { formatLocalStamp, formatSlashDate, toDayNumber } from '../../src/lib/date';
import { coversAny, parseUnicodeRange } from '../../src/lib/exportFonts';
import {
  defaultFileName,
  exportDays,
  exportRows,
  fitPixelRatio,
  safeFileName,
} from '../../src/lib/exportImage';
import type { Task, Theme } from '../../src/model/types';

// SPEC A5・A8「テスト」: エクスポート範囲の計算、ファイル名の安全化

describe('exportDays（表示中の期間）', () => {
  const range = { start: 1000, end: 1099 };
  it('スクロール位置と表示幅から左端の日〜右端の日。端が日の途中なら含める', () => {
    // 14px/日。140px から 140 + 700px → 10 日目〜59 日目
    expect(exportDays(range, 14, 140, 700)).toEqual({ start: 1010, end: 1059 });
    expect(exportDays(range, 14, 145, 700)).toEqual({ start: 1010, end: 1060 });
  });
  it('内容が表示幅より狭いときは範囲全体', () => {
    expect(exportDays(range, 1.6, 0, 1200)).toEqual(range);
  });
  it('右端までスクロールしても範囲の外へは出ない', () => {
    expect(exportDays(range, 32, 32 * 100, 900)).toEqual({ start: 1099, end: 1099 });
  });
});

describe('exportRows（画像の行）', () => {
  const theme = (id: string, order: number, collapsed = false): Theme => ({
    id,
    name: id,
    color: 'c1',
    order,
    collapsed,
  });
  const task = (id: string, themeId: string, order: number): Task => ({
    id,
    themeId,
    name: id,
    kind: 'task',
    start: '2026-11-02',
    end: '2026-11-06',
    status: 'todo',
    order,
  });
  it('展開中の行をすべて。閉じたテーマはテーマ行だけ、追加行は出さない。高さはテーマ 36・タスク 32', () => {
    const rows = exportRows(
      [theme('A', 0), theme('B', 1, true)],
      [task('a1', 'A', 0), task('a2', 'A', 1), task('b1', 'B', 0)],
    );
    expect(rows.map((r) => [r.key, r.top, r.height])).toEqual([
      ['A', 0, 36],
      ['a1', 36, 32],
      ['a2', 68, 32],
      ['B', 100, 36],
    ]);
  });
});

describe('fitPixelRatio（キャンバスの上限）', () => {
  it('2 倍で収まれば 2、一辺か総画素を超えれば 1、それでもだめなら null', () => {
    expect(fitPixelRatio(1440, 900)).toBe(2);
    expect(fitPixelRatio(9000, 900)).toBe(1);
    expect(fitPixelRatio(12000, 12000)).toBe(1);
    expect(fitPixelRatio(15000, 15000)).toBe(1);
    expect(fitPixelRatio(16384, 16385)).toBeNull();
    expect(fitPixelRatio(17000, 100)).toBeNull();
  });
});

describe('safeFileName・defaultFileName', () => {
  it('禁止文字と制御文字を _ に、末尾のピリオドと空白を除く', () => {
    expect(safeFileName('a\\b/c:d*e?f"g<h>i|j\u0001k')).toBe('a_b_c_d_e_f_g_h_i_j_k');
    expect(safeFileName('計画. . ')).toBe('計画');
  });
  it('予約名は先頭に _ を付ける（大文字小文字・拡張子付きも）', () => {
    expect(safeFileName('CON')).toBe('_CON');
    expect(safeFileName('lpt9.png')).toBe('_lpt9.png');
    expect(safeFileName('COM10')).toBe('COM10');
  });
  it('120 文字以内に切る（拡張子込み）', () => {
    const name = defaultFileName('あ'.repeat(200), '2026-10-05', '2026-12-13');
    expect(Array.from(name).length).toBeLessThanOrEqual(120);
    expect(name.endsWith('.png')).toBe(true);
  });
  it('既定名は ＜ワークスペース名＞_＜開始＞_＜終了＞.png', () => {
    expect(defaultFileName('研究: 275GHz?', '2026-10-05', '2026-12-13')).toBe(
      '研究_ 275GHz__2026-10-05_2026-12-13.png',
    );
    expect(defaultFileName('Workspace1', '2026-10-05', '2026-12-13')).toBe(
      'Workspace1_2026-10-05_2026-12-13.png',
    );
  });
});

describe('main での引数の確認', () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  it('PNG の印が無いデータ・文字列でない名前は断る', () => {
    expect(() => checkPngArgs(new Uint8Array(9), 'a.png')).toThrow();
    expect(() => checkPngArgs('x', 'a.png')).toThrow();
    expect(() => checkPngArgs(png, 1)).toThrow();
  });
  it('名前は main でも安全化し、.png を付ける', () => {
    expect(checkPngArgs(png, 'a:b').name).toBe('a_b.png');
    expect(withPngExtension('C:\\x\\plan')).toBe('C:\\x\\plan.png');
    expect(withPngExtension('C:\\x\\plan.PNG')).toBe('C:\\x\\plan.PNG');
  });
});

describe('フォントの範囲', () => {
  it('unicode-range を読み、文字が入るかを調べる', () => {
    const r = parseUnicodeRange('U+0-ff, U+131,U+30??');
    expect(r).toEqual([
      [0, 255],
      [0x131, 0x131],
      [0x3000, 0x30ff],
    ]);
    expect(coversAny(r, ['あ'.codePointAt(0) ?? 0])).toBe(true);
    expect(coversAny(r, ['漢'.codePointAt(0) ?? 0])).toBe(false);
    expect(parseUnicodeRange('')).toEqual([[0, 0x10ffff]]);
  });
});

describe('画像の文字', () => {
  it('期間は YYYY/MM/DD、右上はローカル時刻の YYYY-MM-DD HH:mm', () => {
    expect(formatSlashDate('2026-10-05')).toBe('2026/10/05');
    expect(formatLocalStamp(new Date(2026, 9, 30, 9, 5))).toBe('2026-10-30 09:05');
    expect(toDayNumber('2026-10-05')).toBeGreaterThan(0);
  });
});
