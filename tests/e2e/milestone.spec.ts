import { addDays, formatMonthDay, todayISO } from '../../src/lib/date';
import { expect, test } from './fixtures';
import { dateCell, saveStatus, timeline, tree } from './helpers';

// ユーザー指定（DECISIONS.md）: ツールバーの切替でマイルストーンを作る・ひし形の右の名前の位置

test('ツールバーの切替でマイルストーンを作れ、切替は再読込後も残る', async ({ page }) => {
  const kinds = page.getByRole('group', { name: '追加する種類' });
  await expect(kinds.getByRole('button', { name: 'タスク' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await kinds.getByRole('button', { name: 'マイルストーン' }).click();
  await expect(page.getByRole('button', { name: '＋ マイルストーン' })).toBeVisible();
  const add = tree(page).getByRole('button', { name: /にマイルストーンを追加$/ });
  await expect(add).toHaveText(/マイルストーンを追加/);

  // ツリー末尾の行から
  await add.click();
  await tree(page).getByLabel('タスク名').fill('中間報告');
  await tree(page).getByLabel('タスク名').press('Enter');
  await expect(tree(page).getByText('9 件')).toBeVisible();
  const today = todayISO();
  await expect(dateCell(page, '中間報告', 'start')).toHaveText(formatMonthDay(today));
  await expect(dateCell(page, '中間報告', 'end')).toHaveCount(0);
  // タイムラインはひし形（移動のみ）で、ステータスはタスクと同じ 4 種
  await expect(timeline(page).locator('[aria-label^="中間報告、"]')).toHaveAttribute(
    'aria-label',
    /^中間報告、\d+\/\d+、未着手。ドラッグで移動$/,
  );

  // ツールバーの「＋ マイルストーン」から
  await page.getByRole('button', { name: '＋ マイルストーン' }).click();
  await tree(page).getByLabel('タスク名').fill('審査会');
  await tree(page).getByLabel('タスク名').press('Enter');
  await expect(tree(page).getByText('10 件')).toBeVisible();
  await expect(dateCell(page, '審査会', 'end')).toHaveCount(0);

  // タスクに戻すと、いつもどおり 7 日のタスク
  await kinds.getByRole('button', { name: 'タスク' }).click();
  await page.getByRole('button', { name: '＋ タスク' }).click();
  await tree(page).getByLabel('タスク名').fill('まとめ');
  await tree(page).getByLabel('タスク名').press('Enter');
  await expect(dateCell(page, 'まとめ', 'end')).toHaveText(formatMonthDay(addDays(today, 6)));
  await expect(saveStatus(page)).toHaveText('保存済み');

  // 切替はこの PC に覚えておく
  await kinds.getByRole('button', { name: 'マイルストーン' }).click();
  await page.reload();
  await expect(tree(page).getByText('11 件')).toBeVisible();
  await expect(
    page
      .getByRole('group', { name: '追加する種類' })
      .getByRole('button', { name: 'マイルストーン' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('ひし形の右の名前は、選択中の枠に重ならないよう中心から 20px', async ({ page }) => {
  const name = '影響の有無を判定';
  const diamond = timeline(page).locator(`[aria-label^="${name}、"]`);
  await diamond.click({ modifiers: ['Control'] });
  const label = timeline(page).locator('[class*="_label_"]').filter({ hasText: name });
  const d = await diamond.boundingBox();
  const l = await label.boundingBox();
  if (!d || !l) throw new Error('位置が取れません');
  expect(Math.round(l.x - (d.x + d.width / 2))).toBe(20);
  // 選択の枠（ひし形の外接 + オフセット 2 + 太さ 2）より右
  expect(l.x).toBeGreaterThan(d.x + d.width + 2);
});
