// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act, createElement, type ReactNode } from 'react';
import frFtl from '../../src-tauri/crates/sn-i18n/locales/fr.ftl?raw';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: ReactNode }) => children ?? null,
  motion: {
    div: ({ children, className, style }: { children?: ReactNode; className?: string; style?: Record<string, unknown> }) =>
      createElement('div', { className, style }, children),
  },
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn((cmd: string) => {
    if (cmd === 'check_components_installed') return Promise.resolve(true);
    if (cmd === 'get_alert_types') return Promise.resolve([]);
    return Promise.resolve(undefined);
  }),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => {})),
}));

vi.mock('@tauri-apps/api/window', () => {
  const win = {
    isMaximized: () => Promise.resolve(false),
    onResized: () => Promise.resolve(() => {}),
    minimize: () => Promise.resolve(),
    toggleMaximize: () => Promise.resolve(),
    close: () => Promise.resolve(),
  };
  return {
    getCurrentWindow: () => win,
    Window: { getCurrent: () => win },
  };
});

import { DEFAULT_AVAILABLE_LOCALES, __applyLocaleForTests, __resetI18nForTests } from '../i18n';
import SetupWizard from './SetupWizard';
import SetupNotificationsStep from './SetupNotificationsStep';

describe('SetupWizard i18n', () => {
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, String(v));
      },
      removeItem: (k: string) => {
        storage.delete(k);
      },
      clear: () => storage.clear(),
    },
  });

  afterEach(() => {
    __resetI18nForTests();
    storage.clear();
    document.body.innerHTML = '';
  });

  it('mounts LanguagePicker on Step 0 and updates wizard copy live on locale switch', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(createElement(SetupWizard, { isOpen: true, onClose: () => {} }));
    });

    expect(host.querySelector('button[aria-haspopup="listbox"]')).toBeTruthy();
    expect(host.textContent).toContain('Welcome to');
    expect(host.textContent).toContain('Get started');

    await act(async () => {
      __applyLocaleForTests({
        revision: 1,
        locale: 'fr',
        requested: 'fr',
        detected: 'en-US',
        ftl: frFtl,
        available: DEFAULT_AVAILABLE_LOCALES,
      });
    });

    expect(host.textContent).toContain('Bienvenue dans');
    expect(host.textContent).toContain('Commencer');

    await act(async () => {
      root.unmount();
    });
  });

  it('SetupNotificationsStep translates known alert IDs and falls back cleanly via t.or for unknown IDs', async () => {
    __applyLocaleForTests({
      revision: 1,
      locale: 'fr',
      requested: 'fr',
      detected: 'en-US',
      ftl: frFtl,
      available: DEFAULT_AVAILABLE_LOCALES,
    });

    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        createElement(SetupNotificationsStep, {
          types: [
            {
              id: 'live',
              title: 'Live channels',
              detail: 'When a channel you follow goes live',
              setting: 'live_notifications.show_live_notifications',
              channel: 'live-channels',
              setup: true,
              platforms: ['desktop'],
            },
            {
              id: 'future_untranslated_alert',
              title: 'Future alert',
              detail: 'Backend detail fallback',
              setting: 'live_notifications.future',
              channel: 'future',
              setup: true,
              platforms: ['desktop'],
            },
          ],
          choices: {},
          onChoose: () => {},
        }),
      );
    });

    expect(host.textContent).toContain('Chaînes en direct');
    expect(host.textContent).toContain('Afficher dans');
    expect(host.textContent).toContain('Future alert');
    expect(host.textContent).toContain('Backend detail fallback');
    expect(host.textContent).not.toContain('alert-type-future_untranslated_alert');

    await act(async () => {
      root.unmount();
    });
  });
});
