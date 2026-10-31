import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from './fixtures';
import { addDays } from '../../src/lib/date';
import { serializeGanttFile } from '../../src/model/schema';
import {
  SCHEMA_VERSION,
  THEME_COLOR_CYCLE,
  type GanttFile,
  type Status,
} from '../../src/model/types';
import { saveStatus, timeline, tree } from './helpers';

// 20 テーマ × 300 タスク（SPEC 12 章）。200 行を超えると行を仮想化し、ドラッグとスクロールが滑らかに動くこと

const THEMES = 20;
const TASKS = 300;
const STATUSES: Status[] = ['todo', 'doing', 'hold', 'done'];

async function writeBigData(dir: string): Promise<void> {
  const now = new Date().toISOString();
  const file: GanttFile = {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    workspace: { name: '性能確認', createdAt: now, updatedAt: now },
    themes: Array.from({ length: THEMES }, (_, i) => ({
      id: `th${i}`,
      name: `テーマ ${i + 1}`,
      color: THEME_COLOR_CYCLE[i % 4] ?? 'c4',
      order: i,
      collapsed: false,
    })),
    tasks: Array.from({ length: TASKS }, (_, i) => {
      const start = addDays('2026-09-01', (i * 3) % 120);
      return {
        id: `t${i}`,
        themeId: `th${i % THEMES}`,
        name: `タスク ${i + 1}`,
        kind: 'task' as const,
        start,
        end: addDays(start, 5 + (i % 20)),
        status: STATUSES[i % 4] ?? 'todo',
        order: i,
      };
    }),
    settings: { appearance: 'light', zoom: 'week' },
  };
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'gantt.json'), serializeGanttFile(file), 'utf8');
}

test.use({ data: { write: writeBigData } });

test('200 行を超えると見えている範囲だけを描き、深くスクロールしても行が揃い、ドラッグが滑らか', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(tree(page).getByText('テーマ 1', { exact: true })).toBeVisible();

  // 全 340 行（テーマ 20 + タスク 300 + 追加行 20）のうち、描いているのは一部だけ
  const counts = () =>
    page.evaluate(() => ({
      tree: document.querySelectorAll('section[aria-label="テーマとタスク"] .scroll > div > div')
        .length,
      bands: document.querySelectorAll('section[aria-label="タイムライン"] [class*="rowBand"]')
        .length,
    }));
  const first = await counts();
  expect(first.tree).toBeLessThan(120);
  expect(first.bands).toBe(first.tree);

  // 深くスクロールすると、その位置の行が描かれ、ツリーとタイムラインが揃っている
  const scroller = timeline(page).locator('.scroll').first();
  await scroller.evaluate((el) => {
    el.scrollTop = 6000;
  });
  await expect(tree(page).getByText('テーマ 12', { exact: true })).toBeVisible();
  const aligned = await page.evaluate(() => {
    const rows = [
      ...document.querySelectorAll('section[aria-label="テーマとタスク"] .scroll > div > div'),
    ];
    const bands = [
      ...document.querySelectorAll('section[aria-label="タイムライン"] [class*="rowBand"]'),
    ];
    return rows.every(
      (r, i) =>
        Math.round(r.getBoundingClientRect().top) ===
        Math.round(bands[i]?.getBoundingClientRect().top ?? -1),
    );
  });
  expect(aligned).toBe(true);
  expect((await counts()).tree).toBeLessThan(120);

  // 見えているバーをドラッグしている間のフレーム間隔
  const bar = timeline(page).locator('[aria-label*="から"]').nth(10);
  await bar.scrollIntoViewIfNeeded();
  const box = await bar.boundingBox();
  if (!box) throw new Error('バーが見えません');
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __stop: boolean };
    w.__frames = [];
    w.__stop = false;
    const tick = (t: number) => {
      w.__frames.push(t);
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 40; i++)
    await page.mouse.move(box.x + box.width / 2 + i * 3, box.y + box.height / 2);
  await page.mouse.up();
  const gaps = await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __stop: boolean };
    w.__stop = true;
    return w.__frames.slice(1).map((t, i) => t - (w.__frames[i] ?? t));
  });
  const sorted = [...gaps].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  console.log(
    `drag frames: ${gaps.length}, median ${sorted[Math.floor(sorted.length / 2)]?.toFixed(1)}ms, p95 ${p95.toFixed(1)}ms`,
  );
  // 60fps は 16.7ms。ヘッドレスの揺れを見込んで、95% が 2 フレーム以内
  expect(p95).toBeLessThan(34);
  await expect(saveStatus(page)).toHaveText('保存済み');
});
