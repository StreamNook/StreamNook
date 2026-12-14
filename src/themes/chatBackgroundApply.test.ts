// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from './chatBackgroundStrength.fixture.json';
import { CHAT_BACKGROUND_PRESETS, type ChatBackgroundStrengths } from './chatBackgroundStrength';

const h = vi.hoisted(() => ({
  invoke: vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(),
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: (cmd: string, args?: unknown) => h.invoke(cmd, args) }));
vi.mock('../utils/platform', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  IS_MOBILE: false,
}));

import { applyTheme, getThemeById, isChatBackgroundFaint } from './index';

const STRENGTHS = fixture as Record<string, ChatBackgroundStrengths>;
const painted = (preset: string): string => document.documentElement.style.getPropertyValue(`--chat-bg-strength-${preset}`);
const settle = () => new Promise<void>((r) => setTimeout(r, 0));

beforeEach(() => {
  h.invoke.mockReset();
  h.invoke.mockRejectedValue(new Error('no bridge'));
  document.documentElement.removeAttribute('style');
});

describe('applyTheme writes the chat background strengths', () => {
  it.each(['nord', 'winters-glass'])('paints every style of %s as the fixture says', (id) => {
    applyTheme(getThemeById(id)!);
    for (const preset of CHAT_BACKGROUND_PRESETS) {
      expect(painted(preset), `${id} ${preset}`).toBe(String(STRENGTHS[id][preset]));
    }
  });

  it('knows a style is faint on a tight theme and not on a roomy one', () => {
    applyTheme(getThemeById('nord')!);
    expect(isChatBackgroundFaint('gradient')).toBe(true);
    expect(isChatBackgroundFaint('vignette')).toBe(false);
    applyTheme(getThemeById('winters-glass')!);
    expect(isChatBackgroundFaint('gradient')).toBe(false);
  });

  it('tags faint styles only on a theme where some style is faint, and only those', () => {
    const faintOn = (id: string) => {
      applyTheme(getThemeById(id)!);
      return CHAT_BACKGROUND_PRESETS.filter(isChatBackgroundFaint);
    };
    expect(faintOn('nord')).toEqual(['gradient', 'dots', 'grid', 'mesh']);
    expect(faintOn('winters-glass')).toEqual([]);
  });

  it('never calls a style faint when text contrast is not what holds it back', () => {
    const glass = getThemeById('winters-glass')!;
    applyTheme({ ...glass, id: 'custom-dark-accent', palette: { ...glass.palette, accent: '#4a148c' } });
    expect(painted('gradient')).toBe('3');
    expect(isChatBackgroundFaint('gradient')).toBe(false);
  });

  it('works the strengths out again with the secondary text Rust lifts', async () => {
    h.invoke.mockResolvedValue({ textSecondary: '#ffffff' });
    applyTheme(getThemeById('nord')!);
    expect(painted('gradient')).toBe(String(STRENGTHS.nord.gradient));
    await settle();
    expect(document.documentElement.style.getPropertyValue('--color-text-secondary')).toBe('#ffffff');
    expect(parseFloat(painted('gradient'))).toBeGreaterThan(STRENGTHS.nord.gradient);
    expect(isChatBackgroundFaint('gradient')).toBe(false);
  });
});
