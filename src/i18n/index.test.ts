import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import frFtl from '../../src-tauri/crates/sn-i18n/locales/fr.ftl?raw';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(undefined)),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => {})),
}));

import {
  DEFAULT_AVAILABLE_LOCALES,
  __applyLocaleForTests,
  __resetI18nForTests,
  hasMessage,
  t,
  tOr,
  useLocale,
  useT,
} from './index';

describe('src/i18n', () => {
  afterEach(() => {
    __resetI18nForTests();
  });

  it('starts synchronously on en-US with all 6 starter locales and no bidi isolation marks', () => {
    expect(DEFAULT_AVAILABLE_LOCALES).toHaveLength(6);
    expect(t('setup-cta-get-started')).toBe('Get started');
    const collecting = t('tray-bg-collecting', { name: 'Drop', cur: 5, req: 30 });
    expect(collecting).toBe('Collecting Drop, 5 of 30 min');
    expect(collecting).not.toContain('\u2068');
    expect(collecting).not.toContain('\u2069');
  });

  it('tOr falls back cleanly when key is absent while t returns key id', () => {
    expect(hasMessage('setup-cta-get-started')).toBe(true);
    expect(hasMessage('missing-dynamic-key')).toBe(false);
    expect(t('missing-dynamic-key')).toBe('missing-dynamic-key');
    expect(tOr('missing-dynamic-key', 'Backend default')).toBe('Backend default');
    expect(tOr('setup-cta-get-started', 'Backend default')).toBe('Get started');
  });

  it('applies newer revisions, drops stale or equal revisions, and falls back to en-US for missing keys', () => {
    const appliedFr = __applyLocaleForTests({
      revision: 2,
      locale: 'fr',
      requested: 'fr',
      detected: 'en-US',
      ftl: frFtl,
      available: DEFAULT_AVAILABLE_LOCALES,
    });
    expect(appliedFr).toBe(true);
    expect(t('setup-cta-get-started')).toBe('Commencer');

    // Duplicate revision is ignored.
    const dup = __applyLocaleForTests({
      revision: 2,
      locale: 'en-US',
      requested: null,
      detected: 'en-US',
      ftl: '',
      available: DEFAULT_AVAILABLE_LOCALES,
    });
    expect(dup).toBe(false);
    expect(t('setup-cta-get-started')).toBe('Commencer');

    // Older revision is ignored.
    const stale = __applyLocaleForTests({
      revision: 1,
      locale: 'en-US',
      requested: null,
      detected: 'en-US',
      ftl: '',
      available: DEFAULT_AVAILABLE_LOCALES,
    });
    expect(stale).toBe(false);
    expect(t('setup-cta-get-started')).toBe('Commencer');

    // Partial FTL falls back to en-US for keys not present in the active bundle.
    const partial = __applyLocaleForTests({
      revision: 3,
      locale: 'fr',
      requested: 'fr',
      detected: 'en-US',
      ftl: 'setup-cta-get-started = Démarrer\n',
      available: DEFAULT_AVAILABLE_LOCALES,
    });
    expect(partial).toBe(true);
    expect(t('setup-cta-get-started')).toBe('Démarrer');
    expect(t('setup-cta-continue')).toBe('Continue');
  });

  it('supports SSR renderToStaticMarkup via useSyncExternalStore getServerSnapshot', () => {
    const Probe = () => {
      const translate = useT();
      const { locale } = useLocale();
      return createElement('span', null, `${locale}:${translate('nav-settings')}:${translate.or('absent-x', 'Fallback')}`);
    };
    const html = renderToStaticMarkup(createElement(Probe));
    expect(html).toBe('<span>en-US:Settings:Fallback</span>');
  });
});
