// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act, createElement, type ReactNode } from 'react';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../utils/platform', () => ({
  IS_MOBILE: true,
  IS_ANDROID: true,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IMG_DECODING: 'async',
  MAC_TRAFFIC_LIGHT_INSET_PX: 92,
}));

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: ReactNode }) => children ?? null,
  motion: {
    div: ({ children, className, style }: { children?: ReactNode; className?: string; style?: Record<string, unknown> }) =>
      createElement('div', { className, style }, children),
    span: ({ className, style }: { className?: string; style?: Record<string, unknown> }) =>
      createElement('span', { className, style }),
  },
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn((cmd: string) => {
    if (cmd === 'check_components_installed') return Promise.resolve(true);
    if (cmd === 'get_alert_types') {
      return Promise.resolve([
        {
          id: 'live',
          title: 'Live channels',
          detail: 'When a channel you follow goes live',
          setting: 'live_notifications.show_live_notifications',
          channel: 'live-channels',
          setup: true,
        },
      ]);
    }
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

vi.mock('../mobile/setup/NotificationsStep', () => ({
  default: () => createElement('div', { 'data-testid': 'mobile-notifications-step' }, 'Mobile Notifications'),
}));

import SetupWizard from './SetupWizard';
import { useAppStore } from '../stores/AppStore';
import { installBackHandler } from '../mobile/navStore';
import { installInPlaceBackHandler } from '../mobile/inPlaceBack';

function buttonByText(host: HTMLElement, text: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
}

describe('SN-584: mobile SetupWizard Next, Back, and hardware Back navigation', () => {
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

  beforeEach(() => {
    storage.clear();
    useAppStore.setState({ isAuthenticated: true });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('walks forward through every mobile step and steps back cleanly from Done and Accounts without bouncing off Step 1', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(createElement(SetupWizard, { isOpen: true, onClose: () => {} }));
    });

    // Step 0: Welcome (real Android __SN_BACK__ should not be consumed here)
    delete (window as Window & { __SN_BACK__?: () => boolean }).__SN_BACK__;
    installBackHandler();
    const snBack = () => (window as Window & { __SN_BACK__?: () => boolean }).__SN_BACK__?.() ?? false;
    expect(host.textContent).toContain('Get started');
    expect(buttonByText(host, 'Back')).toBeUndefined();
    expect(snBack()).toBe(false);

    // Step 0 -> Step 2 (skips already-installed Step 1)
    await act(async () => {
      buttonByText(host, 'Get started')!.click();
    });
    expect(host.textContent).toContain('Continue');
    expect(buttonByText(host, 'Back')).toBeTruthy();

    // Step 2 -> Back -> Step 0 (must NOT bounce off Step 1 back to Step 2)
    await act(async () => {
      buttonByText(host, 'Back')!.click();
    });
    expect(host.textContent).toContain('Get started');
    expect(buttonByText(host, 'Back')).toBeUndefined();

    // Forward all the way to Step 7 (Done): 0 -> 2 -> 4 (Theme) -> 6 (Notifications) -> 7 (Done)
    await act(async () => {
      buttonByText(host, 'Get started')!.click();
    });
    await act(async () => {
      buttonByText(host, 'Continue')!.click();
    });
    expect(host.textContent).toContain('Continue');
    await act(async () => {
      buttonByText(host, 'Continue')!.click();
    });
    // Step 6 (Notifications) -> Skip (nothing chosen yet)
    expect(buttonByText(host, 'Skip')).toBeTruthy();
    await act(async () => {
      buttonByText(host, 'Skip')!.click();
    });

    // Step 7 (Done) MUST offer Back as well as Start watching
    expect(buttonByText(host, 'Start watching')).toBeTruthy();
    expect(buttonByText(host, 'Back')).toBeTruthy();

    // Hardware Back via real navStore window.__SN_BACK__ from Step 7 -> Step 6 (Notifications)
    let consumed = false;
    await act(async () => {
      consumed = snBack();
    });
    expect(consumed).toBe(true);
    expect(buttonByText(host, 'Skip')).toBeTruthy();

    // Hardware Back via real inPlaceBack window.__SN_BACK__ from Step 6 -> Step 4 (Theme)
    delete (window as Window & { __SN_BACK__?: () => boolean }).__SN_BACK__;
    installInPlaceBackHandler();
    await act(async () => {
      consumed = snBack();
    });
    expect(consumed).toBe(true);
    expect(buttonByText(host, 'Continue')).toBeTruthy();

    await act(async () => {
      root.unmount();
    });
  });
});
