// @vitest-environment happy-dom
// The window's own retarget routes (a click inside a column and Ctrl+Tab) take
// the All broadcast off, so a send never goes where the screen did not say.

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { emit } from '@tauri-apps/api/event';
import { mockIPC, mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import type { MultiChatPaneProps } from './MultiChatPane';
import MultiChatWindow from './MultiChatWindow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('./MultiChatPane', async () => {
  const Stub = (props: MultiChatPaneProps) => <div data-stub-pane={props.paneKey} />;
  return { default: Stub, MultiChatPane: Stub };
});
vi.mock('../../hooks/useTabLive', () => ({
  useTabLive: () => ({ stats: [], byKey: new Map() }),
}));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(async () => null),
}));

const memoryStorage = (() => {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => void store.delete(key),
    setItem: (key: string, value: string) => void store.set(key, String(value)),
  };
})();
Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage, configurable: true });

beforeEach(() => {
  window.location.hash = '#/multichat?id=shared-input&channel=alpha';
  localStorage.clear();
  localStorage.setItem('sn-multichat-shared-input', '1');
});

afterEach(() => {
  clearMocks();
});

it('takes All off when a column is clicked or Ctrl+Tab moves the target', async () => {
  mockWindows('multichat-shared-input');
  mockIPC((cmd) => (cmd === 'plugin:window|get_all_windows' ? [] : null), { shouldMockEvents: true });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<MultiChatWindow />));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    await act(async () => {
      await emit('multichat-set-channels', { channels: [{ channel: 'alpha' }, { channel: 'beta' }] });
    });

    const chip = () => host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!;
    expect(chip()).not.toBeNull();
    const arm = async () => {
      await act(async () => chip().click());
      expect(chip().getAttribute('aria-pressed')).toBe('true');
    };

    await arm();
    await act(async () => {
      host
        .querySelector('[data-stub-pane="twitch:alpha"]')!
        .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(chip().getAttribute('aria-pressed')).toBe('false');

    await arm();
    await act(async () => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', ctrlKey: true, bubbles: true, cancelable: true }),
      );
    });
    expect(chip().getAttribute('aria-pressed')).toBe('false');
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
