// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUuid } from './randomUuid';

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('randomUuid (GitHub #256 older WebKit safety)', () => {
  it('uses crypto.randomUUID when available', () => {
    const id = randomUuid();
    expect(id).toMatch(UUID_V4_RE);
  });

  it('falls back to RFC 4122 v4 via crypto.getRandomValues when randomUUID is absent or throws', () => {
    const origGetRandomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
    vi.stubGlobal('crypto', { getRandomValues: origGetRandomValues });
    expect(randomUuid()).toMatch(UUID_V4_RE);

    vi.stubGlobal('crypto', {
      randomUUID: () => {
        throw new Error('non-secure context');
      },
      getRandomValues: origGetRandomValues,
    });
    expect(randomUuid()).toMatch(UUID_V4_RE);
  });

  it('falls back cleanly without throwing when global crypto is absent or getRandomValues throws', () => {
    vi.stubGlobal('crypto', undefined);
    const id = randomUuid();
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(8);

    vi.stubGlobal('crypto', {
      getRandomValues: () => {
        throw new Error('quota');
      },
    });
    const fallback = randomUuid();
    expect(typeof fallback).toBe('string');
    expect(fallback.length).toBeGreaterThan(8);
  });

  it('guards previously unguarded boot/runtime crypto.randomUUID call sites', () => {
    const src = resolve(__dirname, '..');
    for (const rel of [
      'stores/AppStore.ts',
      'components/modroom/ModRoomPane.tsx',
      'components/settings/useSettingsFieldDraft.ts',
    ]) {
      const code = readFileSync(resolve(src, rel), 'utf8');
      expect(code, `${rel} must use randomUuid() instead of bare crypto.randomUUID()`).not.toContain('crypto.randomUUID(');
      expect(code).toContain('randomUuid()');
    }
  });
});
