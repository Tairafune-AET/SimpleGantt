import { expect, test } from './fixtures';
import { addDays, formatMonthDay, todayISO } from '../../src/lib/date';
import { dateCell, pickDate, saveStatus, timeline, tree } from './helpers';

// SPEC 13 章「テスト」: 作成 → カレンダーで日付変更 → ドラッグ → ステータス変更 → 削除 → Undo のスモーク（Edge）

test('作成 → カレンダーで日付変更 → ドラッグ → ステータス変更 → 削除 → Undo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(tree(page).getByText('8 件')).toBeVisible();
  const name = 'スモーク確認';
  const start = dateCell(page, name, 'start');
  const end = dateCell(page, name, 'end');

  // 作成
  await tree(page)
    .getByRole('button', { name: /にタスクを追加$/ })
    .click();
  await tree(page).getByLabel('タスク名').fill(name);
  await tree(page).getByLabel('タスク名').press('Enter');
  await expect(tree(page).getByText('9 件')).toBeVisible();

  // カレンダーで終了日を選ぶ（新規タスクは今日から 7 日。終了を今日 +10 日に）
  const today = todayISO();
  await pickDate(end, addDays(today, 10));
  await expect(start).toHaveText(formatMonthDay(today));
  await expect(end).toHaveText(formatMonthDay(addDays(today, 10)));

  // ドラッグ（週表示 14px/日 で 2 日右へ）
  const bar = timeline(page).locator(`[aria-label^="${name}、"]`);
  await bar.scrollIntoViewIfNeeded();
  const b = await bar.boundingBox();
  if (!b) throw new Error('バーが見えません');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 28, b.y + b.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(start).toHaveText(formatMonthDay(addDays(today, 2)));

  // ステータス変更
  const row = tree(page).locator('[aria-selected]').filter({ hasText: name });
  await row.getByRole('button', { name: /^ステータス/ }).click();
  await page.getByRole('menuitemradio', { name: '進行中' }).click();
  await expect(row.getByRole('button', { name: /ステータス: 進行中/ })).toBeVisible();

  // 削除 → Undo で完全に戻る
  await row.hover();
  await row.getByRole('button', { name: `${name} を削除` }).click();
  await expect(tree(page).getByText('8 件')).toBeVisible();
  await page.getByRole('button', { name: '元に戻す' }).click();
  await expect(tree(page).getByText('9 件')).toBeVisible();
  await expect(start).toHaveText(formatMonthDay(addDays(today, 2)));
  await expect(row.getByRole('button', { name: /ステータス: 進行中/ })).toBeVisible();
  await expect(saveStatus(page)).toHaveText('保存済み');
});
