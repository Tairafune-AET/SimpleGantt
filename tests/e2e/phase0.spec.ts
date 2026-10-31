import { saveStatus } from './helpers';
import { expect, test } from './fixtures';

// Phase 0: 空のツールバーと 2 ペインがライト／ダークで描かれ、切り替えが効くこと

test('ライト／ダークを切り替えられ、再読込後も保たれる', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const html = page.locator('html');
  await expect(page.getByLabel('ワークスペース名')).not.toHaveValue('');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('region', { name: 'テーマとタスク' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'タイムライン' })).toBeVisible();

  await page.getByRole('button', { name: 'ダークモードに切り替え' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(saveStatus(page)).toHaveText('保存済み');

  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');

  // 後のテストのためにライトへ戻しておく
  await page.getByRole('button', { name: 'ライトモードに切り替え' }).click();
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test('ワークスペース名の変更がタイトルに出て、Esc で元に戻る', async ({ page }) => {
  const ws = page.getByLabel('ワークスペース名');
  await expect(ws).not.toHaveValue('');
  await ws.fill('新しい名前');
  await ws.press('Enter');
  await expect(page).toHaveTitle('Research Gantt — 新しい名前');

  await ws.fill('破棄する名前');
  await ws.press('Escape');
  await expect(ws).toHaveValue('新しい名前');
  await expect(saveStatus(page)).toHaveText('保存済み');
});
