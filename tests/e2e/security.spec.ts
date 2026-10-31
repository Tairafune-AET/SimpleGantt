import { expect, test } from './fixtures';

// Phase 7: 外部通信の禁止（SPEC A2）。層ごとに、外へ出ようとする要求が止まり「[blocked] …」が残ることを確かめる。
// 実際の外部ホストには届かない（届かないことを確かめている）

const EXTERNAL = 'https://example.com/';

test('要求の遮断: main のセッションからの外部への要求も取り消され、ログに残る', async ({
  app,
  mainLog,
}) => {
  const result = await app.evaluate(async ({ session }, url) => {
    try {
      await session.defaultSession.fetch(url);
      return 'reached';
    } catch (e) {
      return `blocked: ${(e as Error).message}`;
    }
  }, EXTERNAL);
  expect(result).toMatch(/^blocked: .*ERR_BLOCKED_BY_CLIENT/);
  await expect.poll(() => mainLog.join('\n')).toContain(`[blocked] request GET ${EXTERNAL}`);
});

test('画面からの外部への fetch・画像・フォントは CSP と要求の遮断で止まる', async ({ page }) => {
  const outcome = await page.evaluate(async (url) => {
    const fetchResult = await fetch(url).then(
      () => 'reached',
      () => 'blocked',
    );
    const imgResult = await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => resolve('reached');
      img.onerror = () => resolve('blocked');
      img.src = `${url}x.png`;
    });
    return { fetchResult, imgResult };
  }, EXTERNAL);
  expect(outcome).toEqual({ fetchResult: 'blocked', imgResult: 'blocked' });
});

test('画面遷移と新しいウィンドウは開かず、ログに残る', async ({ app, page, mainLog }) => {
  const before = page.url();
  const opened = await page.evaluate((url) => window.open(url) === null, EXTERNAL);
  expect(opened).toBe(true);
  await page.evaluate((url) => {
    window.location.href = url;
  }, EXTERNAL);
  await page.waitForTimeout(500);
  expect(page.url()).toBe(before);
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
  const log = mainLog.join('\n');
  expect(log).toContain(`[blocked] window.open ${EXTERNAL}`);
  expect(log).toContain(`[blocked] navigation ${EXTERNAL}`);
});

test('権限の要求（通知・位置）はすべて断る', async ({ page }) => {
  const result = await page.evaluate(async () => ({
    notification: await Notification.requestPermission(),
    geolocation: (await navigator.permissions.query({ name: 'geolocation' })).state,
  }));
  expect(result).toEqual({ notification: 'denied', geolocation: 'denied' });
});

test('CSP は <meta> と app:// の応答ヘッダの両方にあり、値が SPEC A2 どおり（connect-src は self、DECISIONS.md）', async ({
  app,
  page,
}) => {
  const expected =
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
    "font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
  const meta = await page.evaluate(() =>
    document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content'),
  );
  expect(meta).toBe(expected);
  const header = await app.evaluate(async ({ net }) => {
    const res = await net.fetch('app://research-gantt/index.html');
    return res.headers.get('content-security-policy');
  });
  expect(header).toBe(expected);
  // インラインのスクリプトは動かない（テーマの初期化は theme-init.js から）
  const inlineRan = await page.evaluate(async () => {
    const s = document.createElement('script');
    s.textContent = 'window.__inline = true';
    document.head.append(s);
    await new Promise((r) => setTimeout(r, 50));
    return (window as unknown as { __inline?: boolean }).__inline === true;
  });
  expect(inlineRan).toBe(false);
  await expect(page.locator('html')).toHaveAttribute('data-theme', /^(light|dark)$/);
});

test('Chromium の起動スイッチとスペルチェックの停止（SPEC A2「Chromium 内部」）', async ({
  app,
}) => {
  const state = await app.evaluate(({ app: a, session }) => ({
    switches: [
      'disable-background-networking',
      'disable-component-update',
      'disable-domain-reliability',
      'no-pings',
    ].every((s) => a.commandLine.hasSwitch(s)),
    features: a.commandLine.getSwitchValue('disable-features'),
    spellcheck: session.defaultSession.isSpellCheckerEnabled(),
  }));
  expect(state).toEqual({
    switches: true,
    features:
      'AutofillServerCommunication,MediaRouter,OptimizationHints,SpareRendererForSitePerProcess',
    spellcheck: false,
  });
});

test('普段の操作では何も遮断されない（自分の画面の読み込みは通る）', async ({ page, mainLog }) => {
  await expect(page.getByText('8 件')).toBeVisible();
  await page.getByRole('group', { name: 'ズーム' }).getByRole('button', { name: '月' }).click();
  await page.getByRole('button', { name: /モードに切り替え/ }).click();
  expect(mainLog.filter((l) => l.startsWith('[blocked]'))).toEqual([]);
});
