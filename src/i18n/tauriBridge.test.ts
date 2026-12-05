import { afterEach, describe, expect, it, vi } from 'vitest';
import frFtl from '../../src-tauri/crates/sn-i18n/locales/fr.ftl?raw';
import jaFtl from '../../src-tauri/crates/sn-i18n/locales/ja.ftl?raw';

const order: string[] = [];
let eventHandler: ((event: { payload: unknown }) => void) | null = null;
let resolveInvoke: ((value: unknown) => void) | null = null;

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (_event: string, cb: (event: { payload: unknown }) => void) => {
    order.push('listen');
    eventHandler = cb;
    return () => {};
  }),
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => {
    order.push('invoke');
    return new Promise((resolve) => {
      resolveInvoke = resolve;
    });
  }),
}));

import { DEFAULT_AVAILABLE_LOCALES, __resetI18nForTests, getLocaleSnapshot } from './index';
import { __resetI18nBridgeForTests, installI18n } from './tauriBridge';

describe('src/i18n/tauriBridge', () => {
  afterEach(() => {
    order.length = 0;
    eventHandler = null;
    resolveInvoke = null;
    __resetI18nBridgeForTests();
    __resetI18nForTests();
  });

  it('registers the locale listener before invoking get_locale_bundle and drops stale invoke replies', async () => {
    const boot = installI18n();
    await Promise.resolve();
    await Promise.resolve();

    expect(order).toEqual(['listen', 'invoke']);
    expect(eventHandler).not.toBeNull();

    // A live revision 2 event arrives before the initial revision 0 invoke resolves.
    eventHandler!({
      payload: {
        revision: 2,
        locale: 'ja',
        requested: 'ja',
        detected: 'en-US',
        ftl: jaFtl,
        available: DEFAULT_AVAILABLE_LOCALES,
      },
    });
    expect(getLocaleSnapshot().locale).toBe('ja');

    resolveInvoke!({
      revision: 0,
      locale: 'fr',
      requested: 'fr',
      detected: 'en-US',
      ftl: frFtl,
      available: DEFAULT_AVAILABLE_LOCALES,
    });
    await boot;

    // Revision 0 must not overwrite revision 2.
    expect(getLocaleSnapshot().locale).toBe('ja');
    expect(getLocaleSnapshot().revision).toBe(2);
  });
});
