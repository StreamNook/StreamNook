// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import { useAppStore } from '../stores/AppStore';
import { useAccountRosterStore } from '../stores/accountRosterStore';
import { usePlatformAccountStore } from '../stores/platformAccountStore';
import { useSendAccountStore } from '../stores/sendAccountStore';
import {
  sendChannelMessage,
  throwIfLineRefused,
  useChatConnectionStore,
  type RoomModeView,
  type SendAsAccount,
  type SendUserInfo,
} from '../stores/chatConnectionStore';
import { clearRoomSlowMode, recordTwitchSlowMode, throwIfSlowModeRefused } from '../stores/chatSlowModeStore';
import { DUPLICATE_BYPASS_SUFFIX } from '../utils/sentContent';
import ChatWidget, { type ChatWidgetChannelOverride } from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  moment: { name: 'KEKW', url: 'https://cdn.example/kekw.webp', id: 'kekw-1' } as {
    name: string;
    url: string;
    id?: string;
  } | null,
  invoke: vi.fn<(cmd: string, args?: Record<string, unknown>) => Promise<unknown>>(
    (cmd) => (cmd === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {})),
  ),
  roomState: { subsOnly: false, slow: 0, modes: null as RoomModeView | null },
  sendHookSpy: vi.fn(),
  useRealStoreSend: false,
  realStoreChannel: 'room-refuse',
  onUsernameRightClick: null as ((messageId: string, username: string) => void) | null,
}));

vi.mock('framer-motion', async () => {
  const React = await import('react');
  const passthrough = (tag: string) =>
    React.forwardRef(({ children, ...props }: Record<string, unknown>, ref: unknown) => {
      const dom: Record<string, unknown> = { ref };
      for (const [k, v] of Object.entries(props)) {
        if (!['initial', 'animate', 'exit', 'transition', 'variants', 'whileHover', 'whileTap', 'layout', 'layoutId', 'onAnimationComplete'].includes(k)) {
          dom[k] = v;
        }
      }
      return React.createElement(tag, dom, children as React.ReactNode);
    });
  const cache = new Map<string, ReturnType<typeof passthrough>>();
  return {
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => children ?? null,
    motion: new Proxy(
      {},
      {
        get: (_t, prop: string) => {
          let comp = cache.get(prop);
          if (!comp) {
            comp = passthrough(prop);
            cache.set(prop, comp);
          }
          return comp;
        },
      },
    ),
  };
});

vi.mock('../hooks/useEmoteMoment', () => ({
  useEmoteMoment: () => mocks.moment,
}));

vi.mock('../hooks/useTwitchChat', () => ({
  useTwitchChat: () => ({
    connectChat: vi.fn(),
    sendMessage: async (
      text: string,
      userInfo?: SendUserInfo,
      replyTo?: string,
      senderAccount?: SendAsAccount | null,
      options?: { restoreToComposer?: boolean },
    ) => {
      mocks.sendHookSpy(text, userInfo, replyTo, senderAccount, options);
      if (mocks.useRealStoreSend && userInfo) {
        const outcome = await sendChannelMessage(
          mocks.realStoreChannel,
          text,
          userInfo,
          replyTo,
          senderAccount,
          options,
        );
        throwIfSlowModeRefused(outcome);
        throwIfLineRefused(outcome);
        return outcome !== null;
      }
      return true;
    },
    setPaused: vi.fn(),
    isConnected: true,
    roomState: mocks.roomState,
    userBadges: '',
  }),
}));

vi.mock('./ChatMessageList', () => ({
  default: (props: { onUsernameRightClick?: (messageId: string, username: string) => void }) => {
    mocks.onUsernameRightClick = props.onUsernameRightClick ?? null;
    return null;
  },
}));

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: (cmd: string, args?: Record<string, unknown>) => mocks.invoke(cmd, args),
}));

vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

function seedConnectedSlice(
  key: string,
  provider: 'twitch' | 'kick' | 'tiktok' = 'twitch',
  messages: unknown[] = [],
) {
  const prev = useChatConnectionStore.getState();
  const next = new Map(prev.channels);
  next.set(key, {
    channel: key,
    channelId: '2',
    provider,
    isConnected: true,
    isConnecting: false,
    error: null,
    messages,
    deletedMessageIds: new Set(),
    clearedUserContexts: new Map(),
    roomState: { subsOnly: false, slow: 0, modes: null },
    userBadges: null,
    userColorFromIrc: null,
    userBadgesFromIrc: null,
    seenMessageIds: new Set(),
    pendingUpgradeIds: new Set(),
    inFlightOwnSends: [],
    isPaused: false,
    pausedBuffer: [],
    refCount: 1,
    foregroundCount: 1,
    ws: null,
    reconnectAttempts: 0,
    reconnectTimer: null,
    historyLoaded: true,
    revision: 1,
  } as unknown as ReturnType<typeof useChatConnectionStore.getState>['channels'] extends Map<string, infer V>
    ? V
    : never);
  useChatConnectionStore.setState({
    channels: next,
    revision: prev.revision + 1,
    revisionByChannel: { ...prev.revisionByChannel, [key]: (prev.revisionByChannel[key] ?? 0) + 1 },
  });
}

async function mountWidget(override: ChatWidgetChannelOverride = { user_login: 'room', user_id: '2' }) {
  mockWindows('multichat-default');
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<ChatWidget channelOverride={override} />);
  });
  const box = () => host.querySelector<HTMLTextAreaElement>('#chat-compose-input');
  const emoteBtn = () => host.querySelector<HTMLButtonElement>('button.sn-deck');
  const type = (value: string) =>
    act(async () => {
      const el = box()!;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
  const shiftClickEmote = () =>
    act(async () => {
      emoteBtn()!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }));
    });
  return {
    host,
    box,
    emoteBtn,
    type,
    shiftClickEmote,
    rerender: (nextOverride = override) =>
      act(async () => {
        root.render(<ChatWidget channelOverride={nextOverride} />);
      }),
    done: () => {
      act(() => root.unmount());
      host.remove();
      clearMocks();
    },
  };
}

let prevUser: ReturnType<typeof useAppStore.getState>['currentUser'];
let prevSettings: ReturnType<typeof useAppStore.getState>['settings'];
let prevAuth: boolean;

beforeEach(() => {
  prevUser = useAppStore.getState().currentUser;
  prevSettings = useAppStore.getState().settings;
  prevAuth = useAppStore.getState().isAuthenticated;
  mocks.moment = { name: 'KEKW', url: 'https://cdn.example/kekw.webp', id: 'kekw-1' };
  mocks.sendHookSpy.mockReset();
  mocks.useRealStoreSend = false;
  mocks.onUsernameRightClick = null;
  mocks.roomState = { subsOnly: false, slow: 0, modes: null };
  mocks.invoke.mockReset();
  mocks.invoke.mockImplementation((cmd: string) => {
    if (cmd === 'get_chat_restriction') return Promise.resolve(null);
    return new Promise(() => {});
  });
  useAccountRosterStore.setState({ roster: null });
  useSendAccountStore.setState({ accounts: [], sendAsId: null });
  useAppStore.setState({
    currentUser: { username: 'viewer', login: 'viewer', display_name: 'Viewer', user_id: '1', access_token: '' },
    isAuthenticated: true,
    toasts: [],
    settings: {
      ...prevSettings,
      motion_mode: 'off',
      chat_input: { ...prevSettings.chat_input, bypass_duplicate: true },
    },
  });
});

afterEach(() => {
  useAppStore.setState({ currentUser: prevUser, settings: prevSettings, isAuthenticated: prevAuth, toasts: [] });
  useAccountRosterStore.setState({ roster: null });
  useSendAccountStore.setState({ accounts: [], sendAsId: null });
  useChatConnectionStore.setState({ channels: new Map(), revisionByChannel: {} });
});

describe('ChatWidget Shift+Click trending emote', () => {
  it('preserves draft in box, passes restoreToComposer false, and varies duplicate repeats', async () => {
    const ui = await mountWidget({ user_login: 'room-draft', user_id: '10' });
    try {
      await ui.type('draft text stays');
      await ui.shiftClickEmote();
      expect(mocks.sendHookSpy).toHaveBeenCalledTimes(1);
      expect(mocks.sendHookSpy.mock.calls[0][0]).toBe('KEKW');
      expect(mocks.sendHookSpy.mock.calls[0][4]).toEqual({ restoreToComposer: false });
      expect(ui.box()!.value).toBe('draft text stays');

      await ui.shiftClickEmote();
      expect(mocks.sendHookSpy).toHaveBeenCalledTimes(2);
      expect(mocks.sendHookSpy.mock.calls[1][0]).toBe(`KEKW${DUPLICATE_BYPASS_SUFFIX}`);
      expect(ui.box()!.value).toBe('draft text stays');
    } finally {
      ui.done();
    }
  });

  it('decouples Shift+Click target from /me draft in box', async () => {
    const ui = await mountWidget({ user_login: 'room-me', user_id: '11' });
    try {
      await ui.type('/me dancing');
      expect(ui.emoteBtn()!.getAttribute('aria-description')).toBeNull();
      await ui.type('normal draft');
      expect(ui.emoteBtn()!.getAttribute('aria-description')).toBe('Shift-click to send KEKW');
      await ui.shiftClickEmote();
      expect(mocks.sendHookSpy).toHaveBeenCalledTimes(1);
      expect(mocks.sendHookSpy.mock.calls[0][0]).toBe('KEKW');
      expect(mocks.sendHookSpy.mock.calls[0][2]).toBeUndefined();
      expect(ui.box()!.value).toBe('normal draft');
    } finally {
      ui.done();
    }
  });

  it('blocks Shift+Click on primary room slow-mode deadline even when replying to a companion room', async () => {
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_blend: { ...s.settings.chat_blend, enabled: true, suggest_links: false },
      },
    }));
    seedConnectedSlice('kick:companion-room', 'kick', [
      {
        id: 'comp-msg-1',
        username: 'alice',
        display_name: 'Alice',
        user_id: '99',
        content: 'hello from kick',
        timestamp: String(Date.now()),
        badges: [],
        tags: {},
      },
    ]);
    mocks.invoke.mockImplementation((cmd: string) => {
      if (cmd === 'get_chat_restriction') return Promise.resolve(null);
      if (cmd === 'get_channel_links') {
        return Promise.resolve({
          group: null,
          companions: [{ provider: 'kick', channel: 'companion-room', display_name: 'Companion', hidden: false }],
        });
      }
      return new Promise(() => {});
    });

    const ui = await mountWidget({ context: 'main', user_login: 'room-slow', user_id: '13' });
    try {
      await act(async () => {
        await Promise.resolve();
      });
      expect(mocks.onUsernameRightClick).not.toBeNull();
      await act(async () => {
        mocks.onUsernameRightClick!('comp-msg-1', 'alice');
      });
      expect(ui.host.textContent).toContain('Replying to');
      expect(ui.host.textContent).toContain('Alice');
      expect(ui.host.textContent).toContain('Companion');

      recordTwitchSlowMode('room-slow', '1', 8000);
      await ui.shiftClickEmote();
      expect(mocks.sendHookSpy).not.toHaveBeenCalled();
      expect(
        useAppStore
          .getState()
          .toasts.some((t) => typeof t.message === 'string' && /Slow mode: wait \d+s\./.test(t.message)),
      ).toBe(true);
    } finally {
      clearRoomSlowMode('room-slow');
      ui.done();
    }
  });

  it('disables Shift+Click when secondarySender is restricted even while primary user and companion reply target are unrestricted', async () => {
    const accounts = [
      { user_id: '1', login: 'viewer', display_name: 'Viewer', avatar_url: null, is_primary: true, added_at: 1 },
      { user_id: '222', login: 'alt', display_name: 'Alt', avatar_url: null, is_primary: false, added_at: 2 },
    ];
    useSendAccountStore.setState({ accounts, sendAsId: '222' });
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_blend: { ...s.settings.chat_blend, enabled: true, suggest_links: false },
      },
    }));
    seedConnectedSlice('kick:companion-room', 'kick', [
      {
        id: 'comp-msg-2',
        username: 'bob',
        display_name: 'Bob',
        user_id: '100',
        content: 'hello from kick',
        timestamp: String(Date.now()),
        badges: [],
        tags: {},
      },
    ]);
    mocks.invoke.mockImplementation((cmd: string, args?: Record<string, unknown>) => {
      if (cmd === 'list_twitch_accounts') return Promise.resolve(accounts);
      if (cmd === 'get_channel_links') {
        return Promise.resolve({
          group: null,
          companions: [{ provider: 'kick', channel: 'companion-room', display_name: 'Companion', hidden: false }],
        });
      }
      if (cmd === 'get_chat_restriction') {
        if (args?.accountId === '222') {
          return Promise.resolve({ expires_at_ms: Date.now() + 60_000, reason: 'Alt timed out' });
        }
        return Promise.resolve(null);
      }
      return new Promise(() => {});
    });

    const ui = await mountWidget({ context: 'main', user_login: 'room-alt', user_id: '14' });
    try {
      await act(async () => {
        await Promise.resolve();
      });
      await act(async () => {
        mocks.onUsernameRightClick!('comp-msg-2', 'bob');
      });
      const btn = ui.emoteBtn();
      expect(btn).not.toBeNull();
      expect(btn!.getAttribute('aria-description')).toBeNull();
      await ui.shiftClickEmote();
      expect(mocks.sendHookSpy).not.toHaveBeenCalled();
    } finally {
      ui.done();
    }
  });

  it('refused Twitch send with restoreToComposer false leaves empty box untouched and keeps Not sent row in store', async () => {
    mocks.useRealStoreSend = true;
    mocks.realStoreChannel = 'room-refuse';
    seedConnectedSlice('room-refuse');
    mocks.invoke.mockImplementation((cmd: string, args?: Record<string, unknown>) => {
      if (cmd === 'get_chat_restriction') return Promise.resolve(null);
      if (cmd === 'build_own_chat_message') {
        const message = args?.message as Record<string, string> | undefined;
        return Promise.resolve({
          id: message?.local_id ?? 'local-1',
          username: 'viewer',
          display_name: 'Viewer',
          user_id: '1',
          content: message?.text ?? 'KEKW',
          badges: [],
          segments: [],
          tags: {},
        });
      }
      if (cmd === 'send_chat_message') {
        return Promise.resolve({
          message_id: null,
          is_sent: false,
          drop_reason: 'you are sending messages too quickly',
        });
      }
      return new Promise(() => {});
    });

    const ui = await mountWidget({ user_login: 'room-refuse', user_id: '12' });
    try {
      expect(ui.box()!.value).toBe('');
      await ui.shiftClickEmote();
      expect(ui.box()!.value).toBe('');
      const slice = useChatConnectionStore.getState().channels.get('room-refuse')!;
      expect(slice.messages.length).toBe(1);
      expect((slice.messages[0] as { own_send?: { state: string } }).own_send?.state).toBe('refused');
    } finally {
      ui.done();
    }
  });

  it('disables Shift+Click on twitchSignInOwed and TikTok', async () => {
    useAccountRosterStore.setState({
      roster: {
        main: [
          {
            id: 'twitch',
            status: 'expired',
            name: 'Viewer',
            handle: 'viewer',
            avatar_url: null,
            account_id: '1',
            reason: 'new_permissions',
          },
        ],
        extras: [],
      },
    });
    const ui = await mountWidget();
    try {
      expect(ui.emoteBtn()!.getAttribute('aria-description')).toBeNull();
      await ui.shiftClickEmote();
      expect(mocks.sendHookSpy).not.toHaveBeenCalled();
    } finally {
      ui.done();
    }

    useAccountRosterStore.setState({ roster: null });
    const prevTiktok = usePlatformAccountStore.getState().tiktok;
    usePlatformAccountStore.setState({ tiktok: { ...prevTiktok, connected: true } });
    seedConnectedSlice('tiktok:creator', 'tiktok');
    const uiTik = await mountWidget({ provider: 'tiktok', user_login: 'creator', user_id: 'tk-1' });
    try {
      const btn = uiTik.emoteBtn();
      expect(btn).not.toBeNull();
      expect(btn!.getAttribute('aria-description')).toBeNull();
      await uiTik.shiftClickEmote();
      expect(mocks.sendHookSpy).not.toHaveBeenCalled();
      expect(mocks.invoke).not.toHaveBeenCalledWith('provider_send_message', expect.anything());
    } finally {
      uiTik.done();
      usePlatformAccountStore.setState({ tiktok: prevTiktok });
    }
  });
});
