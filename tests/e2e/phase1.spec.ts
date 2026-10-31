import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { E2E_DATA_DIR, expect, launchApp, test } from './fixtures';
import { saveStatus } from './helpers';

// Phase 1: 名前を変えると gantt.json に 1 秒以内に書かれ、再起動後も残る（保存先は SPEC A3 のデータフォルダ）

async function nameOnDisk(): Promise<string> {
  const text = await readFile(path.join(E2E_DATA_DIR, 'gantt.json'), 'utf8');
  return (JSON.parse(text) as { workspace: { name: string } }).workspace.name;
}

test('ワークスペース名が 1 秒以内にファイルへ保存され、再起動後も残り、タイトルに出る', async ({
  app,
  page,
}) => {
  const ws = page.getByLabel('ワークスペース名');
  await ws.fill('保存テスト');
  const t0 = Date.now();
  await ws.press('Enter');
  await expect(saveStatus(page)).toHaveText('保存中…');
  await expect.poll(nameOnDisk, { timeout: 1000, intervals: [50] }).toBe('保存テスト');
  expect(Date.now() - t0).toBeLessThan(1000);
  await expect(saveStatus(page)).toHaveText('保存済み');
  await expect(page).toHaveTitle('Research Gantt — 保存テスト');

  // アプリを閉じて起動し直す
  await app.close();
  const again = await launchApp();
  try {
    await expect(again.page.getByLabel('ワークスペース名')).toHaveValue('保存テスト');
    await expect(again.page).toHaveTitle('Research Gantt — 保存テスト');
  } finally {
    await again.app.close();
  }
});
