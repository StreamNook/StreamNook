// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMocks, mockWindows } from '@tauri-apps/api/mocks';
import ChatWidget from './ChatWidget';
import MainProviderChat from './MainProviderChat';
import { emptySliceForTest, useChatConnectionStore } from '../stores/chatConnectionStore';
import { usemultiNookStore } from '../stores/multiNookStore';
import { useTabLiveStore } from '../stores/tabLiveStore';
import type { MultiNookSlot } from '../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const chat = vi.hoisted(() => ({
  connectChat: vi.fn(),
  sendMessage: vi.fn(),
  setPaused: vi.fn(),
  isConnected: true,
  roomState: { subsOnly: false, modes: null },
  userBadges: '',
}));

vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn((command: string) =>
    command === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {}),
  ),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

const slot = (channelLogin: string, over: Partial<MultiNookSlot> = {}): MultiNookSlot => ({
  id: `slot-${channelLogin}`,
  provider: 'twitch',
  channelLogin,
  channelName: channelLogin.toUpperCase(),
  channelId: `id-${channelLogin}`,
  volume: 1,
  muted: false,
  isFocused: false,
  ...over,
});

let host: HTMLDivElement;
let root: Root;
const render = (node: ReactNode) => act(async () => root.render(node));
const tabs = () => Array.from(host.querySelectorAll<HTMLButtonElement>('.chat-nook-face'));
const tab = (name: string) => tabs().find((b) => b.getAttribute('aria-label')?.startsWith(name));
const press = (el: Element | null | undefined) =>
  act(async () => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

beforeEach(() => {
  mockWindows('main');
  chat.isConnected = true;
  usemultiNookStore.setState({
    isMultiNookActive: true,
    isChatPinned: false,
    activeChatChannelId: 'twitch:alpha',
    slots: [slot('alpha'), slot('beta')],
  });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  usemultiNookStore.setState({ isMultiNookActive: false, isChatPinned: false, activeChatChannelId: null, slots: [] });
  useTabLiveStore.setState({ live: {} });
  useChatConnectionStore.setState({ channels: new Map() });
  clearMocks();
});

describe("MultiNook's chats as tabs in the chat bar", () => {
  it('sit in the same row as the chat buttons, the open chat pressed', async () => {
    await render(<ChatWidget nookTabs />);
    const row = host.querySelector('.chat-header-row');
    expect(row?.querySelectorAll('.chat-nook-face')).toHaveLength(2);
    expect(row?.querySelector('[aria-label="More chat actions"]')).not.toBeNull();
    expect(tab('ALPHA')?.getAttribute('aria-pressed')).toBe('true');
    expect(tab('BETA')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('a press switches chat and moves the pin control to the chat now open', async () => {
    await render(<ChatWidget nookTabs />);
    await press(tab('BETA'));
    expect(usemultiNookStore.getState().activeChatChannelId).toBe('twitch:beta');
    expect(host.querySelector('.chat-nook-tab.is-active [aria-label="BETA"]')).not.toBeNull();
    await press(host.querySelector('[aria-label="Pin chat"]'));
    expect(usemultiNookStore.getState().isChatPinned).toBe(true);
    expect(host.querySelector('.chat-nook-tab.is-active [aria-label="Unpin chat"]')).not.toBeNull();
  });

  it('stay reachable while the open chat is still connecting', async () => {
    chat.isConnected = false;
    await render(<ChatWidget nookTabs />);
    expect(host.querySelector('[aria-label="More chat actions"]')).toBeNull();
    await press(tab('BETA'));
    expect(usemultiNookStore.getState().activeChatChannelId).toBe('twitch:beta');
  });

  it('offer the way back when the open chat is no longer in the grid', async () => {
    usemultiNookStore.setState({ activeChatChannelId: 'twitch:gone' });
    await render(<ChatWidget nookTabs />);
    await press(tab('BETA'));
    expect(host.querySelector('.chat-nook-tab.is-active [aria-label="BETA"]')).not.toBeNull();
  });

  it('name the platform only when tiles mix them', async () => {
    await render(<ChatWidget nookTabs />);
    expect(host.querySelectorAll('.chat-nook-face img')).toHaveLength(0);
    await act(async () =>
      usemultiNookStore.setState({ slots: [slot('alpha'), slot('gamma', { provider: 'kick' })] }),
    );
    expect(host.querySelectorAll('.chat-nook-face img')).toHaveLength(2);
  });

  it('a Kick chat shows no viewer count until one is known, then the live one', async () => {
    usemultiNookStore.setState({
      activeChatChannelId: 'kick:gamma',
      slots: [slot('alpha'), slot('gamma', { provider: 'kick' })],
    });
    const connected = { ...emptySliceForTest('kick:gamma', null, 'kick'), isConnected: true };
    useChatConnectionStore.setState({ channels: new Map([['kick:gamma', connected]]) });
    await render(<MainProviderChat provider="kick" channel="gamma" details={{ user_name: 'GAMMA' }} nookTabs />);
    expect(host.querySelector('.chat-header-stats')).toBeNull();
    await act(async () =>
      useTabLiveStore.setState({ live: { 'kick:gamma': { live: true, viewer_count: 1234, category: null, title: null } } }),
    );
    expect(host.querySelector('.chat-header-stats')?.textContent).toContain('1,234');
  });

  it('never show on a tile that carries its own chat, or with a single tile', async () => {
    await render(
      <ChatWidget
        channelOverride={{ context: 'main', user_login: 'alpha', user_id: 'id-alpha', user_name: 'ALPHA' }}
      />,
    );
    expect(tabs()).toHaveLength(0);
    await act(async () => usemultiNookStore.setState({ slots: [slot('alpha')] }));
    await render(<ChatWidget nookTabs />);
    expect(tabs()).toHaveLength(0);
  });
});
