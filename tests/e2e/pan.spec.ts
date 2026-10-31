import { expect, test } from './fixtures';
import { dateCell, saveStatus, timeline, tree } from './helpers';

// タイムラインの何もないところをドラッグすると左右・上下に動く。バーの上はバーのドラッグのまま

test('何もないところのドラッグで左右に動き、縦スクロールがあれば上下にも動いてツリーが追従する', async ({
  page,
}) => {
  // 縦スクロールが出るよう低くする
  await page.setViewportSize({ width: 1200, height: 420 });
  await expect(tree(page).getByText('8 件')).toBeVisible();

  const scroller = timeline(page).locator('.scroll').first();
  const read = () => scroller.evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop }));
  const treeTop = () =>
    tree(page)
      .locator('.scroll')
      .first()
      .evaluate((el) => el.scrollTop);
  const before = await read();
  expect(await scroller.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);

  // バーの無い時間軸ヘッダを掴んで、左上へ 150 × 40 動かす（中身は右下へ流れる）
  const box = await scroller.boundingBox();
  if (!box) throw new Error('タイムラインが見えません');
  const x = box.x + box.width - 80;
  const y = box.y + 30;
  const hit = await page.evaluate(
    ([px, py]) => document.elementFromPoint(px as number, py as number)?.closest('[data-no-pan]'),
    [x, y],
  );
  expect(hit).toBeNull();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 75, y - 20, { steps: 3 });
  await page.mouse.move(x - 150, y - 40, { steps: 3 });
  await page.mouse.up();

  const after = await read();
  expect(after.left - before.left).toBe(150);
  // 下端で止まる（縦にスクロールできる量が 40px より少なければそこまで）
  const maxTop = await scroller.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(after.top - before.top).toBe(Math.min(40, maxTop - before.top));
  expect(after.top).toBeGreaterThan(0);
  // バーは動いていない
  await expect(dateCell(page, '理想（軸対称）PPM モデル', 'start')).toHaveText('11/2');
  await expect.poll(treeTop).toBe(after.top);
  // パンでは何も変えない（保存も走らない）
  await expect(saveStatus(page)).toHaveText('保存済み');
  await expect(page.getByRole('toolbar', { name: '選択中のタスクの一括操作' })).toHaveCount(0);
});

test('バーの上のドラッグはパンせず、バーを動かす', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(tree(page).getByText('8 件')).toBeVisible();
  const name = '理想（軸対称）PPM モデル';
  const scroller = timeline(page).locator('.scroll').first();
  // 起動時の「今日を左 1/3 へ」のスクロールが済んでから測る
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  const left0 = await scroller.evaluate((el) => el.scrollLeft);
  const bar = timeline(page).locator(`[aria-label^="${name}、"]`);
  const b = await bar.boundingBox();
  if (!b) throw new Error('バーが見えません');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 28, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(dateCell(page, name, 'start')).toHaveText('11/4');
  expect(await scroller.evaluate((el) => el.scrollLeft)).toBe(left0);
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test('バーの端を表示範囲の外まで伸ばすと、タイムラインが追従してスクロールし範囲も広がる', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const name = '理想（軸対称）PPM モデル';
  const scroller = timeline(page).locator('.scroll').first();
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  const before = await scroller.evaluate((el) => ({ left: el.scrollLeft, width: el.scrollWidth }));
  const view = await scroller.boundingBox();
  const bar = timeline(page).locator(`[aria-label^="${name}、"]`);
  const b = await bar.boundingBox();
  if (!view || !b) throw new Error('位置が取れません');

  // 右端を掴んで、タイムラインの右端まで持っていき、しばらく止める
  await page.mouse.move(b.x + b.width - 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(view.x + view.width - 8, b.y + b.height / 2, { steps: 8 });
  await page.waitForTimeout(1200);
  const during = await scroller.evaluate((el) => ({ left: el.scrollLeft, width: el.scrollWidth }));
  // バーの右端はポインタについてきている
  const moving = await bar.boundingBox();
  await page.mouse.up();

  expect(during.left).toBeGreaterThan(before.left + 300);
  expect(during.width).toBeGreaterThan(before.width);
  if (!moving) throw new Error('バーが見えません');
  expect(Math.abs(moving.x + moving.width - (view.x + view.width - 8))).toBeLessThan(20);
  // 開始は変わらず、終了だけが延びて確定する
  await expect(dateCell(page, name, 'start')).toHaveText('11/2');
  await expect(dateCell(page, name, 'end')).not.toHaveText('11/20');
  await expect(saveStatus(page)).toHaveText('保存済み');
  // 確定後も、離したところ（バーの右端）が見えている
  await expect(bar).toBeInViewport();
});

test('バーを左の端まで動かすと、範囲が前に広がって追従する', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const name = 'PPM 先行研究サーベイ'; // 9/13〜10/8（いちばん前）
  const scroller = timeline(page).locator('.scroll').first();
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  const view = await scroller.boundingBox();
  const bar = timeline(page).locator(`[aria-label^="${name}、"]`);
  await bar.scrollIntoViewIfNeeded();
  const b = await bar.boundingBox();
  if (!view || !b) throw new Error('位置が取れません');
  await page.mouse.move(b.x + 10, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(view.x + 8, b.y + b.height / 2, { steps: 8 });
  await page.waitForTimeout(1500);
  const left = await scroller.evaluate((el) => el.scrollLeft);
  await page.mouse.up();
  // 範囲の先頭（スクロール 0）で止まらず、前へ広がり続けている
  expect(left).toBeGreaterThan(0);
  await expect(dateCell(page, name, 'start')).not.toHaveText('9/13');
  const text = await dateCell(page, name, 'start').textContent();
  const [m] = (text ?? '').split('/').map(Number);
  // 8 月以前まで動いている
  expect(m).toBeLessThanOrEqual(8);
  await expect(saveStatus(page)).toHaveText('保存済み');
});
