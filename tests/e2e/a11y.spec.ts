import { expect, test } from './fixtures';
import { tree } from './helpers';

// アクセシビリティ（SPEC 12 章）: ツリーは treegrid、全操作をキーボードで行える

test.beforeEach(async ({ page }) => {
  await expect(tree(page).getByText('8 件')).toBeVisible();
});

test('ツリーは treegrid で、行の階層・開閉・選択が支援技術に伝わる', async ({ page }) => {
  const grid = page.getByRole('treegrid', { name: 'テーマとタスク' });
  await expect(grid).toHaveAttribute('aria-rowcount', '10');
  const rows = grid.getByRole('row');
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toHaveAttribute('aria-level', '1');
  await expect(rows.first()).toHaveAttribute('aria-expanded', 'true');
  await expect(rows.nth(1)).toHaveAttribute('aria-level', '2');
  await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'false');
  await page.getByRole('checkbox', { name: 'PPM 先行研究サーベイ を選択' }).check();
  await expect(rows.nth(1)).toHaveAttribute('aria-selected', 'true');
});

test('↑↓ で行の間を移り、Enter で詳細、Esc で閉じる（マウスなしで操作できる）', async ({
  page,
}) => {
  const first = tree(page).getByRole('button', { name: 'PPM 先行研究サーベイ', exact: true });
  await first.focus();
  await page.keyboard.press('ArrowDown');
  await expect(
    tree(page).getByRole('button', { name: 'Kory 再現 geometry nominal 案', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(
    tree(page).getByRole('button', {
      name: '研究テーマ1：3次元磁界分布が TWT 特性に及ぼす影響',
      exact: true,
    }),
  ).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('complementary', { name: 'タスクの詳細' });
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  // 末尾の「タスクを追加」まで降りられる
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowDown');
  await expect(tree(page).getByRole('button', { name: /にタスクを追加$/ })).toBeFocused();
});
