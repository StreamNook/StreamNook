import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isPopoutWindow, POPOUT_HASH_PREFIXES } from './openBadgesInMain';

describe('openBadgesInMain popout routes', () => {
  it('recognizes every non-plugin popout hash route declared in src/main.tsx', () => {
    const mainSrc = readFileSync(resolve(__dirname, '../main.tsx'), 'utf8');
    const routes = [...mainSrc.matchAll(/hash\.startsWith\(['"](#\/[^'"]+)['"]\)/g)]
      .map((m) => m[1])
      .filter((r) => !r.startsWith('#/plugin/'));
    expect(routes.length).toBeGreaterThanOrEqual(5);
    for (const route of routes) {
      expect(POPOUT_HASH_PREFIXES, `missing popout route ${route}`).toContain(route);
      expect(isPopoutWindow(`${route}?foo=1`)).toBe(true);
    }
    expect(isPopoutWindow('')).toBe(false);
    expect(isPopoutWindow('#/')).toBe(false);
  });
});
