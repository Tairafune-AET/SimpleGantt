import { type Locator, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { dateCell, saveStatus, timeline, tree } from './helpers';

// Phase 3: SPEC 13 章「操作」の受け入れ基準

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(tree(page).getByText('8 件')).toBeVisible();
});

test.afterEach(async ({ page }) => {
  await expect(saveStatus(page)).toHaveText('保存済み');
});

const taskRow = (page: Page, name: string) =>
  tree(page)
    .locator('[aria-selected]')
    .filter({ has: page.getByRole('button', { name, exact: true }) });
const nameButton = (page: Page, name: string) =>
  tree(page).getByRole('button', { name, exact: true });
const startCell = (page: Page, name: string) => dateCell(page, name, 'start');
const endCell = (page: Page, name: string) => dateCell(page, name, 'end');
const sheet = (page: Page) => page.getByRole('complementary', { name: 'タスクの詳細' });
const bar = (page: Page, name: string) => timeline(page).locator(`[aria-label^="${name}、"]`);

async function dragBy(page: Page, target: Locator, dx: number, at: 'center' | 'right' = 'center') {
  const box = await target.boundingBox();
  if (!box) throw new Error('バーが見えません');
  const x = at === 'center' ? box.x + box.width / 2 : box.x + box.width - 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(x + (dx * i) / 6, y);
  await page.mouse.up();
}

test('「＋ タスクを追加」で作成 → 名前入力 → Enter で確定でき、空のまま確定すると作られない', async ({
  page,
}) => {
  await tree(page)
    .getByRole('button', { name: /にタスクを追加$/ })
    .click();
  const input = tree(page).getByLabel('タスク名');
  await expect(input).toBeFocused();
  await input.fill('新しい検討');
  await input.press('Enter');
  await expect(nameButton(page, '新しい検討')).toBeVisible();
  await expect(tree(page).getByText('9 件')).toBeVisible();

  // IME 変換中の Enter では確定しない
  await tree(page)
    .getByRole('button', { name: /にタスクを追加$/ })
    .click();
  await tree(page).getByLabel('タスク名').fill('へんかん');
  await tree(page)
    .getByLabel('タスク名')
    .dispatchEvent('keydown', { key: 'Enter', isComposing: true, keyCode: 229 });
  await expect(tree(page).getByLabel('タスク名')).toBeFocused();
  await tree(page).getByLabel('タスク名').fill('');
  await tree(page).getByLabel('タスク名').press('Enter');
  await expect(tree(page).getByText('9 件')).toBeVisible();
  await expect(tree(page).getByLabel('タスク名')).toHaveCount(0);
});

test('タスク名のクリックで詳細が開き、再クリックで閉じ、ダブルクリックは開閉せずに名前変更', async ({
  page,
}) => {
  const name = 'テストビーム条件決定';
  await nameButton(page, name).click();
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).getByRole('textbox').first()).toHaveValue(name);
  await nameButton(page, name).click();
  await expect(sheet(page)).toHaveCount(0);

  await nameButton(page, name).dblclick();
  const input = tree(page).getByLabel('タスク名');
  await expect(input).toBeFocused();
  await page.waitForTimeout(300);
  await expect(sheet(page)).toHaveCount(0);
  await input.fill('テストビーム条件の決定');
  await input.press('Enter');
  await expect(nameButton(page, 'テストビーム条件の決定')).toBeVisible();
});

test('ステータスピルから 4 種に切り替えられ、複数選択中は選択全体に適用される', async ({
  page,
}) => {
  const a = '理想（軸対称）PPM モデル';
  const b = '磁場差分評価（ε = B⊥/B_pk）';
  await taskRow(page, a)
    .getByRole('button', { name: /^ステータス/ })
    .click();
  const menu = page.getByRole('menu', { name: 'ステータスを変更' });
  await expect(menu.getByRole('menuitemradio')).toHaveText(['進行中', '未着手', '保留', '完了']);
  await menu.getByRole('menuitemradio', { name: '保留' }).click();
  await expect(
    taskRow(page, a).getByRole('button', { name: 'ステータス: 保留（クリックで変更）' }),
  ).toBeVisible();

  // キーボード: ↓ で移動して Enter
  await taskRow(page, a)
    .getByRole('button', { name: /^ステータス/ })
    .click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(taskRow(page, a).getByRole('button', { name: /ステータス: 完了/ })).toBeVisible();

  // 複数選択
  await nameButton(page, a).click({ modifiers: ['Control'] });
  await nameButton(page, b).click({ modifiers: ['Control'] });
  await taskRow(page, b)
    .getByRole('button', { name: /^ステータス/ })
    .click();
  await expect(menu.getByText('選択中の 2 件に適用')).toBeVisible();
  await menu.getByRole('menuitemradio', { name: '進行中' }).click();
  await expect(taskRow(page, a).getByRole('button', { name: /ステータス: 進行中/ })).toBeVisible();
  await expect(taskRow(page, b).getByRole('button', { name: /ステータス: 進行中/ })).toBeVisible();
});

test('バー本体のドラッグで移動、右端で伸縮し、日単位に吸着する。複数選択中は一緒に動く', async ({
  page,
}) => {
  const a = '理想（軸対称）PPM モデル'; // 11/2〜11/20
  const b = '磁場差分評価（ε = B⊥/B_pk）'; // 11/23〜12/4
  // 週表示は 1 日 14px。3 日 + 端数でも 3 日に吸着する
  await dragBy(page, bar(page, a), 14 * 3 + 4);
  await expect(startCell(page, a)).toHaveText('11/5');
  await expect(endCell(page, a)).toHaveText('11/23');
  await expect(sheet(page)).toHaveCount(0);

  await dragBy(page, bar(page, a), 14 * 2, 'right');
  await expect(startCell(page, a)).toHaveText('11/5');
  await expect(endCell(page, a)).toHaveText('11/25');

  // 1 回のドラッグ = Undo 1 ステップ
  await page.keyboard.press('Control+z');
  await expect(endCell(page, a)).toHaveText('11/23');

  await nameButton(page, a).click({ modifiers: ['Control'] });
  await nameButton(page, b).click({ modifiers: ['Control'] });
  await dragBy(page, bar(page, b), 14 * 7);
  await expect(startCell(page, a)).toHaveText('11/12');
  await expect(startCell(page, b)).toHaveText('11/30');

  // ドラッグせずに離したらクリック扱い（詳細を開く）
  await bar(page, a).click();
  await expect(sheet(page)).toBeVisible();
});

test('Ctrl / Shift+クリック・チェックボックス・Ctrl+A で選択し、一括バーからステータス変更と削除', async ({
  page,
}) => {
  const bulk = page.getByRole('toolbar', { name: '選択中のタスクの一括操作' });
  await nameButton(page, 'PPM 先行研究サーベイ').click({ modifiers: ['Control'] });
  await nameButton(page, 'テストビーム条件決定').click({ modifiers: ['Shift'] });
  await expect(bulk.getByText('5 件を選択中')).toBeVisible();

  await page.getByRole('checkbox', { name: '影響の有無を判定 を選択' }).check();
  await expect(bulk.getByText('6 件を選択中')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(bulk).toHaveCount(0);
  await page.keyboard.press('Control+a');
  await expect(bulk.getByText('8 件を選択中')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'すべてのタスクを選択' })).toBeChecked();

  await bulk.getByRole('button', { name: '保留' }).click();
  await expect(tree(page).getByRole('button', { name: /ステータス: 保留/ })).toHaveCount(8);

  await bulk.getByRole('button', { name: '削除' }).click();
  await expect(tree(page).getByText('0 件')).toBeVisible();
});

test('削除後の「元に戻す」と Ctrl+Z で完全に戻り、触っていないバーは動かない', async ({ page }) => {
  const name = 'Kory 再現 CST モデル構築・磁場確認';
  const other = bar(page, '透過率・中心軌道偏差の評価');
  const before = await other.boundingBox();

  await taskRow(page, name).hover();
  await taskRow(page, name)
    .getByRole('button', { name: `${name} を削除` })
    .click();
  const toast = page.getByText('1 件のタスクを削除しました');
  await expect(toast).toBeVisible();
  // 触っていないバーには位置の遷移を付けない（行が詰まっても飛ぶ動きを出さない）
  await expect(timeline(page).locator('[class*="_anim_"]')).toHaveCount(0);
  const after = await other.boundingBox();
  expect(after?.x).toBe(before?.x);
  expect(after?.y).toBe((before?.y ?? 0) - 34);

  await page.getByRole('button', { name: '元に戻す' }).click();
  await expect(nameButton(page, name)).toBeVisible();
  await expect(toast).toHaveCount(0);

  // テーマの削除も Ctrl+Z で配下ごと戻る
  const themeRow = tree(page)
    .locator('div', { has: page.getByText('8 件') })
    .last();
  await themeRow.hover();
  await tree(page)
    .getByRole('button', { name: /^テーマ .* を削除$/ })
    .click();
  await expect(page.getByText(/^テーマ「.*」と 8 件のタスクを削除しました$/)).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(tree(page).getByText('8 件')).toBeVisible();
  await expect(timeline(page).locator('[aria-label*="から"]')).toHaveCount(7);
});

test('キーボード: ← → で移動、Shift で 7 日、Ctrl で終了日、Delete で削除、Backspace でページが戻らない', async ({
  page,
}) => {
  const name = '理想（軸対称）PPM モデル';
  await nameButton(page, name).click({ modifiers: ['Control'] });
  await page.keyboard.press('ArrowRight');
  await expect(startCell(page, name)).toHaveText('11/3');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(startCell(page, name)).toHaveText('11/10');
  await page.keyboard.press('Control+ArrowLeft');
  await expect(endCell(page, name)).toHaveText('11/27');

  const url = page.url();
  await page.keyboard.press('Backspace');
  await expect(nameButton(page, name)).toHaveCount(0);
  expect(page.url()).toBe(url);
  await page.keyboard.press('Control+z');
  await expect(nameButton(page, name)).toBeVisible();
});

test('検索で一致しない行が薄くなり、Esc で消える', async ({ page }) => {
  const search = page.getByLabel('タスクを検索');
  await search.fill('ｋｏｒｙ');
  await expect(taskRow(page, 'PPM 先行研究サーベイ').getByRole('gridcell')).toHaveCSS(
    'opacity',
    '0.35',
  );
  await expect(taskRow(page, 'Kory 再現 geometry nominal 案').getByRole('gridcell')).toHaveCSS(
    'opacity',
    '1',
  );
  await search.press('Escape');
  await expect(search).toHaveValue('');
  await expect(taskRow(page, 'PPM 先行研究サーベイ').getByRole('gridcell')).toHaveCSS(
    'opacity',
    '1',
  );
});

test('詳細シートはシートの外を押すと閉じ、編集中のメモは確定してから閉じる', async ({ page }) => {
  const name = 'テストビーム条件決定';
  await nameButton(page, name).click();
  await expect(sheet(page)).toBeVisible();

  // シートの中を押しても閉じない
  await sheet(page).getByText('ステータス').click();
  await expect(sheet(page)).toBeVisible();

  // メモを書いたまま、チャートの何もないところ（時間軸ヘッダ）を押す
  await sheet(page).getByRole('textbox', { name: /メモ/ }).fill('ビーム電流 50 mA で確認');
  const scroller = timeline(page).locator('.scroll').first();
  const box = await scroller.boundingBox();
  if (!box) throw new Error('タイムラインが見えません');
  await page.mouse.click(box.x + 120, box.y + 30);
  await expect(sheet(page)).toHaveCount(0);

  // メモは保存されている
  await nameButton(page, name).click();
  await expect(sheet(page).getByRole('textbox', { name: /メモ/ })).toHaveValue(
    'ビーム電流 50 mA で確認',
  );

  // ツールバーなど他の場所でも閉じる
  await page.getByLabel('タスクを検索').click();
  await expect(sheet(page)).toHaveCount(0);
});

test('バー横の名前のクリックでもバーと同じように詳細が開き、別の名前で切り替わる', async ({
  page,
}) => {
  const label = (name: string) =>
    timeline(page).locator('[class*="_label_"]').filter({ hasText: name });
  await label('理想（軸対称）PPM モデル').click();
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).getByRole('textbox').first()).toHaveValue('理想（軸対称）PPM モデル');

  await label('テストビーム条件決定').click();
  await expect(sheet(page).getByRole('textbox').first()).toHaveValue('テストビーム条件決定');

  await label('テストビーム条件決定').click();
  await expect(sheet(page)).toHaveCount(0);

  // Ctrl+クリックは選択だけ（閉じた後もテストビームは選択されたまま）
  await label('理想（軸対称）PPM モデル').click({ modifiers: ['Control'] });
  await expect(page.getByText('2 件を選択中')).toBeVisible();
  await label('テストビーム条件決定').click({ modifiers: ['Control'] });
  await expect(page.getByText(/件を選択中/)).toHaveCount(0);
  await expect(sheet(page)).toHaveCount(0);
});

test('ツリーの列ヘッダに「ステータス」の文字を出さない', async ({ page }) => {
  await expect(tree(page).getByText('テーマ / タスク')).toBeVisible();
  await expect(tree(page).getByText('ステータス', { exact: true })).toHaveCount(0);
});
