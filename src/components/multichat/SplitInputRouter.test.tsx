// @vitest-environment happy-dom
// Tests for canonical split-pane identity, SplitInputRouter behavior,
// MultiChatViewPicker split tool toggles, and ChatWidget hideComposer forwarding.

import { act, createRef } from 'react';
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
import { leaf, splitLeaf } from '../../utils/splitTree';
import { useAppStore } from '../../stores/AppStore';
import { useChatConnectionStore } from '../../stores/chatConnectionStore';
import { usePlatformAccountStore } from '../../stores/platformAccountStore';
import { useSendAccountStore } from '../../stores/sendAccountStore';
import { useChatRestrictions, type RestrictionNotice } from '../../hooks/useChatRestriction';
import { useTwitchSlowModes } from '../../hooks/useTwitchSlowMode';
import * as outgoing from '../../utils/sendToSource';
import * as cmdHandler from '../../utils/commandHandler';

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

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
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
    expect(nonEmptyTab.defaultPrevented).toBe(false);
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

    const broadcastKey = pressKey(textarea, 'Enter', { ctrlKey: true, shiftKey: true });
    expect(broadcastKey.defaultPrevented).toBe(true);
    expect(send).not.toHaveBeenCalled();
    const confirmStrip = host.querySelector('[data-router-all-confirm]');
    expect(confirmStrip?.textContent).toContain('Send to all 2 channels?');

    pressKey(textarea, 'Escape');
    expect(host.querySelector('[data-router-all-confirm]')).toBeNull();
    expect(textarea.value).toBe('hello split');

    pressKey(textarea, 'Enter', { ctrlKey: true, shiftKey: true });
    const confirmBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent === 'Send to all',
    )!;
    await act(async () => {
      confirmBtn.click();
    });

    expect(localStorage.getItem(ROUTER_ALL_CONFIRMED_KEY)).toBe('1');
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.map((c) => c[0].channel)).toEqual(['alpha', 'beta']);

    send.mockClear();
    const allChip = host.querySelector<HTMLButtonElement>('[data-router-all-chip]')!;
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
    expect(allChip.textContent).toContain('All (2 of 7)');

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
    expect(host.textContent).toContain('Slash commands require a single target pane');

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
