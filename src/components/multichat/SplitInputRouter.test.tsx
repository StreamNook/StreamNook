// @vitest-environment happy-dom
// Tests for canonical split-pane identity, SplitInputRouter behavior,
// MultiChatViewPicker split tool toggles, and ChatWidget hideComposer forwarding.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, createRef, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SplitInputRouter,
  ROUTER_ALL_CONFIRMED_KEY,
  type SplitInputRouterHandle,
} from './SplitInputRouter';
import {
  dedupeSplitPanesByRoom,
  deriveVisibleSplitPanes,
  resolveLeafEntry,
  type SplitChannelEntry,
  type VisibleSplitPane,
} from './splitPaneIdentity';
import MultiChatViewPicker from './MultiChatViewPicker';
import { namedRooms, refusalWords } from './splitRouterWords';
import { leaf, splitLeaf } from '../../utils/splitTree';
import { useAppStore } from '../../stores/AppStore';
import { useChatConnectionStore } from '../../stores/chatConnectionStore';
import { usePlatformAccountStore } from '../../stores/platformAccountStore';
import { useSendAccountStore } from '../../stores/sendAccountStore';
import { useChatRestrictions, type RestrictionNotice } from '../../hooks/useChatRestriction';
import { useTwitchSlowModes } from '../../hooks/useTwitchSlowMode';
import * as outgoing from '../../utils/sendToSource';
import * as cmdHandler from '../../utils/commandHandler';
import * as moderation from '../../services/moderation';
import type { PaneComposerBridge, ArmedShare } from './paneComposerBridge';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../../hooks/useChatRestriction', () => ({
  useChatRestrictions: vi.fn(() => new Map()),
  useChatRestriction: vi.fn(() => undefined),
}));
vi.mock('../../hooks/useTwitchSlowMode', () => ({
  useTwitchSlowModes: vi.fn(() => 0),
  useTwitchSlowMode: vi.fn(() => 0),
}));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => null),
  Channel: class {},
  convertFileSrc: (s: string) => s,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(),
}));

let host: HTMLDivElement;
let root: Root;

const memoryStorage = (() => {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
})();

Object.defineProperty(globalThis, 'localStorage', {
  value: memoryStorage,
  configurable: true,
});

const alpha: SplitChannelEntry = {
  channel: 'alpha',
  provider: 'twitch',
  channelId: '101',
  channelName: 'Alpha',
};
const beta: SplitChannelEntry = {
  channel: 'beta',
  provider: 'twitch',
  channelId: '102',
  channelName: 'Beta',
};
const kickGamma: SplitChannelEntry = {
  channel: 'gamma',
  provider: 'kick',
  channelId: '201',
  channelName: 'Gamma',
};
const tiktokDelta: SplitChannelEntry = {
  channel: 'delta',
  provider: 'tiktok',
  channelId: '301',
  channelName: 'Delta',
};
const rumbleEps: SplitChannelEntry = {
  channel: 'epsilon',
  provider: 'rumble',
  channelId: null,
  channelName: 'Epsilon',
};

type StoreSlice = ReturnType<typeof useChatConnectionStore.getState>['channels'] extends Map<string, infer V> ? V : never;

function makeSlice(channel: string, isConnected = true): StoreSlice {
  return {
    channel,
    provider: 'twitch',
    channelId: '100',
    messages: [],
    isConnected,
    isPaused: false,
    renderToken: 0,
    deletedMessageIds: new Set<string>(),
    clearedUserContexts: new Map(),
    roomState: null,
    userBadges: '',
    userBadgesFromIrc: '',
    mentionCount: 0,
    historyLoaded: true,
  } as unknown as StoreSlice;
}

function setTextareaValue(el: HTMLTextAreaElement, value: string) {
  return act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function pressKey(
  el: HTMLElement,
  key: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  let ev!: KeyboardEvent;
  act(() => {
    ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(ev);
  });
  return ev;
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  localStorage.clear();
  vi.mocked(useChatRestrictions).mockReturnValue(new Map());
  vi.mocked(useTwitchSlowModes).mockReturnValue(0);
  useAppStore.setState({
    currentUser: { username: 'viewer', login: 'viewer', display_name: 'Viewer', user_id: '111', access_token: '' },
    isAuthenticated: true,
  });
  useSendAccountStore.setState({ accounts: [], sendAsId: null });
  const prevPlatform = usePlatformAccountStore.getState();
  usePlatformAccountStore.setState({
    kick: { ...prevPlatform.kick, connected: false, name: null },
    youtube: { ...prevPlatform.youtube, connected: false, name: null },
    tiktok: { ...prevPlatform.tiktok, connected: false, name: null },
  });
  const channels = new Map();
  channels.set('alpha', makeSlice('alpha', true));
  channels.set('beta', makeSlice('beta', true));
  useChatConnectionStore.setState({ channels });
});

const initialSettings = useAppStore.getState().settings;
const initialAddToast = useAppStore.getState().addToast;

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  useAppStore.setState({ settings: initialSettings, addToast: initialAddToast });
});

describe('Canonical split-pane identity', () => {
  it('resolves follow-active leaves, excludes single-leaf trees and non-split modes, and dedupes duplicate rooms', () => {
    const channels = [alpha, beta, kickGamma];
    const single = leaf(null);
    expect(
      deriveVisibleSplitPanes({
        modsMode: false,
        isMentionsMode: false,
        isBlendedMode: false,
        layoutTree: single,
        layoutMode: 1,
        activeKey: 'twitch:alpha',
        channels,
        visibleChannels: [alpha],
      }),
    ).toEqual([]);

    const treeWithDup = splitLeaf(leaf('twitch:alpha'), 'unused', 'row', null);
    const rootLeaf = leaf('twitch:alpha');
    const splitTree = splitLeaf(rootLeaf, rootLeaf.id, 'row', null);
    expect(treeWithDup).toBeTruthy();

    const panes = deriveVisibleSplitPanes({
      modsMode: false,
      isMentionsMode: false,
      isBlendedMode: false,
      layoutTree: splitTree,
      layoutMode: 1,
      activeKey: 'twitch:alpha',
      channels,
      visibleChannels: [alpha],
    });
    expect(panes).toHaveLength(2);
    expect(panes[0].paneKey).not.toBe(panes[1].paneKey);
    expect(panes[0].entryKey).toBe('twitch:alpha');
    expect(panes[1].entryKey).toBe('twitch:alpha');
    expect(dedupeSplitPanesByRoom(panes)).toHaveLength(1);

    const resolvedNullLeaf = resolveLeafEntry(
      { kind: 'leaf', id: 'l-follow', key: null },
      'kick:gamma',
      channels,
    );
    expect(resolvedNullLeaf?.channel).toBe('gamma');

    expect(
      deriveVisibleSplitPanes({
        modsMode: false,
        isMentionsMode: false,
        isBlendedMode: true,
        layoutTree: splitTree,
        layoutMode: 2,
        activeKey: 'twitch:alpha',
        channels,
        visibleChannels: [alpha, beta],
      }),
    ).toEqual([]);

    const colPanes = deriveVisibleSplitPanes({
      modsMode: false,
      isMentionsMode: false,
      isBlendedMode: false,
      layoutTree: null,
      layoutMode: 2,
      activeKey: 'twitch:alpha',
      channels,
      visibleChannels: [alpha, kickGamma],
    });
    expect(colPanes.map((p) => [p.paneKey, p.entryKey])).toEqual([
      ['twitch:alpha', 'twitch:alpha'],
      ['kick:gamma', 'kick:gamma'],
    ]);
  });
});

describe('SplitInputRouter', () => {
  const twoPanes: VisibleSplitPane[] = [
    { paneKey: 'twitch:alpha', entryKey: 'twitch:alpha', entry: alpha },
    { paneKey: 'twitch:beta', entryKey: 'twitch:beta', entry: beta },
  ];

  it('cycles targets on bare Tab when empty, avoids WCAG 2.1.2 trap on Shift+Tab, blurs on Escape, and respects IME composition', async () => {
    const onSelectPane = vi.fn();
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={twoPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={onSelectPane}
        />,
      );
    });

    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    textarea.focus();

    const imeTab = pressKey(textarea, 'Tab', { isComposing: true });
    expect(imeTab.defaultPrevented).toBe(false);
    expect(onSelectPane).not.toHaveBeenCalled();

    const bareTab = pressKey(textarea, 'Tab');
    expect(bareTab.defaultPrevented).toBe(true);
    expect(onSelectPane).toHaveBeenCalledWith('twitch:beta');

    onSelectPane.mockClear();
    const shiftTab = pressKey(textarea, 'Tab', { shiftKey: true });
    expect(shiftTab.defaultPrevented).toBe(false);
    expect(onSelectPane).not.toHaveBeenCalled();

    await setTextareaValue(textarea, 'draft');
    const nonEmptyTab = pressKey(textarea, 'Tab');
    expect(nonEmptyTab.defaultPrevented).toBe(true);
    expect(onSelectPane).not.toHaveBeenCalled();

    const blurSpy = vi.spyOn(textarea, 'blur');
    pressKey(textarea, 'Escape');
    expect(blurSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back to the first pane when the targeted pane closes and clears a closed reply', async () => {
    const routerRef = createRef<SplitInputRouterHandle>();
    const onSelectPane = vi.fn();
    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={twoPanes}
          targetPaneKey="twitch:beta"
          onSelectPane={onSelectPane}
        />,
      );
    });

    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'm-1',
        username: 'bob',
        paneKey: 'twitch:beta',
        channel: beta,
        row: null,
      });
    });
    expect(host.querySelector('[data-router-reply-banner]')).not.toBeNull();

    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={[twoPanes[0], { paneKey: 'kick:gamma', entryKey: 'kick:gamma', entry: kickGamma }]}
          targetPaneKey="twitch:beta"
          onSelectPane={onSelectPane}
        />,
      );
    });

    expect(host.querySelector('[data-router-reply-banner]')).toBeNull();
    expect(host.querySelector('[data-router-target-pill]')?.textContent).toContain('#Alpha');
  });

  it('preserves Shift+Enter newline, confirms first All broadcast and persists flag, and dedupes duplicate split leaves', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    const dupPanes: VisibleSplitPane[] = [
      { paneKey: 'leaf-1', entryKey: 'twitch:alpha', entry: alpha },
      { paneKey: 'leaf-2', entryKey: 'twitch:alpha', entry: alpha },
      { paneKey: 'leaf-3', entryKey: 'twitch:beta', entry: beta },
    ];

    await act(async () => {
      root.render(
        <SplitInputRouter panes={dupPanes} targetPaneKey="leaf-1" onSelectPane={vi.fn()} />,
      );
    });

    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'hello split');

    const shiftEnter = pressKey(textarea, 'Enter', { shiftKey: true });
    expect(shiftEnter.defaultPrevented).toBe(false);
    expect(send).not.toHaveBeenCalled();

    const armKey = pressKey(textarea, 'Enter', { ctrlKey: true, shiftKey: true });
    expect(armKey.defaultPrevented).toBe(true);
    expect(send).not.toHaveBeenCalled();
    expect(host.querySelector('[data-router-all-chip]')?.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('[data-router-all-confirm]')).toBeNull();

    pressKey(textarea, 'Enter');
    const confirmStrip = host.querySelector('[data-router-all-confirm]');
    expect(confirmStrip?.textContent).toContain('Send to #Alpha and #Beta?');
    expect(send).not.toHaveBeenCalled();

    pressKey(textarea, 'Escape');
    expect(host.querySelector('[data-router-all-confirm]')).toBeNull();
    expect(textarea.value).toBe('hello split');

    pressKey(textarea, 'Enter');
    const confirmBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent === 'Send to all',
    )!;
    await act(async () => {
      confirmBtn.click();
    });

    expect(localStorage.getItem(ROUTER_ALL_CONFIRMED_KEY)).toBe('1');
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.map((c) => c[0].channel)).toEqual(['alpha', 'beta']);
    const allChip = host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!;
    expect(allChip.getAttribute('aria-pressed')).toBe('false');

    send.mockClear();
    await act(async () => {
      allChip.click();
    });
    await setTextareaValue(textarea, 'second broadcast');
    await act(async () => {
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(host.querySelector('[data-router-all-confirm]')).toBeNull();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('computes mixed All sendability, forwards secondary senderAccount, and retries only failed rooms without double-sending', async () => {
    localStorage.setItem(ROUTER_ALL_CONFIRMED_KEY, '1');
    const secondary = {
      user_id: '222',
      login: 'alt_sender',
      display_name: 'AltSender',
      avatar_url: '',
      added_at: 0,
      is_primary: false,
    };
    useSendAccountStore.setState({
      accounts: [
        { user_id: '111', login: 'viewer', display_name: 'Viewer', avatar_url: '', added_at: 0, is_primary: true },
        secondary,
      ],
      sendAsId: '222',
    });

    const gammaDisconnected: SplitChannelEntry = {
      channel: 'offline_tw',
      provider: 'twitch',
      channelId: '103',
      channelName: 'OfflineTw',
    };
    const restrictedTw: SplitChannelEntry = {
      channel: 'restricted_tw',
      provider: 'twitch',
      channelId: '104',
      channelName: 'RestrictedTw',
    };
    const channelsMap = useChatConnectionStore.getState().channels;
    channelsMap.set('offline_tw', makeSlice('offline_tw', false));
    channelsMap.set('restricted_tw', makeSlice('restricted_tw', true));
    useChatConnectionStore.setState({ channels: new Map(channelsMap) });

    const notices = new Map<string, RestrictionNotice>([
      ['restricted_tw', { message: 'Timed out for 60s' }],
    ]);
    vi.mocked(useChatRestrictions).mockReturnValue(notices);

    const mixedPanes: VisibleSplitPane[] = [
      { paneKey: 'twitch:alpha', entryKey: 'twitch:alpha', entry: alpha },
      { paneKey: 'twitch:beta', entryKey: 'twitch:beta', entry: beta },
      { paneKey: 'twitch:offline_tw', entryKey: 'twitch:offline_tw', entry: gammaDisconnected },
      { paneKey: 'twitch:restricted_tw', entryKey: 'twitch:restricted_tw', entry: restrictedTw },
      { paneKey: 'kick:gamma', entryKey: 'kick:gamma', entry: kickGamma },
      { paneKey: 'tiktok:delta', entryKey: 'tiktok:delta', entry: tiktokDelta },
      { paneKey: 'rumble:epsilon', entryKey: 'rumble:epsilon', entry: rumbleEps },
    ];

    let betaAttempts = 0;
    const send = vi.spyOn(outgoing, 'sendToSource').mockImplementation(async (c) => {
      if (c.channel === 'beta' && betaAttempts === 0) {
        betaAttempts += 1;
        throw new Error('temporary network drop');
      }
    });

    await act(async () => {
      root.render(
        <SplitInputRouter panes={mixedPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
      );
    });

    expect(vi.mocked(useChatRestrictions)).toHaveBeenCalledWith(expect.any(Array), '222');
    expect(vi.mocked(useTwitchSlowModes)).toHaveBeenCalledWith(expect.any(Array), '222');

    const allChip = host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!;
    expect(allChip.textContent?.trim()).toBe('All');

    await act(async () => {
      allChip.click();
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'mixed send');

    await act(async () => {
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.map((c) => c[0].channel)).toEqual(['alpha', 'beta']);
    expect(send.mock.calls[0][3]).toEqual({
      userId: '222',
      login: 'alt_sender',
      displayName: 'AltSender',
    });

    expect(textarea.value).toBe('mixed send');
    expect(host.textContent).toContain('Retry in Beta');
    expect(host.querySelector('[data-router-target-pill]')?.textContent).toContain('Retry: #Beta');
    expect(host.textContent).toContain('Not sent: it could not be sent');
    expect(allChip.getAttribute('aria-pressed')).toBe('false');

    send.mockClear();
    await act(async () => {
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].channel).toBe('beta');
  });

  it('runs slash commands in single-target mode, refuses them in All mode, and locks replies to the replied room', async () => {
    localStorage.setItem(ROUTER_ALL_CONFIRMED_KEY, '1');
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    const slash = vi.spyOn(cmdHandler, 'handleSlashCommand').mockResolvedValue(true);
    const routerRef = createRef<SplitInputRouterHandle>();

    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={twoPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
        />,
      );
    });

    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/mods');
    await act(async () => {
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(slash).toHaveBeenCalledTimes(1);
    expect(slash.mock.calls[0][0]).toBe('/mods');
    expect(slash.mock.calls[0][2]).toBe('alpha');
    expect(send).not.toHaveBeenCalled();

    slash.mockClear();
    const allChip = host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!;
    await act(async () => {
      allChip.click();
    });
    await setTextareaValue(textarea, '/timeout baduser 60');
    await act(async () => {
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(slash).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Slash commands work in one chat at a time.');

    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'reply-99',
        username: 'alice',
        paneKey: 'twitch:beta',
        channel: beta,
        row: null,
      });
    });
    expect(allChip.disabled).toBe(true);
    await setTextareaValue(textarea, 'answering alice');
    await act(async () => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, shiftKey: true, bubbles: true }),
      );
    });
    expect(send).not.toHaveBeenCalled();
    expect(allChip.getAttribute('aria-pressed')).toBe('false');
    await act(async () => {
      textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].channel).toBe('beta');
    expect(send.mock.calls[0][2]).toEqual({ parentId: 'reply-99', parentUser: 'alice' });
  });

  it('receives forwarded external reply, append copy/emote, and replace preFillCommand actions', async () => {
    const routerRef = createRef<SplitInputRouterHandle>();
    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={twoPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
        />,
      );
    });

    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await act(async () => {
      routerRef.current?.insertExternalText('Kappa', 'append');
    });
    expect(textarea.value).toBe('Kappa ');

    await act(async () => {
      routerRef.current?.insertExternalText('copied line', 'append');
    });
    expect(textarea.value).toBe('Kappa copied line ');

    await act(async () => {
      routerRef.current?.insertExternalText('/timeout troll 300 ', 'replace');
    });
    expect(textarea.value).toBe('/timeout troll 300 ');

    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'm-42',
        username: 'charlie',
        paneKey: 'twitch:alpha',
        channel: alpha,
        row: null,
      });
    });
    expect(host.querySelector('[data-router-reply-banner]')?.textContent).toContain('@charlie');
    expect(host.querySelector('[data-router-reply-banner]')?.textContent).toContain('#Alpha');
  });

  it('renders Shared composer and Sync scroll toggles in MultiChatViewPicker when splitTools is passed', async () => {
    const onToggleSharedInput = vi.fn();
    const onToggleSyncScroll = vi.fn();
    await act(async () => {
      root.render(
        <MultiChatViewPicker
          view="columns"
          columns={2}
          chatCount={2}
          onTabs={vi.fn()}
          onColumns={vi.fn()}
          onSplits={vi.fn()}
          onBlend={vi.fn()}
          onMentions={vi.fn()}
          splitTools={{
            sharedInput: false,
            syncScroll: true,
            onToggleSharedInput,
            onToggleSyncScroll,
          }}
        />,
      );
    });

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
    await act(async () => {
      trigger.click();
    });

    const sharedSwitch = document.body.querySelector<HTMLButtonElement>(
      'button[role="switch"][aria-label="Shared composer"]',
    )!;
    const syncSwitch = document.body.querySelector<HTMLButtonElement>(
      'button[role="switch"][aria-label="Sync scroll"]',
    )!;
    expect(sharedSwitch).not.toBeNull();
    expect(syncSwitch).not.toBeNull();
    expect(sharedSwitch.getAttribute('aria-checked')).toBe('false');
    expect(syncSwitch.getAttribute('aria-checked')).toBe('true');

    await act(async () => {
      sharedSwitch.click();
      syncSwitch.click();
    });
    expect(onToggleSharedInput).toHaveBeenCalledTimes(1);
    expect(onToggleSyncScroll).toHaveBeenCalledTimes(1);
  });

  it('forwards senderAccount as the 5th argument from sendToSource to sendChannelMessage', async () => {
    const storeMod = await import('../../stores/chatConnectionStore');
    const spy = vi.spyOn(storeMod, 'sendChannelMessage').mockResolvedValue({
      is_sent: true,
      drop_reason: null,
      held: false,
      unconfirmed: false,
    } as never);
    const secondary = { userId: '222', login: 'alt_sender', displayName: 'AltSender' };

    await outgoing.sendToSource(alpha, 'hello as alt', { parentId: 'p-1', parentUser: 'bob' }, secondary);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toBe('alpha');
    expect(spy.mock.calls[0][1]).toBe('hello as alt');
    expect(spy.mock.calls[0][3]).toBe('p-1');
    expect(spy.mock.calls[0][4]).toEqual(secondary);
  });
});

function makeBridge(
  init: { armed?: ArmedShare | null; channelId?: string; submit?: boolean; moderator?: boolean } = {},
) {
  const state = { armed: init.armed ?? null };
  const bridge: PaneComposerBridge = {
    armedShare: vi.fn(() => state.armed),
    submitShare: vi.fn(async (_text: string) => init.submit ?? true),
    cancelShare: vi.fn(() => {
      state.armed = null;
    }),
    completeEmoteWord: vi.fn(async (_word: string, _step?: number): Promise<string | null> => null),
    channelId: vi.fn(() => init.channelId ?? ''),
    isModerator: vi.fn(() => init.moderator ?? false),
  };
  return { bridge, state };
}

function enterKey(el: HTMLElement, init: KeyboardEventInit = {}) {
  return act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init }));
  });
}

const alphaBetaPanes: VisibleSplitPane[] = [
  { paneKey: 'twitch:alpha', entryKey: 'twitch:alpha', entry: alpha },
  { paneKey: 'twitch:beta', entryKey: 'twitch:beta', entry: beta },
];

function RetargetHarness({ routerRef }: { routerRef: React.Ref<SplitInputRouterHandle> }) {
  const [target, setTarget] = useState('twitch:alpha');
  const bridgeRef = useRef(makeBridge().bridge);
  return (
    <>
      <button type="button" data-outside-retarget="" onClick={() => setTarget((current) => (current === 'twitch:alpha' ? 'twitch:beta' : 'twitch:alpha'))}
      />
      <SplitInputRouter
        routerRef={routerRef}
        panes={alphaBetaPanes}
        targetPaneKey={target}
        onSelectPane={setTarget}
        getPaneBridge={() => bridgeRef.current}
      />
    </>
  );
}

describe('shared composer router behavior', () => {
  it.each<ArmedShare>(['resub', 'streak'])(
    'sends an armed %s share through the pane bridge and never through sendToSource',
    async (kind) => {
      const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
      const { bridge } = makeBridge({ armed: kind });
      await act(async () => {
        root.render(
          <SplitInputRouter
            panes={alphaBetaPanes}
            targetPaneKey="twitch:alpha"
            onSelectPane={vi.fn()}
            getPaneBridge={(key) => (key === 'twitch:alpha' ? bridge : undefined)}
          />,
        );
      });
      const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
      expect(host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!.disabled).toBe(true);

      await setTextareaValue(textarea, 'thanks for the stream');
      await enterKey(textarea);
      expect(bridge.submitShare).toHaveBeenCalledWith('thanks for the stream');
      expect(send).not.toHaveBeenCalled();
      expect(textarea.value).toBe('');

      await enterKey(textarea);
      expect(bridge.submitShare).toHaveBeenLastCalledWith('');
      expect(send).not.toHaveBeenCalled();
    },
  );

  it('shows the armed share as a chip that stays while typing and cancels from its X', async () => {
    const { bridge } = makeBridge({ armed: 'streak' });
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={(key) => (key === 'twitch:alpha' ? bridge : undefined)}
        />,
      );
    });
    const chip = () => host.querySelector('[data-router-share-chip]');
    expect(chip()?.textContent).toContain('Watch streak');
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'thanks');
    expect(chip()).not.toBeNull();
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-router-share-chip] button')!.click();
    });
    expect(bridge.cancelShare).toHaveBeenCalledTimes(1);
    expect(chip()).toBeNull();
  });

  it('puts the words back when the share did not go through', async () => {
    const { bridge } = makeBridge({ armed: 'resub', submit: false });
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={() => bridge}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'my words');
    await enterKey(textarea);
    expect(textarea.value).toBe('my words');
  });

  it('disarms All on every retarget route and lights the pill with the destination count', async () => {
    const routerRef = createRef<SplitInputRouterHandle>();
    await act(async () => {
      root.render(<RetargetHarness routerRef={routerRef} />);
    });
    const chip = () => host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!;
    const pill = () => host.querySelector<HTMLButtonElement>('[data-router-target-pill]')!;
    const textarea = () => host.querySelector<HTMLTextAreaElement>('textarea')!;
    const arm = async () => {
      if (chip().getAttribute('aria-pressed') !== 'true') {
        await act(async () => {
          chip().click();
        });
      }
      expect(chip().getAttribute('aria-pressed')).toBe('true');
    };

    await arm();
    expect(pill().textContent).toContain('All 2 channels');

    const routes: Array<[string, () => Promise<void> | void]> = [
      ['Tab when empty', () => void pressKey(textarea(), 'Tab')],
      [
        'outside retarget (Ctrl+Tab, Ctrl+Alt+Arrow, pane click)',
        () =>
          act(async () => {
            host.querySelector<HTMLButtonElement>('[data-outside-retarget]')!.click();
          }),
      ],
      [
        'same-pane click',
        () =>
          act(async () => {
            routerRef.current?.disarmAll();
          }),
      ],
      [
        'target picker',
        async () => {
          await act(async () => {
            pill().click();
          });
          const option = document.body.querySelector<HTMLButtonElement>('[role="option"]')!;
          await act(async () => {
            option.click();
          });
        },
      ],
      [
        'forwarded reply',
        () =>
          act(async () => {
            routerRef.current?.setExternalReply({
              messageId: 'm-1',
              username: 'bob',
              paneKey: 'twitch:alpha',
              channel: alpha,
              row: null,
            });
          }),
      ],
      [
        'forwarded insert',
        () =>
          act(async () => {
            routerRef.current?.insertExternalText('Kappa', 'append');
          }),
      ],
      [
        'forwarded share arming',
        () =>
          act(async () => {
            routerRef.current?.notifyShareArmed();
          }),
      ],
    ];

    for (const [name, retarget] of routes) {
      if (host.querySelector('[data-router-reply-banner]')) pressKey(textarea(), 'Escape');
      await arm();
      await retarget();
      expect(chip().getAttribute('aria-pressed'), name).toBe('false');
    }

    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'm-2',
        username: 'bob',
        paneKey: 'twitch:alpha',
        channel: alpha,
        row: null,
      });
    });
    pressKey(textarea(), 'Escape');
    expect(host.querySelector('[data-router-reply-banner]')).toBeNull();
    expect(chip().getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps accent fills off bg-accent plus text-background in the multichat sources it owns', () => {
    const dir = resolve(__dirname);
    const legacy = new Set(['MultiChatWindow.tsx', 'MultiChatThemePicker.tsx']);
    const pair =
      /bg-accent(?![\w/-])[^'"`]*text-background|text-background[^'"`]*bg-accent(?![\w/-])/;
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx') && !legacy.has(f))
      .filter((f) => pair.test(readFileSync(resolve(dir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('Tab in a non-empty box never leaves for Send and completes the word before the caret', async () => {
    const { bridge } = makeBridge();
    vi.mocked(bridge.completeEmoteWord).mockImplementation(async (_word, step = 0) =>
      step === 0 ? 'KappaPride' : 'Kappa',
    );
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={() => bridge}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'hi Kap');
    textarea.setSelectionRange(6, 6);

    const first = pressKey(textarea, 'Tab');
    expect(first.defaultPrevented).toBe(true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(bridge.completeEmoteWord).toHaveBeenCalledWith('Kap', 0);
    expect(textarea.value).toBe('hi KappaPride ');

    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    pressKey(textarea, 'Tab');
    await act(async () => {
      await Promise.resolve();
    });
    expect(bridge.completeEmoteWord).toHaveBeenLastCalledWith('Kap', 1);
    expect(textarea.value).toBe('hi Kappa ');

    const shiftTab = pressKey(textarea, 'Tab', { shiftKey: true });
    expect(shiftTab.defaultPrevented).toBe(false);
  });

  it('does nothing on Tab with text when emote tab completion is off', async () => {
    useAppStore.setState({
      settings: {
        ...initialSettings,
        chat_input: { ...initialSettings.chat_input, emote_tab_complete_enabled: false },
      } as typeof initialSettings,
    });
    const { bridge } = makeBridge();
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={() => bridge}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'hi Kap');
    const tab = pressKey(textarea, 'Tab');
    expect(tab.defaultPrevented).toBe(true);
    expect(bridge.completeEmoteWord).not.toHaveBeenCalled();
    expect(textarea.value).toBe('hi Kap');
  });

  it('routes a Kick slash command to moderation, never to sendToSource, and says so for unknown ones on YouTube', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    useAppStore.setState({ addToast: vi.fn() });
    const moderate = vi.spyOn(moderation, 'moderateChatter').mockResolvedValue({
      appliedSeconds: null,
      message: 'banned',
      undoable: false,
    });
    const prev = usePlatformAccountStore.getState();
    usePlatformAccountStore.setState({
      kick: { ...prev.kick, connected: true, name: 'viewer' },
      youtube: { ...prev.youtube, connected: true, name: 'viewer' },
    });
    const channels = new Map(useChatConnectionStore.getState().channels);
    channels.set('kick:gamma', {
      ...makeSlice('gamma', true),
      provider: 'kick',
      messages: [
        { id: 'k-1', user_id: '9', username: 'x', display_name: 'x', content: 'hi' },
      ],
    } as unknown as StoreSlice);
    useChatConnectionStore.setState({ channels });
    const youtubeEntry: SplitChannelEntry = {
      channel: 'ytchan',
      provider: 'youtube',
      channelId: null,
      channelName: 'Yt',
    };
    const panes: VisibleSplitPane[] = [
      ...alphaBetaPanes,
      { paneKey: 'kick:gamma', entryKey: 'kick:gamma', entry: kickGamma },
      { paneKey: 'youtube:ytchan', entryKey: 'youtube:ytchan', entry: youtubeEntry },
    ];
    const moderatorBridge = makeBridge({ moderator: true }).bridge;
    const Host = ({ target }: { target: string }) => (
      <SplitInputRouter
        panes={panes}
        targetPaneKey={target}
        onSelectPane={vi.fn()}
        getPaneBridge={() => moderatorBridge}
      />
    );
    await act(async () => {
      root.render(<Host target="kick:gamma" />);
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/ban x');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(moderate).toHaveBeenCalledTimes(1);
    expect(moderate.mock.calls[0][0]).toMatchObject({ provider: 'kick', targetUserId: '9' });
    expect(send).not.toHaveBeenCalled();

    await act(async () => {
      root.render(<Host target="youtube:ytchan" />);
    });
    await setTextareaValue(textarea, '/foo bar');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.textContent).toContain('/foo works in Twitch chats only');
    expect(send).not.toHaveBeenCalled();
  });

  it('runs a slash command typed during a reply as a command and never sends it as a reply line', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    const slash = vi.spyOn(cmdHandler, 'handleSlashCommand').mockResolvedValue(true);
    const routerRef = createRef<SplitInputRouterHandle>();
    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
        />,
      );
    });
    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'r-1',
        username: 'bob',
        paneKey: 'twitch:beta',
        channel: beta,
        row: null,
      });
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/timeout bob 60');
    await enterKey(textarea);
    expect(slash).toHaveBeenCalledTimes(1);
    expect(slash.mock.calls[0][2]).toBe('beta');
    expect(send).not.toHaveBeenCalled();
    expect(host.querySelector('[data-router-reply-banner]')).toBeNull();
  });

  it('hands the pane-resolved channel id to Twitch slash commands', async () => {
    const slash = vi.spyOn(cmdHandler, 'handleSlashCommand').mockResolvedValue(true);
    const unresolved: SplitChannelEntry = { ...alpha, channelId: null };
    const { bridge } = makeBridge({ channelId: '777' });
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={[
            { paneKey: 'twitch:alpha', entryKey: 'twitch:alpha', entry: unresolved },
            alphaBetaPanes[1],
          ]}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={() => bridge}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/mods');
    await enterKey(textarea);
    expect(slash.mock.calls[0][1]).toBe('777');
  });

  it('restores the draft and says why when a command expansion send is refused', async () => {
    useAppStore.setState({
      settings: {
        ...initialSettings,
        chat_commands: {
          ...initialSettings.chat_commands,
          user_commands: [{ enabled: true, require_slash: false }],
        },
      } as unknown as typeof initialSettings,
    });
    vi.spyOn(outgoing, 'sendToSource').mockRejectedValue(
      new outgoing.SourceSendRefused('twitch:alpha', 'boom'),
    );
    vi.spyOn(cmdHandler, 'handleSlashCommand').mockImplementation(
      async (_message, _id, _room, sendMessageToChat) => {
        await sendMessageToChat('expanded line');
        return true;
      },
    );
    await act(async () => {
      root.render(
        <SplitInputRouter panes={alphaBetaPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'hello');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(textarea.value).toBe('hello');
    expect(host.textContent).toContain('Not sent: boom');
  });

  it('ignores a second Enter while the first command is still running', async () => {
    let release: (handled: boolean) => void = () => {};
    const slash = vi.spyOn(cmdHandler, 'handleSlashCommand').mockImplementation(
      () => new Promise<boolean>((resolveRun) => {
        release = resolveRun;
      }),
    );
    await act(async () => {
      root.render(
        <SplitInputRouter panes={alphaBetaPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/mods');
    await enterKey(textarea);
    await enterKey(textarea);
    expect(slash).toHaveBeenCalledTimes(1);
    await act(async () => {
      release(true);
    });
    expect(textarea.value).toBe('');
  });

  it('varies a repeated line per room when bypass duplicate is on', async () => {
    useAppStore.setState({
      settings: {
        ...initialSettings,
        chat_input: { ...initialSettings.chat_input, bypass_duplicate: true },
      } as typeof initialSettings,
    });
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    await act(async () => {
      root.render(
        <SplitInputRouter panes={alphaBetaPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'same line');
    await enterKey(textarea);
    await setTextareaValue(textarea, 'same line');
    await enterKey(textarea);
    expect(send.mock.calls[0][1]).toBe('same line');
    expect(send.mock.calls[1][1]).not.toBe('same line');
    expect(send.mock.calls[1][1].startsWith('same line')).toBe(true);
  });

  it('clears a reply whose pane closed and does not bring it back when the pane returns', async () => {
    const routerRef = createRef<SplitInputRouterHandle>();
    const render = (panes: VisibleSplitPane[]) =>
      act(async () => {
        root.render(
          <SplitInputRouter
            routerRef={routerRef}
            panes={panes}
            targetPaneKey="twitch:alpha"
            onSelectPane={vi.fn()}
          />,
        );
      });
    await render(alphaBetaPanes);
    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'r-9',
        username: 'bob',
        paneKey: 'twitch:beta',
        channel: beta,
        row: null,
      });
    });
    expect(host.querySelector('[data-router-reply-banner]')).not.toBeNull();
    await render([alphaBetaPanes[0], { paneKey: 'kick:gamma', entryKey: 'kick:gamma', entry: kickGamma }]);
    expect(host.querySelector('[data-router-reply-banner]')).toBeNull();
    await render(alphaBetaPanes);
    expect(host.querySelector('[data-router-reply-banner]')).toBeNull();
  });

  it('shows a locked target its reason in the picker', async () => {
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={[alphaBetaPanes[0], { paneKey: 'kick:gamma', entryKey: 'kick:gamma', entry: kickGamma }]}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
        />,
      );
    });
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-router-target-pill]')!.click();
    });
    const options = Array.from(document.body.querySelectorAll('[role="option"]'));
    expect(options[1].textContent).toContain('Log in to Kick');
    expect(options[0].textContent).not.toContain('Log in');
  });

  it('confirms the first All broadcast with Enter', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    await act(async () => {
      root.render(
        <SplitInputRouter panes={alphaBetaPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'to everyone');
    await enterKey(textarea, { ctrlKey: true, shiftKey: true });
    expect(host.querySelector('[data-router-all-confirm]')).toBeNull();
    expect(send).not.toHaveBeenCalled();
    await enterKey(textarea);
    expect(host.querySelector('[data-router-all-confirm]')).not.toBeNull();
    await enterKey(textarea);
    expect(host.querySelector('[data-router-all-confirm]')).toBeNull();
    expect(localStorage.getItem(ROUTER_ALL_CONFIRMED_KEY)).toBe('1');
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('grows the box with its text up to the 120px cap', async () => {
    Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => 300,
    });
    try {
      await act(async () => {
        root.render(
          <SplitInputRouter panes={alphaBetaPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
        );
      });
      const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
      await setTextareaValue(textarea, 'a\nb\nc\nd\ne\nf');
      expect(textarea.style.height).toBe('120px');
    } finally {
      Reflect.deleteProperty(HTMLTextAreaElement.prototype, 'scrollHeight');
    }
  });
});

describe('shared composer router locks, moderation and edge paths', () => {
  const kickPane: VisibleSplitPane = { paneKey: 'kick:gamma', entryKey: 'kick:gamma', entry: kickGamma };
  const tiktokPane: VisibleSplitPane = { paneKey: 'tiktok:delta', entryKey: 'tiktok:delta', entry: tiktokDelta };

  it('lets a reply cancel an armed share, then sends a reply line and never the share', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    const { bridge } = makeBridge({ armed: 'resub' });
    const routerRef = createRef<SplitInputRouterHandle>();
    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={(key) => (key === 'twitch:alpha' ? bridge : undefined)}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    expect(textarea.placeholder).toBe('Add a message to your resub');

    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'p-1',
        username: 'bob',
        paneKey: 'twitch:alpha',
        channel: alpha,
        row: null,
      });
    });
    expect(bridge.cancelShare).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-router-reply-banner]')).not.toBeNull();
    expect(textarea.placeholder).toContain('Reply to @bob');

    await setTextareaValue(textarea, 'hello bob');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(bridge.submitShare).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][2]).toEqual({ parentId: 'p-1', parentUser: 'bob' });
  });

  it('lets an armed share clear a reply, then sends the share and never a reply line', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    const { bridge, state } = makeBridge();
    const routerRef = createRef<SplitInputRouterHandle>();
    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={(key) => (key === 'twitch:alpha' ? bridge : undefined)}
        />,
      );
    });
    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'p-2',
        username: 'bob',
        paneKey: 'twitch:alpha',
        channel: alpha,
        row: null,
      });
    });
    expect(host.querySelector('[data-router-reply-banner]')).not.toBeNull();

    state.armed = 'streak';
    await act(async () => {
      routerRef.current?.notifyShareArmed();
    });
    expect(host.querySelector('[data-router-reply-banner]')).toBeNull();
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'streak words');
    await enterKey(textarea);
    expect(bridge.submitShare).toHaveBeenCalledWith('streak words');
    expect(send).not.toHaveBeenCalled();
  });

  it('clears a lingering reply when a share is sent from the box', async () => {
    const { bridge, state } = makeBridge();
    const routerRef = createRef<SplitInputRouterHandle>();
    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={() => bridge}
        />,
      );
    });
    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'p-3',
        username: 'bob',
        paneKey: 'twitch:alpha',
        channel: alpha,
        row: null,
      });
    });
    state.armed = 'resub';
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'both locks');
    await enterKey(textarea);
    expect(bridge.submitShare).toHaveBeenCalledWith('both locks');
    expect(host.querySelector('[data-router-reply-banner]')).toBeNull();
  });

  it('follows the pane when its armed share is canceled, sent or dismissed', async () => {
    const { bridge, state } = makeBridge({ armed: 'streak' });
    const routerRef = createRef<SplitInputRouterHandle>();
    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          getPaneBridge={() => bridge}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    const chip = host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!;
    expect(textarea.placeholder).toBe('Add a message to your watch streak');
    expect(chip.disabled).toBe(true);

    state.armed = null;
    await act(async () => {
      routerRef.current?.notifyShareDisarmed();
    });
    expect(textarea.placeholder).toBe('Message #Alpha...');
    expect(chip.disabled).toBe(false);
  });

  it('refuses moderation from a pane that does not report the viewer as a moderator', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    const moderate = vi.spyOn(moderation, 'moderateChatter');
    const prev = usePlatformAccountStore.getState();
    usePlatformAccountStore.setState({ kick: { ...prev.kick, connected: true, name: 'viewer' } });
    const channels = new Map(useChatConnectionStore.getState().channels);
    channels.set('kick:gamma', {
      ...makeSlice('gamma', true),
      provider: 'kick',
      messages: [{ id: 'k-1', user_id: '9', username: 'x', display_name: 'x', content: 'hi' }],
    } as unknown as StoreSlice);
    useChatConnectionStore.setState({ channels });
    const { bridge } = makeBridge({ moderator: false });
    const panes = [alphaBetaPanes[0], kickPane];
    const renderWith = (getPaneBridge?: (key: string) => PaneComposerBridge | undefined) =>
      act(async () => {
        root.render(
          <SplitInputRouter
            panes={panes}
            targetPaneKey="kick:gamma"
            onSelectPane={vi.fn()}
            getPaneBridge={getPaneBridge}
          />,
        );
      });

    await renderWith((key) => (key === 'kick:gamma' ? bridge : undefined));
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/ban x');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(moderate).not.toHaveBeenCalled();
    expect(host.textContent).toContain("You don't have moderator permissions in this channel.");

    await renderWith(undefined);
    await setTextareaValue(textarea, '/ban x');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(moderate).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('never lets a TikTok slash command reach moderation, even from a moderator pane', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    const moderate = vi.spyOn(moderation, 'moderateChatter');
    const prev = usePlatformAccountStore.getState();
    usePlatformAccountStore.setState({ tiktok: { ...prev.tiktok, connected: true, name: 'viewer' } });
    const channels = new Map(useChatConnectionStore.getState().channels);
    channels.set('tiktok:delta', {
      ...makeSlice('delta', true),
      provider: 'tiktok',
      messages: [{ id: 't-1', user_id: '9', username: 'x', display_name: 'x', content: 'hi' }],
    } as unknown as StoreSlice);
    useChatConnectionStore.setState({ channels });
    const { bridge } = makeBridge({ moderator: true });
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={[alphaBetaPanes[0], tiktokPane]}
          targetPaneKey="tiktok:delta"
          onSelectPane={vi.fn()}
          getPaneBridge={(key) => (key === 'tiktok:delta' ? bridge : undefined)}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/ban x');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(moderate).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(host.textContent).toContain("You don't have moderator permissions in this channel.");
  });

  it('drops the reply from a Twitch slash line that no command handled', async () => {
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    vi.spyOn(cmdHandler, 'handleSlashCommand').mockResolvedValue(false);
    const routerRef = createRef<SplitInputRouterHandle>();
    await act(async () => {
      root.render(
        <SplitInputRouter
          routerRef={routerRef}
          panes={alphaBetaPanes}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
        />,
      );
    });
    await act(async () => {
      routerRef.current?.setExternalReply({
        messageId: 'p-9',
        username: 'bob',
        paneKey: 'twitch:beta',
        channel: beta,
        row: null,
      });
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/me waves');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].channel).toBe('beta');
    expect(send.mock.calls[0][1]).toBe('/me waves');
    expect(send.mock.calls[0][2]).toBeUndefined();
    expect(host.querySelector('[data-router-reply-banner]')).toBeNull();
  });

  it('restores the draft and says why when a Kick command expansion send is refused', async () => {
    const prev = usePlatformAccountStore.getState();
    usePlatformAccountStore.setState({ kick: { ...prev.kick, connected: true, name: 'viewer' } });
    vi.spyOn(cmdHandler, 'runSlashCommand').mockResolvedValue({
      handled: true,
      send: 'expanded line',
      clear_draft: true,
      toasts: [],
      notices: [],
      ui: null,
    });
    vi.spyOn(outgoing, 'sendToSource').mockRejectedValue(
      new outgoing.SourceSendRefused('kick:gamma', 'boom'),
    );
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={[alphaBetaPanes[0], kickPane]}
          targetPaneKey="kick:gamma"
          onSelectPane={vi.fn()}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, '/hi');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(textarea.value).toBe('/hi');
    expect(host.textContent).toContain('Not sent: boom');
  });

  it('lights only the rooms an All send reaches', async () => {
    const lit: ReadonlySet<string>[] = [];
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={[...alphaBetaPanes, kickPane]}
          targetPaneKey="twitch:alpha"
          onSelectPane={vi.fn()}
          onBroadcastLitChange={(rooms) => lit.push(rooms)}
        />,
      );
    });
    expect(lit.at(-1)?.size).toBe(0);
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!.click();
    });
    expect([...lit.at(-1)!].sort()).toEqual(['twitch:alpha', 'twitch:beta']);
  });

  it('never broadcasts from a Shift+Click on Send: it reaches only the room the pill names', async () => {
    localStorage.setItem(ROUTER_ALL_CONFIRMED_KEY, '1');
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    await act(async () => {
      root.render(
        <SplitInputRouter panes={alphaBetaPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'to one room');
    const pill = host.querySelector('[data-router-target-pill]')!.textContent;
    expect(pill).toContain('#Alpha');
    const sendButton = host.querySelector<HTMLButtonElement>('button[aria-label="Send"]')!;
    await act(async () => {
      sendButton.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    });
    expect(host.querySelector('[data-router-all-confirm]')).toBeNull();
    expect(send.mock.calls.map((c) => c[0].channel)).toEqual(['alpha']);
  });

  it('sends to exactly the rooms the pill names at that moment, armed or not', async () => {
    localStorage.setItem(ROUTER_ALL_CONFIRMED_KEY, '1');
    const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
    await act(async () => {
      root.render(
        <SplitInputRouter panes={alphaBetaPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    const pill = () => host.querySelector('[data-router-target-pill]')!.textContent ?? '';

    await setTextareaValue(textarea, 'one');
    expect(pill()).toContain('#Alpha');
    await enterKey(textarea);
    expect(send.mock.calls.map((c) => c[0].channel)).toEqual(['alpha']);

    send.mockClear();
    await setTextareaValue(textarea, 'two');
    await enterKey(textarea, { ctrlKey: true, shiftKey: true });
    expect(send).not.toHaveBeenCalled();
    expect(pill()).toContain('All 2 channels');
    await enterKey(textarea);
    expect(send.mock.calls.map((c) => c[0].channel)).toEqual(['alpha', 'beta']);
    expect(pill()).toContain('#Alpha');

    send.mockClear();
    await setTextareaValue(textarea, 'three');
    await enterKey(textarea);
    expect(send.mock.calls.map((c) => c[0].channel)).toEqual(['alpha']);
  });

  it('hands the typed draft to the targeted pane composer when the router goes away', async () => {
    const { bridge } = makeBridge({});
    const setDraft = vi.fn();
    bridge.setDraft = setDraft;
    await act(async () => {
      root.render(
        <SplitInputRouter
          panes={alphaBetaPanes}
          targetPaneKey="twitch:beta"
          onSelectPane={vi.fn()}
          getPaneBridge={(key) => (key === 'twitch:beta' ? bridge : undefined)}
        />,
      );
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'half typed');
    await act(async () => root.render(<div />));
    expect(setDraft).toHaveBeenCalledWith('half typed');
  });

  it('names the rooms in the All confirmation and folds past three', () => {
    expect(namedRooms(['Alpha'])).toBe('#Alpha');
    expect(namedRooms(['Alpha', 'Beta'])).toBe('#Alpha and #Beta');
    expect(namedRooms(['A', 'B', 'C'])).toBe('#A, #B and #C');
    expect(namedRooms(['A', 'B', 'C', 'D', 'E'])).toBe('#A, #B, #C and 2 more');
  });

  it('shows only known refusal words and falls back to a plain line for anything else', () => {
    expect(refusalWords(new outgoing.SourceSendRefused('kick:x', 'Chat is in members-only mode.'))).toBe(
      'Chat is in members-only mode',
    );
    expect(refusalWords(new Error('invoke failed: socket 10054'))).toBe('it could not be sent');
    expect(refusalWords('raw backend string')).toBe('it could not be sent');
  });

  it('clears the retry rooms when the target changes', async () => {
    localStorage.setItem(ROUTER_ALL_CONFIRMED_KEY, '1');
    vi.spyOn(outgoing, 'sendToSource').mockRejectedValue(new outgoing.SourceSendRefused('twitch:alpha', 'no'));
    const render = (target: string) =>
      root.render(<SplitInputRouter panes={alphaBetaPanes} targetPaneKey={target} onSelectPane={vi.fn()} />);
    await act(async () => render('twitch:alpha'));
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    await setTextareaValue(textarea, 'hello');
    await enterKey(textarea);
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.querySelector('[data-router-target-pill]')?.textContent).toContain('Retry: #Alpha');
    await act(async () => render('twitch:beta'));
    expect(host.querySelector('[data-router-target-pill]')?.textContent).toContain('#Beta');
    expect(host.querySelector('[data-router-target-pill]')?.textContent).not.toContain('Retry');
  });

  it('lights the armed chip with the tone-aware ink and keeps one shape armed or not', async () => {
    await act(async () => {
      root.render(
        <SplitInputRouter panes={alphaBetaPanes} targetPaneKey="twitch:alpha" onSelectPane={vi.fn()} />,
      );
    });
    const chip = host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!;
    const sharedShape = ['border', 'h-9', 'px-2.5'];
    for (const cls of sharedShape) expect(chip.classList.contains(cls)).toBe(true);
    await act(async () => {
      chip.click();
    });
    for (const cls of sharedShape) expect(chip.classList.contains(cls)).toBe(true);
    expect(chip.classList.contains('sn-armed-chip')).toBe(true);
    expect(chip.classList.contains('sn-armed-chip-ink')).toBe(true);
    expect(chip.classList.contains('text-textPrimary')).toBe(false);
    expect(chip.classList.contains('bg-accent')).toBe(false);
  });
});
