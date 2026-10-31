import { describe, expect, it } from 'vitest';
import { nextAppearance, resolveTheme } from '../../src/lib/appearance';

describe('resolveTheme', () => {
  it('明示指定はそのまま使う', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('system は OS の配色に従う', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});

describe('nextAppearance', () => {
  it('いま見えている側の反対を返す', () => {
    expect(nextAppearance('light')).toBe('dark');
    expect(nextAppearance('dark')).toBe('light');
  });
});
