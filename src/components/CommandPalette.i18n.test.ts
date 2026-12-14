// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storageBacking = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => storageBacking.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storageBacking.set(k, String(v));
    },
    removeItem: (k: string) => {
      storageBacking.delete(k);
    },
    clear: () => {
      storageBacking.clear();
    },
  },
});

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(null)),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => {})),
}));
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => React.createElement('div', props, children),
  },
}));

import jaFtl from '../../src-tauri/crates/sn-i18n/locales/ja.ftl?raw';
import { __applyLocaleForTests, __resetI18nForTests, getLocaleSnapshot } from '../i18n';
import { useAppStore } from '../stores/AppStore';
import CommandPalette from './CommandPalette';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('Command Palette language quick actions', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    storageBacking.clear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    useAppStore.setState({ isCommandPaletteOpen: false, commandPaletteSeed: '' });
    __resetI18nForTests();
  });

  it('renders all 7 language Quick Actions for "language" without truncation', async () => {
    useAppStore.setState({ isCommandPaletteOpen: false, commandPaletteSeed: '' });
    await act(async () => {
      root.render(React.createElement(CommandPalette));
    });
    await act(async () => {
      useAppStore.setState({
        isCommandPaletteOpen: true,
        commandPaletteOpenedAt: Date.now(),
        commandPaletteSeed: 'language',
      });
    });

    const text = document.body.textContent ?? '';
    for (const label of [
      'Follow device language',
      'English',
      'Français',
      'Español',
      'Deutsch',
      'Português (Brasil)',
      '日本語',
    ]) {
      expect(text).toContain(label);
    }
  });

  it('finds all 7 language Quick Actions for "langue" and updates live when locale switches to Japanese', async () => {
    useAppStore.setState({ isCommandPaletteOpen: false, commandPaletteSeed: '' });
    await act(async () => {
      root.render(React.createElement(CommandPalette));
    });
    await act(async () => {
      useAppStore.setState({
        isCommandPaletteOpen: true,
        commandPaletteOpenedAt: Date.now(),
        commandPaletteSeed: 'langue',
      });
    });

    const { available } = getLocaleSnapshot();
    await act(async () => {
      __applyLocaleForTests({
        revision: 1,
        locale: 'ja',
        requested: 'ja',
        detected: 'en-US',
        available,
        ftl: jaFtl,
      });
    });

    const text = document.body.textContent ?? '';
    expect(text).toContain('言語を変更');
    for (const nativeName of ['English', 'Français', 'Español', 'Deutsch', 'Português (Brasil)', '日本語']) {
      expect(text).toContain(nativeName);
    }
  });

  it('matches English names and lowercase BCP-47 tags cleanly', async () => {
    const cases: [string, string][] = [
      ['japanese', '日本語'],
      ['german', 'Deutsch'],
      ['spanish', 'Español'],
      ['french', 'Français'],
      ['portuguese', 'Português (Brasil)'],
      ['pt-br', 'Português (Brasil)'],
    ];

    for (const [query, expectedNative] of cases) {
      useAppStore.setState({ isCommandPaletteOpen: false, commandPaletteSeed: '' });
      await act(async () => {
        root.render(React.createElement(CommandPalette));
      });
      await act(async () => {
        useAppStore.setState({
          isCommandPaletteOpen: true,
          commandPaletteOpenedAt: Date.now(),
          commandPaletteSeed: query,
        });
      });

      const text = document.body.textContent ?? '';
      expect(text, `query "${query}" should surface ${expectedNative}`).toContain(expectedNative);
    }
  });
});
