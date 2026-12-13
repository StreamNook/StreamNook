// @vitest-environment happy-dom
// A window closed before its resize listener is in place still lets it go.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mockIPC, mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import type { MultiChatPaneProps } from './MultiChatPane';
import MultiChatWindow from './MultiChatWindow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const resize = vi.hoisted(() => ({
  settle: [] as ((off: () => void) => void)[],
}));
vi.mock('./MultiChatPane', async () => {
  const Stub = (props: MultiChatPaneProps) => <div data-stub-pane={props.paneKey} />;
  return { default: Stub, MultiChatPane: Stub };
});
vi.mock('../../hooks/useTabLive', () => ({ useTabLive: () => ({ stats: [], byKey: new Map() }) }));
vi.mock('../../services/activityNormalizer', () => ({ startActivityNormalizer: vi.fn(async () => {}), stopActivityNormalizer: vi.fn() }));
vi.mock('@tauri-apps/api/window', async (importOriginal) => {
  const real = await importOriginal<typeof import('@tauri-apps/api/window')>();
  return {
    ...real,
    getCurrentWindow: () => {
      const win = real.getCurrentWindow();
      win.isMaximized = async () => false;
      win.onResized = () => new Promise((resolve) => resize.settle.push(resolve));
      return win;
    },
  };
});

const saved = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, String(value)),
    removeItem: (key: string) => void saved.delete(key),
    clear: () => saved.clear(),
    key: () => null,
    length: 0,
  },
});

it('lets go of a resize listener that arrives after the window is gone', async () => {
  window.location.hash = '#/multichat?id=solo&channel=alpha';
  mockWindows('multichat-solo', 'main');
  mockIPC((cmd) => (cmd === 'plugin:window|get_all_windows' ? ['main', 'multichat-solo'] : null), { shouldMockEvents: true });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
  await act(async () => root.render(<MultiChatWindow />));
  await settle();
  expect(resize.settle.length).toBeGreaterThan(0);

  act(() => root.unmount());
  const offs = resize.settle.map((settleWith) => {
    const off = vi.fn();
    settleWith(off);
    return off;
  });
  await settle();
  for (const off of offs) expect(off).toHaveBeenCalledTimes(1);
  host.remove();
  clearMocks();
});
