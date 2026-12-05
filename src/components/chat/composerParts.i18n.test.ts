import { afterEach, describe, expect, it, vi } from 'vitest';
import frFtl from '../../../src-tauri/crates/sn-i18n/locales/fr.ftl?raw';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(undefined)),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => {})),
}));

import { DEFAULT_AVAILABLE_LOCALES, __applyLocaleForTests, __resetI18nForTests, t } from '../../i18n';
import { composerLook } from './composerParts';

describe('composerLook i18n', () => {
  afterEach(() => {
    __resetI18nForTests();
  });

  const base = {
    canSend: true,
    provider: 'twitch',
    signInOwed: false,
    watchStreak: false,
    resub: false,
    subOnlyBlocked: false,
    inputDisabled: false,
    roomModes: null,
  };

  it('keeps exact English placeholders by default and translates live when given an active translator', () => {
    expect(composerLook(undefined, base).placeholder).toBe('Send a message');
    expect(composerLook(undefined, { ...base, subOnlyBlocked: true }).placeholder).toBe('Subscriber-Only Mode');

    __applyLocaleForTests({
      revision: 1,
      locale: 'fr',
      requested: 'fr',
      detected: 'en-US',
      ftl: frFtl,
      available: DEFAULT_AVAILABLE_LOCALES,
    });

    const frLook = composerLook(undefined, base, t);
    expect(frLook.placeholder).toBe('Envoyer un message');
    expect(composerLook(undefined, { ...base, subOnlyBlocked: true }, t).placeholder).toBe('Mode abonnés uniquement');
    expect(composerLook(undefined, { ...base, canSend: false, provider: 'kick' }, t).placeholder).toBe(
      'Connectez votre compte Kick pour envoyer',
    );
  });
});
