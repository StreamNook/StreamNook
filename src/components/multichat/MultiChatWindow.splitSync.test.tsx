// @vitest-environment happy-dom
// A pane that mounted before the window split keeps its sync-scroll handle, and
// a scroll in either pane reaches the other.

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { emit } from '@tauri-apps/api/event';
import { mockIPC, mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import type { ChatScrollSyncHandle } from './splitSyncScroll';
import type { MultiChatPaneProps } from './MultiChatPane';
import MultiChatWindow from './MultiChatWindow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const panes = vi.hoisted(() => ({
  props: new Map<string, unknown>(),
  handles: new Map<string, unknown>(),
}));

vi.mock('./MultiChatPane', async () => {
  const React = await import('react');
  const Stub = (props: MultiChatPaneProps) => {
    const { paneKey, onRegisterPaneScrollSync } = props;
    panes.props.set(paneKey ?? '', props);
    React.useEffect(() => {
      if (!paneKey || !onRegisterPaneScrollSync) return;
      const handle: ChatScrollSyncHandle = {
        scrollToTimestamp: vi.fn(),
        scrollToLiveBottom: vi.fn(),
        getAnchorTimestamp: () => null,
        isAtBottom: () => true,
      };
      panes.handles.set(paneKey, handle);
      onRegisterPaneScrollSync(paneKey, handle);
      return () => onRegisterPaneScrollSync(paneKey, null, handle);
    }, [paneKey, onRegisterPaneScrollSync]);
    return <div data-stub-pane={paneKey} />;
  };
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
  panes.props.clear();
  panes.handles.clear();
  window.location.hash = '#/multichat?id=split-sync&channel=alpha';
  localStorage.clear();
});

afterEach(() => {
  clearMocks();
});

it('registers both panes after a one-column window splits and syncs a scroll in either direction', async () => {
  mockWindows('multichat-split-sync');
  mockIPC((cmd) => (cmd === 'plugin:window|get_all_windows' ? [] : null), { shouldMockEvents: true });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<MultiChatWindow />));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect([...panes.handles.keys()]).toEqual(['twitch:alpha']);

    await act(async () => {
      await emit('multichat-set-channels', { channels: [{ channel: 'alpha' }, { channel: 'beta' }] });
    });
    expect([...panes.handles.keys()].sort()).toEqual(['twitch:alpha', 'twitch:beta']);

    const syncToggle = host.querySelector<HTMLButtonElement>('button[aria-label="Sync scroll"]');
    expect(syncToggle).not.toBeNull();
    await act(async () => syncToggle!.click());

    const alphaProps = panes.props.get('twitch:alpha') as MultiChatPaneProps;
    const betaProps = panes.props.get('twitch:beta') as MultiChatPaneProps;
    expect(alphaProps.onPaneScrollTimestamp).toBeTypeOf('function');

    const alphaHandle = panes.handles.get('twitch:alpha') as ChatScrollSyncHandle;
    const betaHandle = panes.handles.get('twitch:beta') as ChatScrollSyncHandle;

    act(() => alphaProps.onPaneScrollTimestamp!('twitch:alpha', 2500, false));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(betaHandle.scrollToTimestamp).toHaveBeenCalledWith(2500);
    expect(alphaHandle.scrollToTimestamp).not.toHaveBeenCalled();

    act(() => betaProps.onPaneScrollTimestamp!('twitch:beta', 3100, false));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(alphaHandle.scrollToTimestamp).toHaveBeenCalledWith(3100);
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
