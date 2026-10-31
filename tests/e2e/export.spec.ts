import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { ROOT, expect, test } from './fixtures';
import { timeline, tree } from './helpers';

// Phase 9: PNG エクスポート（SPEC A5・A8「エクスポート」）。保存ダイアログとエクスプローラーは main でモックする

const OUT = path.join(ROOT, 'test-results', 'e2e-export');

interface DialogCall {
  defaultPath?: string;
  filters?: Array<{ name: string; extensions: string[] }>;
}

/** 保存ダイアログを、file を選んだ（null ならキャンセルした）ことにする。呼ばれた内容を集める */
async function mockDialog(app: ElectronApplication, file: string | null): Promise<void> {
  await app.evaluate(({ dialog, shell }, chosen) => {
    const g = globalThis as unknown as { __dialog: unknown[]; __shown: string[] };
    g.__dialog ??= [];
    g.__shown ??= [];
    Object.assign(dialog, {
      showSaveDialog: async (_win: unknown, opts: unknown) => {
        g.__dialog.push(opts);
        return chosen ? { canceled: false, filePath: chosen } : { canceled: true };
      },
    });
    Object.assign(shell, { showItemInFolder: (p: string) => g.__shown.push(p) });
  }, file);
}

async function dialogCalls(app: ElectronApplication): Promise<DialogCall[]> {
  return app.evaluate(() => (globalThis as unknown as { __dialog: DialogCall[] }).__dialog);
}

const exportButton = (page: Page) => page.getByRole('button', { name: /^エクスポート/ });
const toast = (page: Page) => page.getByRole('status').filter({ hasText: '画像を保存しました' });

/** PNG の幅と高さ（IHDR） */
async function pngSize(
  file: string,
): Promise<{ width: number; height: number; signature: boolean }> {
  const b = await readFile(file);
  return {
    signature: b
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    width: b.readUInt32BE(16),
    height: b.readUInt32BE(20),
  };
}

/** 画像の (x, y) の色を、画面の中で読み直して返す（'r,g,b'） */
async function pixel(page: Page, file: string, x: number, y: number): Promise<string> {
  const base64 = (await readFile(file)).toString('base64');
  return page.evaluate(
    async ({ base64, x, y }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${base64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(x, y, 1, 1).data;
      return `${d[0]},${d[1]},${d[2]}`;
    },
    { base64, x, y },
  );
}

test.beforeEach(async () => {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
});

test('ツールバーの「エクスポート」は検索欄とテーマ切替の間にあり、説明が出る', async ({ page }) => {
  const button = exportButton(page);
  await expect(button).toBeEnabled();
  await expect(button).toHaveAttribute(
    'title',
    '表示中の期間を画像（PNG）でエクスポート（Ctrl+Shift+E）',
  );
  const order = await page.getByRole('banner').evaluate((bar) => {
    const items = [...bar.querySelectorAll('input[type="search"], button')];
    return items.map((el) => el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '');
  });
  const i = order.findIndex((t) => t.startsWith('エクスポート'));
  expect(order.slice(0, i).some((t) => /検索/.test(t))).toBe(true);
  expect(order[i + 1]).toMatch(/モードに切り替え/);
});

test('保存ダイアログで選んだ場所に 2 倍の PNG が保存され、トーストの「フォルダを開く」でその場所を開く', async ({
  app,
  page,
  mainLog,
}) => {
  const file = path.join(OUT, '計画.png');
  await mockDialog(app, file);
  await exportButton(page).click();
  await expect(toast(page)).toBeVisible({ timeout: 20_000 });

  // ダイアログ: 種類は PNG だけ、既定の場所は初回は「ピクチャ」、名前は ＜ワークスペース名＞_＜開始＞_＜終了＞.png
  const [call] = await dialogCalls(app);
  const pictures = await app.evaluate(({ app: a }) => a.getPath('pictures'));
  expect(call?.filters).toEqual([{ name: 'PNG 画像', extensions: ['png'] }]);
  expect(path.dirname(call?.defaultPath ?? '')).toBe(pictures);
  expect(path.basename(call?.defaultPath ?? '')).toMatch(
    /^275GHz TWT development_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.png$/,
  );

  const png = await pngSize(file);
  expect(png.signature).toBe(true);
  await expect(toast(page)).toHaveText(
    new RegExp(`画像を保存しました（PNG・${png.width} × ${png.height} px）`),
  );
  // 2 倍の解像度（CSS px は偶数幅になる）
  expect(png.width % 2).toBe(0);
  expect(png.height % 2).toBe(0);

  // 画面に出ている期間の日数ぶんの幅（週表示 14px/日。左右の余白 28・ツリー 430・枠を足す）
  const [, from, to] =
    /_(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})\.png$/.exec(call?.defaultPath ?? '') ?? [];
  const days = (Date.parse(to ?? '') - Date.parse(from ?? '')) / 86_400_000 + 1;
  const visible = await timeline(page).evaluate((el) => el.clientWidth);
  expect(Math.abs(days * 14 - visible)).toBeLessThanOrEqual(28);
  expect(Math.abs(png.width / 2 - (28 * 2 + 430 + days * 14))).toBeLessThanOrEqual(6);

  // 背景は不透明なライトの色（#F7F5FA）。ガラスやブロブは写らない
  expect(await pixel(page, file, 4, 4)).toBe('247,245,250');

  // フォントの埋め込みは app:// の同梱ファイルだけを読み、外へは何も出さない（SPEC A2）
  expect(mainLog.filter((l) => l.startsWith('[blocked]'))).toEqual([]);

  await toast(page).getByRole('button', { name: 'フォルダを開く' }).click();
  const shown = await app.evaluate(() => (globalThis as unknown as { __shown: string[] }).__shown);
  expect(shown).toEqual([file]);
});

test('キャンセルでは何も起きず、前回保存したフォルダが次回の既定になる', async ({ app, page }) => {
  await mockDialog(app, null);
  await exportButton(page).click();
  await expect.poll(async () => (await dialogCalls(app)).length).toBe(1);
  await expect(exportButton(page)).toHaveText('エクスポート');
  await expect(toast(page)).toHaveCount(0);

  const file = path.join(OUT, 'sub', 'a.png');
  await mkdir(path.dirname(file), { recursive: true });
  await mockDialog(app, file);
  // Ctrl+Shift+E でも書き出せる
  await page.keyboard.press('Control+Shift+E');
  await expect(toast(page)).toBeVisible({ timeout: 20_000 });
  expect((await stat(file)).size).toBeGreaterThan(0);

  await mockDialog(app, null);
  await exportButton(page).click();
  await expect.poll(async () => (await dialogCalls(app)).length).toBe(3);
  const calls = await dialogCalls(app);
  expect(path.dirname(calls[2]?.defaultPath ?? '')).toBe(path.dirname(file));
});

test('ダークでは暗い配色で書き出され、検索で薄い行や選択が写らない', async ({ app, page }) => {
  await page.getByRole('button', { name: /ダークモードに切り替え/ }).click();
  await tree(page)
    .getByRole('button', { name: 'テストビーム条件決定', exact: true })
    .click({
      modifiers: ['Control'],
    });
  await page.getByRole('searchbox').fill('磁場');
  const file = path.join(OUT, 'dark.png');
  await mockDialog(app, file);
  await exportButton(page).click();
  await expect(toast(page)).toBeVisible({ timeout: 20_000 });
  // 背景 #14132A
  expect(await pixel(page, file, 4, 4)).toBe('20,19,42');
});

test.describe('タスクが 0 件', () => {
  test.use({ data: 'empty' });
  test('「エクスポート」は押せない', async ({ page }) => {
    await expect(exportButton(page)).toBeDisabled();
  });
});
