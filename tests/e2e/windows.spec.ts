import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { calendar, dateCell, saveStatus, timeline, tree } from './helpers';

// SPEC 13 章「Windows 固有」のうち、ブラウザで再現できるもの

async function open(page: Page) {
  await expect(tree(page).getByText('8 件')).toBeVisible();
}

/** その時間帯での今日の「M/D」 */
function todayIn(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value;
  return `${get('month')}/${get('day')}`;
}

const tomorrowIn = (timeZone: string) => todayIn(timeZone, new Date(Date.now() + 86_400_000));

for (const timeZone of ['Pacific/Honolulu', 'Pacific/Kiritimati']) {
  test.describe(`タイムゾーン ${timeZone}（UTC${timeZone === 'Pacific/Honolulu' ? '−10' : '+14'}）`, () => {
    test('日付が 1 日ずれない', async ({ page }) => {
      // Electron では Playwright の timezoneId が効かないので、CDP で時間帯を差し替えてから読み直す
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setTimezoneOverride', { timezoneId: timeZone });
      await page.reload();
      await open(page);
      const start = (name: string) => dateCell(page, name, 'start');
      await expect(start('PPM 先行研究サーベイ')).toHaveText('9/13');
      await expect(dateCell(page, 'PPM 先行研究サーベイ', 'end')).toHaveText('10/8');
      await expect(start('影響の有無を判定')).toHaveText('12/24');

      // 今日線と新規タスクの開始日は、その時間帯のローカルの今日
      const today = todayIn(timeZone);
      await expect(timeline(page).getByText(`今日 ${today}`)).toHaveCount(1);
      await tree(page)
        .getByRole('button', { name: /にタスクを追加$/ })
        .click();
      await tree(page).getByLabel('タスク名').fill('時差確認');
      await tree(page).getByLabel('タスク名').press('Enter');
      await expect(start('時差確認')).toHaveText(today);

      // カレンダーの「今日」の印と選択中の日も、その時間帯の今日。翌日を選んでも 1 日ずれない
      await start('時差確認').click();
      const [m, d] = today.split('/');
      const todayCell = calendar(page).getByRole('gridcell', { name: /（今日）/ });
      await expect(todayCell).toHaveAccessibleName(new RegExp(`年${m}月${d}日（今日）（選択中）$`));
      await expect(todayCell).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await expect(start('時差確認')).toHaveText(tomorrowIn(timeZone));
      await expect(saveStatus(page)).toHaveText('保存済み');
    });
  });
}

// ユーザー指定（DECISIONS.md）: Windows の「アニメーション効果」がオフでも動きは止めない
test('「アニメーション効果」オフ（prefers-reduced-motion）でも動く', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);

  // ← → で動かしたバーは 0.26 秒で滑る
  const name = '理想（軸対称）PPM モデル';
  await tree(page)
    .getByRole('button', { name, exact: true })
    .click({ modifiers: ['Control'] });
  await page.keyboard.press('ArrowRight');
  await expect(timeline(page).locator(`[aria-label^="${name}、"]`)).toHaveCSS(
    'transition-duration',
    '0.26s, 0.26s',
  );

  // ズーム切替は補間する
  await page.getByRole('group', { name: 'ズーム' }).getByRole('button', { name: '月' }).click();
  await expect(timeline(page).locator('[class*="_morphing_"]')).toHaveCount(1);

  // 詳細シートのスライドイン
  await tree(page).getByRole('button', { name: 'テストビーム条件決定', exact: true }).click();
  const sheet = page.getByRole('complementary', { name: 'タスクの詳細' });
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveCSS('animation-duration', '0.28s');
});

test('ハイコントラスト（forced-colors）でもバーが見え、操作できる', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await open(page);
  const name = '理想（軸対称）PPM モデル';
  const bar = timeline(page).locator(`[aria-label^="${name}、"]`);
  // 塗りが透明にならず、枠がある
  const bg = await bar.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgba(0, 0, 0, 0)');
  await expect(bar).toHaveCSS('border-top-style', 'solid');

  const b = await bar.boundingBox();
  if (!b) throw new Error('バーが見えません');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 14, b.y + b.height / 2, { steps: 3 });
  await page.mouse.up();
  await expect(dateCell(page, name, 'start')).toHaveText('11/3');
  await expect(saveStatus(page)).toHaveText('保存済み');
});

test.describe('表示倍率 150%', () => {
  test.use({ launchArgs: ['--force-device-scale-factor=1.5'] });

  test('バーと罫線の位置が整数 px で、文字が欠けない', async ({ page }) => {
    await open(page);
    const fractional = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[class*="_bar_"], [class*="_gridLine_"]')]
        .filter((el) => !Number.isInteger(parseFloat(el.style.left || '0')))
        .map((el) => el.style.left),
    );
    expect(fractional).toEqual([]);
    // 日本語の名前が省略記号付きで収まり、title で全文が読める
    const name = tree(page).getByRole('button', {
      name: 'Kory 再現 CST モデル構築・磁場確認',
      exact: true,
    });
    await expect(name).toHaveAttribute('title', /Kory 再現 CST モデル構築・磁場確認/);
    await expect(name).toHaveCSS('text-overflow', 'ellipsis');
  });
});

test('Alt+← と Backspace で意図せずページが戻らない', async ({ page }) => {
  await open(page);
  const url = page.url();
  await page.keyboard.press('Alt+ArrowLeft');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(300);
  expect(page.url()).toBe(url);
});

test('IME 変換中の Enter / Esc ではワークスペース名を確定・破棄しない', async ({ page }) => {
  await open(page);
  const ws = page.getByLabel('ワークスペース名');
  await ws.fill('かいはつ');
  for (const key of ['Enter', 'Escape']) {
    await ws.dispatchEvent('keydown', { key, isComposing: true, keyCode: 229 });
  }
  await expect(ws).toBeFocused();
  await expect(ws).toHaveValue('かいはつ');
  await ws.press('Enter');
  await expect(page).toHaveTitle('Research Gantt — かいはつ');
  await expect(saveStatus(page)).toHaveText('保存済み');
});
