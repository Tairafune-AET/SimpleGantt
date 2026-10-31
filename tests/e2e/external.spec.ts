import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { GanttFile } from '../../src/model/types';
import { serializeGanttFile } from '../../src/model/schema';
import { E2E_DATA_DIR, expect, test } from './fixtures';
import { saveStatus, tree } from './helpers';

// 保存時の衝突（SPEC 11 章・A3）: アプリの外で gantt.json を書き換えたあとにアプリで保存すると、
// 「再読込／自分の変更で上書き」を尋ねる。定期的な外部更新の確認はしない（DECISIONS.md 確認 4）

const file = path.join(E2E_DATA_DIR, 'gantt.json');

async function editOnDisk(change: (f: GanttFile) => void): Promise<void> {
  const f = JSON.parse(await readFile(file, 'utf8')) as GanttFile;
  change(f);
  f.revision += 1;
  await writeFile(file, serializeGanttFile(f), 'utf8');
}

async function readDisk(): Promise<GanttFile> {
  return JSON.parse(await readFile(file, 'utf8')) as GanttFile;
}

test.beforeEach(async ({ page }) => {
  await expect(tree(page).getByText('8 件')).toBeVisible();
});

test('外で書き換えたあとに保存すると尋ね、「再読込」でファイルの内容に、「上書き」で自分の内容にする', async ({
  page,
}) => {
  const dialog = page.getByRole('alertdialog', { name: 'ファイルが外部で更新されました' });
  const ws = page.getByLabel('ワークスペース名');

  await editOnDisk((f) => {
    f.workspace.name = 'ファイル側';
  });
  await ws.fill('自分の側');
  await ws.press('Enter');
  await expect(dialog).toBeVisible();
  // エラーのときの保存状態は再送のボタンになる
  await expect(page.getByRole('banner').getByRole('button', { name: /保存エラー/ })).toBeVisible();

  await dialog.getByRole('button', { name: '再読込' }).click();
  await expect(ws).toHaveValue('ファイル側');
  await expect(dialog).toHaveCount(0);
  await expect(saveStatus(page)).toHaveText('保存済み');

  // もう一度。今度は自分の変更で上書きする
  await editOnDisk((f) => {
    f.workspace.name = 'ファイル側その 2';
  });
  await ws.fill('自分の側その 2');
  await ws.press('Enter');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '自分の変更で上書き' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(saveStatus(page)).toHaveText('保存済み');
  await expect.poll(async () => (await readDisk()).workspace.name).toBe('自分の側その 2');
  await expect(ws).toHaveValue('自分の側その 2');
});

test('外で書き換えても、こちらが保存しなければ何も起きない（定期確認はしない）', async ({
  page,
}) => {
  await editOnDisk((f) => {
    f.workspace.name = '外で変えた名前';
  });
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForTimeout(500);
  await expect(page.getByLabel('ワークスペース名')).not.toHaveValue('外で変えた名前');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});
