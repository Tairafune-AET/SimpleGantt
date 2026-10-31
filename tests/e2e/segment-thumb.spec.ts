import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures';

// ユーザー指定（DECISIONS.md）: ツールバーの切替は、押されている面（つまみ）が新しい位置へ滑る。
// フレームの間隔は端末の重さで変わるので、途中の位置ではなく「遷移が走ったこと」と最後の位置を確かめる

/** 切替で、つまみに走った遷移の種類と長さを集める */
async function thumbTransitions(group: Locator, press: Locator): Promise<string[]> {
  const thumb = group.locator('.seg-thumb');
  await thumb.evaluate((el) => {
    const w = window as unknown as { __runs: string[] };
    w.__runs = [];
    el.addEventListener('transitionrun', (e) => {
      w.__runs.push(
        `${(e as TransitionEvent).propertyName} ${getComputedStyle(el).transitionDuration}`,
      );
    });
  });
  await press.click();
  await group.page().waitForTimeout(700);
  return group.page().evaluate(() => (window as unknown as { __runs: string[] }).__runs);
}

for (const c of [
  { group: 'ズーム', from: '週', to: '四半期' },
  { group: '追加する種類', from: 'タスク', to: 'マイルストーン' },
]) {
  test(`「${c.group}」の切替は、つまみが ${c.from} から ${c.to} へ滑る`, async ({ page }) => {
    const group = page.getByRole('group', { name: c.group });
    const from = group.getByRole('button', { name: c.from, exact: true });
    const to = group.getByRole('button', { name: c.to, exact: true });
    const thumb = group.locator('.seg-thumb');
    await expect(from).toHaveAttribute('aria-pressed', 'true');
    const a = (await from.boundingBox())!;
    expect(Math.round((await thumb.boundingBox())!.x)).toBe(Math.round(a.x));

    const runs = await thumbTransitions(group, to);
    expect(runs).toContain('transform 0.26s, 0.26s');

    // 最後は新しい面の位置と幅にそろう
    const b = (await to.boundingBox())!;
    const t = (await thumb.boundingBox())!;
    expect(Math.round(t.x)).toBe(Math.round(b.x));
    expect(Math.round(t.width)).toBe(Math.round(b.width));
    await expect(to).toHaveAttribute('aria-pressed', 'true');
  });
}
