import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { calendar, dateCell, pickDate, pickInCalendar, saveStatus, tree } from './helpers';

// Phase 8: 日付入力カレンダー（SPEC A4・A8「カレンダー」）。開始は日付だけを変える・両端のドラッグ・
// 月の縦スクロールはユーザー指定（DECISIONS.md）

const NAME = '理想（軸対称）PPM モデル'; // 11/2〜11/20（19 日）
const MILESTONE = '影響の有無を判定'; // 12/24
const sheet = (page: Page) => page.getByRole('complementary', { name: 'タスクの詳細' });
const cell = (page: Page, day: string) =>
  calendar(page).getByRole('gridcell', { name: new RegExp(`^${day}`) });

test('ツリーの開始・終了を押すとカレンダーが開き、日付の手入力欄はどこにも無い', async ({
  page,
}) => {
  const start = dateCell(page, NAME, 'start');
  await expect(page.locator('input[inputmode="numeric"]')).toHaveCount(0);
  await expect(tree(page).getByRole('textbox')).toHaveCount(0);

  await start.click();
  await expect(calendar(page)).toHaveAccessibleName('開始日を選択');
  await expect(start).toHaveAttribute('aria-expanded', 'true');
  // 元のセルは選択色の枠とリング
  await expect(start).not.toHaveCSS('box-shadow', 'none');
  await expect(calendar(page).getByRole('grid')).toHaveAccessibleName('2026年11月');
  await expect(calendar(page)).toContainText('終了日（11/20）より後は選べません');
  // 期間の両端: 編集中は塗り、もう一方は輪
  await expect(cell(page, '2026年11月2日')).toHaveAttribute('aria-selected', 'true');
  await expect(cell(page, '2026年11月20日')).toHaveAttribute('aria-selected', 'false');

  // ポップオーバーはセルの右端にそろえて直下（間 6px）。開く動き（0.18 秒）が終わってから測る
  await calendar(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const c = await start.boundingBox();
  const p = await calendar(page).boundingBox();
  if (!c || !p) throw new Error('位置が取れません');
  expect(Math.abs(p.x + p.width - (c.x + c.width))).toBeLessThan(1.5);
  expect(Math.abs(p.y - (c.y + c.height + 6))).toBeLessThan(1.5);
  expect(p.width).toBeCloseTo(300, 0);

  // 同じセルの再クリックで閉じる
  await start.click();
  await expect(calendar(page)).toHaveCount(0);
  await expect(start).toHaveAttribute('aria-expanded', 'false');
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test('開始・終了はその日だけを変え、逆転する日は選べない。選ぶたびに Undo 1 ステップ', async ({
  page,
}) => {
  const start = dateCell(page, NAME, 'start');
  const end = dateCell(page, NAME, 'end');

  await pickDate(start, '2026-10-19');
  await expect(start).toHaveText('10/19');
  await expect(end).toHaveText('11/20');
  await expect(start).toBeFocused();

  // 前の月までスクロールして選ぶ
  await pickDate(start, '2026-09-28');
  await expect(start).toHaveText('9/28');
  await expect(end).toHaveText('11/20');

  // 開始は終了より後を選べない
  await start.click();
  await expect(calendar(page)).toContainText('終了日（11/20）より後は選べません');
  const after = cell(page, '2026年11月21日');
  await expect(after).toHaveAttribute('aria-disabled', 'true');
  await after.click({ force: true });
  await expect(calendar(page)).toBeVisible();
  await page.keyboard.press('Escape');

  await end.click();
  await expect(calendar(page)).toContainText('開始日（9/28）より前は選べません');
  const before = cell(page, '2026年9月27日');
  await expect(before).toHaveAttribute('aria-disabled', 'true');
  await before.click({ force: true });
  await expect(calendar(page)).toBeVisible();
  await expect(end).toHaveText('11/20');
  await pickInCalendar(page, '2026-09-28');
  await expect(end).toHaveText('9/28');

  // Undo は 1 回で 1 つ前の選択まで戻る
  await page.keyboard.press('Control+z');
  await expect(end).toHaveText('11/20');
  await page.keyboard.press('Control+z');
  await expect(start).toHaveText('10/19');
  await page.keyboard.press('Control+z');
  await expect(start).toHaveText('11/2');
  await expect(end).toHaveText('11/20');
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test('期間の両端をドラッグで動かせる（追い越さない）。離したら確定して Undo 1 ステップ', async ({
  page,
}) => {
  const start = dateCell(page, NAME, 'start');
  const end = dateCell(page, NAME, 'end');
  const dragDay = async (from: string, to: string) => {
    const a = await cell(page, from).boundingBox();
    const b = await cell(page, to).boundingBox();
    if (!a || !b) throw new Error('日が見えません');
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
    await page.mouse.up();
  };

  // 開始の欄から開いても、終了の端を動かせる
  await start.click();
  await dragDay('2026年11月20日', '2026年11月26日');
  await expect(calendar(page)).toHaveCount(0);
  await expect(start).toHaveText('11/2');
  await expect(end).toHaveText('11/26');

  // 開始の端を後ろへ
  await end.click();
  await dragDay('2026年11月2日', '2026年11月4日');
  await expect(start).toHaveText('11/4');
  await expect(end).toHaveText('11/26');

  // 端は他方を追い越さない（1 日まで）
  await end.click();
  await dragDay('2026年11月26日', '2026年11月3日');
  await expect(start).toHaveText('11/4');
  await expect(end).toHaveText('11/4');

  // 端でない日はドラッグしても何も変わらない
  await end.click();
  await dragDay('2026年11月10日', '2026年11月12日');
  await expect(calendar(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(end).toHaveText('11/4');

  await page.keyboard.press('Control+z');
  await expect(end).toHaveText('11/26');
  await page.keyboard.press('Control+z');
  await expect(start).toHaveText('11/2');
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test('ドラッグ中に下の端へ寄せると月をまたいでスクロールし、そこで離せる', async ({ page }) => {
  const end = dateCell(page, NAME, 'end');
  await end.click();
  const scroller = calendar(page).locator('[class*="_weeks_"]');
  const box = await scroller.boundingBox();
  const a = await cell(page, '2026年11月20日').boundingBox();
  if (!box || !a) throw new Error('位置が取れません');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, box.y + box.height + 20, { steps: 4 });
  await expect(calendar(page).getByRole('grid')).toHaveAccessibleName(/2027年|2026年12月/, {
    timeout: 3000,
  });
  // 端から離して止め、真ん中の日で離す
  const mx = box.x + box.width / 2;
  const my = box.y + box.height / 2;
  await page.mouse.move(mx, my, { steps: 3 });
  const target = await page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.closest('[data-day]')?.getAttribute('aria-label') ?? '',
    [mx, my] as const,
  );
  await page.mouse.up();
  const md = /^(\d+)年(\d+)月(\d+)日/.exec(target);
  if (!md) throw new Error(`日が読めません: ${target}`);
  expect(Number(md[1]) * 12 + Number(md[2])).toBeGreaterThan(2026 * 12 + 11);
  await expect(end).toHaveText(`${md[2]}/${md[3]}`);
});

test('ホイールで月が縦に流れ、‹ › と「今日」でも送れる', async ({ page }) => {
  await dateCell(page, NAME, 'end').click();
  const grid = calendar(page).getByRole('grid');
  await expect(grid).toHaveAccessibleName('2026年11月');
  const scroller = calendar(page).locator('[class*="_weeks_"]');
  await scroller.hover();
  await page.mouse.wheel(0, 36 * 5);
  await expect(grid).toHaveAccessibleName('2026年12月');
  await calendar(page).getByRole('button', { name: '次の月' }).click();
  await expect(grid).toHaveAccessibleName('2027年1月');
  await calendar(page).getByRole('button', { name: '前の月' }).click();
  await expect(grid).toHaveAccessibleName('2026年12月');
  await calendar(page).getByRole('button', { name: '前の月' }).click();
  await expect(grid).toHaveAccessibleName('2026年11月');
  await scroller.hover();
  await page.mouse.wheel(0, -36 * 8);
  await expect(grid).toHaveAccessibleName(/2026年(9|10)月/);
  await calendar(page).getByRole('button', { name: '今日' }).click();
  await expect(calendar(page).getByRole('gridcell', { name: /（今日）/ })).toBeInViewport();
});

test('キーボード: 矢印・PageUp/Down・Home/End で移動し Enter で決定、Esc は元のセルへ。外のショートカットは効かない', async ({
  page,
}) => {
  const start = dateCell(page, NAME, 'start');
  const end = dateCell(page, NAME, 'end');
  // 行を選択しておく（開いている間の Delete で消えないことを確かめる）
  await tree(page)
    .getByRole('button', { name: NAME, exact: true })
    .click({ modifiers: ['Control'] });
  await expect(tree(page).getByRole('checkbox', { name: `${NAME} を選択` })).toBeChecked();

  await start.focus();
  await page.keyboard.press('Enter');
  const focused = () => calendar(page).locator(':focus');
  await expect(focused()).toHaveAccessibleName(/^2026年11月2日/);
  await page.keyboard.press('ArrowRight');
  await expect(focused()).toHaveAccessibleName(/^2026年11月3日/);
  await page.keyboard.press('ArrowDown');
  await expect(focused()).toHaveAccessibleName(/^2026年11月10日/);
  await page.keyboard.press('PageDown');
  await expect(focused()).toHaveAccessibleName(/^2026年12月10日/);
  await expect(calendar(page).getByRole('grid')).toHaveAccessibleName('2026年12月');
  await page.keyboard.press('Home');
  await expect(focused()).toHaveAccessibleName(/^2026年12月7日/);
  await page.keyboard.press('End');
  await expect(focused()).toHaveAccessibleName(/^2026年12月13日/);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(focused()).toHaveAccessibleName(/^2026年10月13日/);
  // 月をまたぐと表示月も変わる
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(focused()).toHaveAccessibleName(/^2026年9月29日/);
  await expect(focused()).toBeInViewport();

  // 外のショートカットは効かない（行は消えず、Undo も走らない）
  await page.keyboard.press('Delete');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Control+a');
  await expect(calendar(page)).toBeVisible();
  await expect(tree(page).getByText('8 件')).toBeVisible();
  await expect(tree(page).getByRole('checkbox', { name: `${NAME} を選択` })).toBeChecked();

  // Esc で変更せずに閉じ、フォーカスは元のセルへ
  await page.keyboard.press('Escape');
  await expect(calendar(page)).toHaveCount(0);
  await expect(start).toBeFocused();
  await expect(start).toHaveText('11/2');
  // シートや選択は Esc で閉じない（カレンダーの Esc だけ）
  await expect(tree(page).getByRole('checkbox', { name: `${NAME} を選択` })).toBeChecked();

  // Enter で決定
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(calendar(page)).toHaveCount(0);
  await expect(start).toHaveText('11/1');
  await expect(end).toHaveText('11/20');
  await expect(start).toBeFocused();
});

test('画面下端に近いセルでは直上に開く', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  const last = tree(page)
    .getByRole('button', { name: / の開始日 .*（クリックでカレンダー）$/ })
    .last();
  await last.click();
  await calendar(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const c = await last.boundingBox();
  const p = await calendar(page).boundingBox();
  if (!c || !p) throw new Error('位置が取れません');
  // 下に開くと収まらない位置であること
  expect(c.y + c.height + 6 + p.height + 12).toBeGreaterThan(700);
  expect(Math.abs(p.y + p.height - (c.y - 6))).toBeLessThan(1.5);
  expect(Math.abs(p.x + p.width - (c.x + c.width))).toBeLessThan(1.5);
});

test('外側のクリックで変更せずに閉じる', async ({ page }) => {
  const end = dateCell(page, NAME, 'end');
  await end.click();
  await expect(calendar(page)).toBeVisible();
  await page.getByRole('banner').click({ position: { x: 600, y: 10 } });
  await expect(calendar(page)).toHaveCount(0);
  await expect(end).toHaveText('11/20');
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test('詳細シートの開始・終了もカレンダー。中を押してもシートは閉じず、日数は計算結果を表示', async ({
  page,
}) => {
  await tree(page).getByRole('button', { name: NAME, exact: true }).click();
  await expect(sheet(page)).toBeVisible();
  const startField = sheet(page).getByRole('button', { name: /^開始日 11\/2/ });
  const endField = sheet(page).getByRole('button', { name: /^終了日 11\/20/ });
  const days = sheet(page).getByRole('status', { name: '日数' });
  await expect(days).toHaveText('19 日');
  await expect(sheet(page).getByRole('textbox', { name: '日数' })).toHaveCount(0);

  await startField.click();
  await expect(calendar(page)).toBeVisible();
  await calendar(page).getByRole('button', { name: '次の月' }).click();
  await expect(sheet(page)).toBeVisible();
  await pickInCalendar(page, '2026-11-05');
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).getByRole('button', { name: /^開始日 11\/5/ })).toBeFocused();
  await expect(dateCell(page, NAME, 'start')).toHaveText('11/5');
  await expect(days).toHaveText('16 日');

  await endField.click();
  await pickInCalendar(page, '2026-12-05');
  await expect(days).toHaveText('31 日');
  await expect(endField).toHaveCount(0);
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test('マイルストーン: 開始だけ選べ、終了は「—」で無効', async ({ page }) => {
  await expect(
    tree(page).getByRole('button', { name: new RegExp(`^${MILESTONE} の終了日`) }),
  ).toHaveCount(0);
  const start = dateCell(page, MILESTONE, 'start');
  await start.click();
  await expect(calendar(page)).toHaveAccessibleName('マイルストーンの日付を選択');
  await expect(calendar(page)).toContainText('マイルストーンの日付を選びます');
  await pickInCalendar(page, '2026-12-28');
  await expect(start).toHaveText('12/28');

  await tree(page).getByRole('button', { name: MILESTONE, exact: true }).click();
  const endField = sheet(page).getByRole('button', { name: '終了日' });
  await expect(endField).toBeDisabled();
  await expect(endField).toHaveText('—');
  await expect(sheet(page).getByRole('status', { name: '日数' })).toHaveText('—');
});
