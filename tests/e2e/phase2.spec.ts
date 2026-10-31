import { saveStatus } from './helpers';
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';

// Phase 2: seed がツリーとタイムラインに同じ行位置で描かれ、折りたたみ・ズームが効くこと

const tree = (page: Page) => page.getByRole('region', { name: 'テーマとタスク' });
const timeline = (page: Page) => page.getByRole('region', { name: 'タイムライン' });

test('seed の 8 件がツリーとタイムラインに出て、行の位置が揃う', async ({ page }) => {
  await expect(
    tree(page).getByText('研究テーマ1：3次元磁界分布が TWT 特性に及ぼす影響'),
  ).toBeVisible();
  await expect(tree(page).getByText('8 件')).toBeVisible();
  await expect(tree(page).getByText('Kory 再現 CST モデル構築・磁場確認')).toBeVisible();
  await expect(tree(page).getByRole('button', { name: /ステータス: 進行中/ })).toHaveCount(1);

  // 7 本のバーと 1 つのマイルストーン
  await expect(timeline(page).locator('[aria-label*="から"]')).toHaveCount(7);
  await expect(timeline(page).getByText('影響の有無を判定')).toBeVisible();

  // ツリーの行とタイムラインの行帯の上端が一致する
  const tops = await page.evaluate(() => {
    const t = document.querySelector('section[aria-label="テーマとタスク"] .scroll > div');
    const bands = document.querySelectorAll(
      'section[aria-label="タイムライン"] [class*="rowBand"]',
    );
    return [...(t?.children ?? [])].map((r, i) => [
      Math.round(r.getBoundingClientRect().top),
      Math.round(bands[i]?.getBoundingClientRect().top ?? -1),
    ]);
  });
  expect(tops).toHaveLength(10);
  for (const [a, b] of tops) expect(a).toBe(b);
});

test('テーマを折りたたむと両ペインから配下の行が消え、開くと戻る', async ({ page }) => {
  const name = 'PPM 先行研究サーベイ';
  await tree(page)
    .getByRole('button', { name: /を折りたたむ$/ })
    .click();
  await expect(tree(page).getByText(name)).toHaveCount(0);
  await expect(timeline(page).getByText(name)).toHaveCount(0);
  await tree(page)
    .getByRole('button', { name: /を展開$/ })
    .click();
  await expect(tree(page).getByText(name)).toBeVisible();
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test('ズームで時間軸の目盛りが変わり、今日線のホバーで日付が出る', async ({ page }) => {
  await expect(tree(page).getByText('8 件')).toBeVisible();
  const zoom = page.getByRole('group', { name: 'ズーム' });
  await zoom.getByRole('button', { name: '四半期' }).click();
  await expect(
    timeline(page)
      .getByText(/^\d{4} Q[1-4]$/)
      .first(),
  ).toBeVisible();
  await zoom.getByRole('button', { name: '週' }).click();
  await expect(timeline(page).getByText(/^\d{4} Q[1-4]$/)).toHaveCount(0);

  // ズーム切替の動きが終わってから今日線に重ねる（動いている間は線がカーソルの下から逃げる）
  await expect(timeline(page).locator('[class*="_morphing_"]')).toHaveCount(0);
  const chip = timeline(page).getByText(/^今日 \d{1,2}\/\d{1,2}$/);
  await expect(chip).toHaveCSS('opacity', '0');
  await chip.locator('..').hover();
  await expect(chip).toHaveCSS('opacity', '1');
  await expect(saveStatus(page)).toHaveText('保存済み');
});
