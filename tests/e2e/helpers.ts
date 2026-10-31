import { expect, type Locator, type Page } from '@playwright/test';

/** ツールバーの保存状態（Undo トーストも role="status" なので、ツールバーの中に限る） */
export const saveStatus = (page: Page) => page.getByRole('banner').getByRole('status');

export const tree = (page: Page) => page.getByRole('region', { name: 'テーマとタスク' });
export const timeline = (page: Page) => page.getByRole('region', { name: 'タイムライン' });

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** ツリーの開始・終了の日付ボタン（SPEC A4）。表示中の「M/D」は toHaveText で見る */
export const dateCell = (page: Page, name: string, field: 'start' | 'end') =>
  tree(page).getByRole('button', {
    name: new RegExp(`^${escapeRegExp(name)} の${field === 'start' ? '開始' : '終了'}日 `),
  });

export const calendar = (page: Page) => page.getByRole('dialog');

/** 開いているカレンダーで 'YYYY-MM-DD' の日を押す（月は縦につながっているので、そこまでスクロールされる） */
export async function pickInCalendar(page: Page, iso: string): Promise<void> {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const dialog = calendar(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('gridcell', { name: new RegExp(`^${y}年${m}月${d}日`) }).click();
  await expect(dialog).toHaveCount(0);
}

/** 日付ボタンを押してカレンダーを開き、日を選ぶ */
export async function pickDate(cell: Locator, iso: string): Promise<void> {
  await cell.click();
  await pickInCalendar(cell.page(), iso);
}
