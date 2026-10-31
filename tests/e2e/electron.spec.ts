import { spawn } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { GanttFile } from '../../src/model/types';
import { E2E_DATA_DIR, expect, launchApp, ROOT, test } from './fixtures';
import { saveStatus, timeline, tree } from './helpers';

// Phase 6（SPEC A1・A3）: 初回起動の空の Workspace1、保存先、再起動での残存、ウィンドウ状態の復元、単一起動

const readDisk = async (): Promise<GanttFile> =>
  JSON.parse(await readFile(path.join(E2E_DATA_DIR, 'gantt.json'), 'utf8')) as GanttFile;

test.describe('初回起動', () => {
  test.use({ data: 'empty' });

  test('空の Workspace1 で始まり、カードからテーマ → タスクを作れて、再起動後も残る', async ({
    app,
    page,
  }) => {
    // 初期データ（A3）
    await expect(page.getByLabel('ワークスペース名')).toHaveValue('Workspace1');
    await expect(page).toHaveTitle('Research Gantt — Workspace1');
    const onDisk = await readDisk();
    expect(onDisk.revision).toBe(1);
    expect(onDisk.themes).toEqual([]);
    expect(onDisk.tasks).toEqual([]);

    // 空の状態のカード、「＋ タスク」は無効、タイムラインは時間軸と今日線だけ
    const card = page.getByRole('note', { name: 'はじめに' });
    await expect(card.getByText('まだ研究テーマがありません')).toBeVisible();
    await expect(page.getByRole('button', { name: '＋ タスク' })).toBeDisabled();
    await expect(page.getByRole('button', { name: '＋ タスク' })).toHaveCSS('opacity', '0.45');
    await expect(timeline(page).locator('[class*="_today_"]')).toHaveCount(1);
    await expect(timeline(page).locator('[aria-label*="から"]')).toHaveCount(0);

    // 最初のテーマとタスクを作る
    await card.getByRole('button', { name: '＋ 最初のテーマを作成' }).click();
    await tree(page).getByLabel('テーマ名').fill('研究テーマA');
    await tree(page).getByLabel('テーマ名').press('Enter');
    await expect(card).toHaveCount(0);
    await expect(page.getByRole('button', { name: '＋ タスク' })).toBeEnabled();
    await tree(page)
      .getByRole('button', { name: /にタスクを追加$/ })
      .click();
    await tree(page).getByLabel('タスク名').fill('最初のタスク');
    await tree(page).getByLabel('タスク名').press('Enter');
    await expect(saveStatus(page)).toHaveText('保存済み');
    await expect
      .poll(async () => (await readDisk()).tasks.map((t) => t.name))
      .toEqual(['最初のタスク']);

    await app.close();
    // データフォルダには自分のファイルと、Chromium のキャッシュをまとめた Chromium\ だけがある
    const entries = (await readdir(E2E_DATA_DIR)).filter((n) => n !== 'lockfile').sort();
    expect(entries).toEqual(['Chromium', 'backups', 'gantt.json', 'window-state.json']);

    const again = await launchApp();
    try {
      await expect(tree(again.page).getByText('研究テーマA')).toBeVisible();
      await expect(
        tree(again.page).getByRole('button', { name: '最初のタスク', exact: true }),
      ).toBeVisible();
    } finally {
      await again.app.close();
    }
  });
});

test('ウィンドウの位置・サイズ・最大化が次の起動で戻る', async ({ app }) => {
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setBounds({ x: 120, y: 80, width: 1300, height: 820 });
  });
  await app.close();

  let next = await launchApp();
  try {
    const bounds = await next.app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]?.getBounds(),
    );
    expect(bounds).toEqual({ x: 120, y: 80, width: 1300, height: 820 });
    await next.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.maximize());
  } finally {
    await next.app.close();
  }

  next = await launchApp();
  try {
    const state = await next.app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0];
      return { maximized: w?.isMaximized(), normal: w?.getNormalBounds() };
    });
    expect(state.maximized).toBe(true);
    expect(state.normal).toEqual({ x: 120, y: 80, width: 1300, height: 820 });
  } finally {
    await next.app.close();
  }
});

test('2 回目の起動では 2 つ目のウィンドウを開かずに終わる', async ({ app }) => {
  const electronPath = createRequire(import.meta.url)('electron') as string;
  const second = spawn(electronPath, [ROOT], {
    cwd: ROOT,
    env: { ...process.env, RG_USER_DATA_DIR: E2E_DATA_DIR },
    stdio: 'ignore',
  });
  const code = await new Promise<number | null>((resolve) => second.on('exit', resolve));
  expect(code).toBe(0);
  const count = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
  expect(count).toBe(1);
});

test('アプリの情報と保存先（getAppInfo）', async ({ page }) => {
  const info = await page.evaluate(() => window.gantt?.getAppInfo());
  expect(info).toEqual({ version: '1.1.0', dataDir: E2E_DATA_DIR });
  // renderer に Node の API は無い
  expect(
    await page.evaluate(() => typeof (window as unknown as { require?: unknown }).require),
  ).toBe('undefined');
  expect(await page.evaluate(() => Object.keys(window.gantt ?? {}).sort())).toEqual([
    'exportPng',
    'getAppInfo',
    'load',
    'save',
    'showInFolder',
  ]);
});
