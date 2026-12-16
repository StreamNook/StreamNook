import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { windowHasHomeScreen } from './useChatSurfaceShown';

describe('every pop-out window route is known to mention routing (SN-886)', () => {
  const main = readFileSync(resolve(__dirname, '../main.tsx'), 'utf8');
  const routes = [...main.matchAll(/hash\.startsWith\('(#\/[^']+)'\)/g)].map((m) => m[1]);

  it('reads the pop-out routes main.tsx renders', () => {
    expect(routes).toEqual(expect.arrayContaining(['#/profile', '#/multichat', '#/nook-popout']));
  });

  it('treats each of them as a window with no Home screen', () => {
    expect(routes.filter((route) => windowHasHomeScreen(route))).toEqual([]);
  });

  it('keeps the main window as the one with a Home screen', () => {
    expect(windowHasHomeScreen('')).toBe(true);
    expect(windowHasHomeScreen('#/')).toBe(true);
  });
});
