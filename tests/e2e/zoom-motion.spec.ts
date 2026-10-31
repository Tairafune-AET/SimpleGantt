import { saveStatus } from './helpers';
import { expect, test } from './fixtures';

// ズーム切替の動き: 月・四半期を含むどの切替でも、バーと今日線が画面上で飛ばずに旧→新の位置へ動くこと

interface Sample {
  t: number;
  bar: number;
  barWidth: number;
  today: number;
}

test('ズームを切り替えると、バーと今日線が飛ばずに新しい位置へ動く', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByText('Kory 再現 CST モデル構築・磁場確認').first()).toBeVisible();

  // 起動直後の最初の切替は、プロセスの立ち上がりで 1 フレームが長くなることがある。
  // 一度往復させてから測る（測るのは動きの形で、起動直後の初回の速さではない）
  const zoom = page.getByRole('group', { name: 'ズーム' });
  for (const warm of ['月', '週']) {
    await zoom.getByRole('button', { name: warm, exact: true }).click();
    await expect(page.locator('[class*="_morphing_"]')).toHaveCount(0);
  }

  for (const label of ['月', '四半期', '週', '日', '週']) {
    const samples = await page.evaluate(async (zoomLabel) => {
      const bar = document.querySelector('[aria-label^="Kory 再現 CST"]') as HTMLElement;
      const today = document.querySelector('[class*="_today_"]') as HTMLElement;
      const button = [...document.querySelectorAll('[aria-label="ズーム"] button')].find(
        (b) => b.textContent === zoomLabel,
      ) as HTMLButtonElement;
      const read = (t: number) => ({
        t,
        bar: bar.getBoundingClientRect().left,
        barWidth: bar.getBoundingClientRect().width,
        today: today.getBoundingClientRect().left,
      });
      const out = [read(0)];
      button.click();
      const t0 = performance.now();
      while (performance.now() - t0 < 600) {
        await new Promise((r) => requestAnimationFrame(r));
        out.push(read(performance.now() - t0));
      }
      return out;
    }, label);

    const before = samples[0] as Sample;
    const after = samples[samples.length - 1] as Sample;
    const moving = samples.filter((s) => s.t > 0 && s.t < 300);
    // 途中のフレームがあり、その間は旧と新の間にいる（どこかへ飛んでいない）。
    // フレームの間隔は端末の混み具合で変わるので、数は最低限だけ見る
    expect(moving.length, label).toBeGreaterThanOrEqual(2);
    const lo = Math.min(before.bar, after.bar) - 2;
    const hi = Math.max(before.bar, after.bar) + 2;
    for (const s of moving) {
      expect(s.bar, `${label} @${Math.round(s.t)}ms`).toBeGreaterThanOrEqual(lo);
      expect(s.bar, `${label} @${Math.round(s.t)}ms`).toBeLessThanOrEqual(hi);
    }
    // 動いている途中のフレームがある（瞬時に切り替わっていない）
    if (Math.abs(after.bar - before.bar) > 20) {
      expect(
        moving.some((s) => Math.abs(s.bar - before.bar) > 2 && Math.abs(s.bar - after.bar) > 2),
        label,
      ).toBe(true);
    }
    // 終わったら止まっている
    expect(Math.abs((samples[samples.length - 2] as Sample).bar - after.bar), label).toBeLessThan(
      1,
    );
  }

  // 日 → 週に戻ったら、今日線は表示幅の左 1/3
  const frac = await page.evaluate(() => {
    const tl = document.querySelector('section[aria-label="タイムライン"] .scroll') as HTMLElement;
    const today = document.querySelector('[class*="_today_"]') as HTMLElement;
    return (parseFloat(today.style.left) - tl.scrollLeft) / tl.clientWidth;
  });
  expect(frac).toBeCloseTo(1 / 3, 1);
  await expect(saveStatus(page)).toHaveText('保存済み');
});
