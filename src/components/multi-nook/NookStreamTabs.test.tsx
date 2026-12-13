// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DndContext } from '@dnd-kit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMocks, mockWindows } from '@tauri-apps/api/mocks';
import { usemultiNookStore } from '../../stores/multiNookStore';
import type { MultiNookSlot } from '../../types';
import { NookStreamTabs } from './NookStreamTabs';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(() => new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

const slot = (channelLogin: string, over: Partial<MultiNookSlot> = {}): MultiNookSlot => ({
  id: channelLogin,
  provider: 'twitch',
  channelLogin,
  channelName: channelLogin,
  volume: 1,
  muted: false,
  isFocused: false,
  ...over,
});

let host: HTMLDivElement;
let root: Root;
const draw = (landing: 'none' | 'ready' | 'over' = 'none') =>
  act(async () =>
    root.render(
      <DndContext>
        <NookStreamTabs dockedPrefix="docked::" landing={landing} />
      </DndContext>,
    ),
  );
const places = () =>
  Array.from(host.querySelectorAll<HTMLElement>('[data-tab-key]')).map((t) => `${t.dataset.tabKey}:${t.dataset.place}`);
const press = (selector: string, type = 'click', init: MouseEventInit = {}) =>
  act(async () => {
    host.querySelector(selector)!.dispatchEvent(new MouseEvent(type, { bubbles: true, ...init }));
  });

beforeEach(() => {
  mockWindows('main');
  usemultiNookStore.setState({
    isMultiNookActive: true,
    maximizedSlotId: null,
    activeChatChannelId: 'twitch:a',
    slots: [slot('a', { isFocused: true }), slot('b'), slot('c')],
  });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  usemultiNookStore.setState({ isMultiNookActive: false, slots: [], activeChatChannelId: null });
  clearMocks();
});

describe("MultiNook's streams as tabs", () => {
  it('appear once a stream is docked, one for every stream', async () => {
    await draw();
    expect(host.querySelector('.nook-tabs')).toBeNull();
    await act(async () => usemultiNookStore.getState().dockSlot('c'));
    expect(places()).toEqual(['a:front', 'b:screen', 'c:docked']);
  });

  it('a docked tab comes up in place of the focused stream, and no tab moves', async () => {
    await draw();
    await act(async () => usemultiNookStore.getState().dockSlot('c'));
    await press('[data-tab-key="c"] .nook-tab-main');
    expect(places()).toEqual(['a:docked', 'b:screen', 'c:front']);
  });

  it('pressing the tab already in front leaves it there', async () => {
    await draw();
    await act(async () => usemultiNookStore.getState().dockSlot('c'));
    await press('[data-tab-key="a"] .nook-tab-main');
    expect(places()).toEqual(['a:front', 'b:screen', 'c:docked']);
  });

  it('puts a docked stream back on the grid without swapping another out', async () => {
    await draw();
    await act(async () => usemultiNookStore.getState().dockSlot('c'));
    await press('[data-tab-key="c"] [aria-label="Put back on the grid"]');
    expect(usemultiNookStore.getState().slots.some((s) => s.isMinimized)).toBe(false);
  });

  it('a middle click closes the stream, as in a browser', async () => {
    await draw();
    await act(async () => usemultiNookStore.getState().dockSlot('c'));
    await press('[data-tab-key="c"]', 'auxclick', { button: 1 });
    expect(usemultiNookStore.getState().slots.map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('a stream being dragged up sees the tab it will become', async () => {
    await draw('ready');
    expect(host.querySelector('[data-tab-landing]')?.textContent).toBe('Dock as a tab');
    expect(places()).toEqual([]);
    await draw('over');
    expect(host.querySelector('[data-tab-landing]')?.textContent).toBe('Release to dock');
  });
});
