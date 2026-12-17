// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const setChatSwipeExclusionMock = vi.fn();
const hapticTickMock = vi.fn();
const setChannelPausedMock = vi.fn();

let navState = {
  playerMode: 'full',
  settingsOpen: false,
  profileOpen: false,
  notificationsOpen: false,
  tagOpen: false,
  overlayStack: [] as string[],
};
let appState: Record<string, unknown> = {};
let tabsState: Record<string, unknown> = {};
let metaState: Record<string, unknown> = {};

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock('../../utils/platform', () => ({ IS_MOBILE: true, IS_MAC: false, IS_WINDOWS: false }));
vi.mock('../nativeBridge', () => ({
  setChatSwipeExclusion: (...args: unknown[]) => setChatSwipeExclusionMock(...args),
}));
vi.mock('../nativeInsets', () => ({
  readInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0, gestureLeft: 24, gestureRight: 24, gestureTop: 0, gestureBottom: 0 }),
}));
vi.mock('../ui/haptics', () => ({
  hapticCommit: vi.fn(),
  hapticTick: (...args: unknown[]) => hapticTickMock(...args),
}));
vi.mock('../navStore', () => ({
  backTakenBeforePlayer: (s: typeof navState) => s.settingsOpen,
  useMobileNavStore: (sel: (s: typeof navState) => unknown) => sel(navState),
}));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: Object.assign(
    (sel: (s: Record<string, unknown>) => unknown) => sel(appState),
    { getState: () => appState, subscribe: () => () => {} },
  ),
}));
vi.mock('./chatTabsStore', () => ({
  useChatTabsStore: Object.assign(
    (sel: (s: Record<string, unknown>) => unknown) => sel(tabsState),
    { getState: () => tabsState },
  ),
}));
vi.mock('../../stores/chatConnectionStore', () => ({
  setChannelPaused: (...args: unknown[]) => setChannelPausedMock(...args),
  useChannelChat: () => ({
    messages: [],
    isConnected: true,
    isStale: false,
    error: null,
    roomState: {},
    userBadges: metaState.userBadges as string | null,
    deletedMessageIds: new Set(),
    clearedUserContexts: new Map(),
    liveMessageCount: 0,
    pinnedMessage: null,
    renderToken: 1,
  }),
  useChannelChatMeta: () => metaState,
  useChannelEmotes: () => null,
}));
vi.mock('../../stores/localChatViewStore', () => ({
  LOCAL_VIEW_LABEL_KEY: {
    mod: 'local-chat-view-store-mods-only',
    sub: 'local-chat-view-store-subs-only',
    nobots: 'local-chat-view-store-hide-bots',
    nocmds: 'local-chat-view-store-hide-commands',
    ascii: 'local-chat-view-store-ascii-only',
  },
  passesLocalViews: () => true,
  useActiveLocalViews: () => [],
  useLocalViewFilterIds: () => [],
  useLocalR9kActive: () => false,
  useSavedChatFilterId: () => null,
  useLocalChatViewStore: Object.assign(
    (sel: (s: Record<string, unknown>) => unknown) =>
      sel({ toggleView: () => {}, clearViews: () => {}, setSavedFilter: () => {} }),
    {
      getState: () => ({
        toggleView: () => {},
        clearViews: () => {},
        setSavedFilter: () => {},
      }),
    },
  ),
}));
vi.mock('../../utils/streamerMode', () => ({ useStreamerMode: () => false }));
vi.mock('../../stores/chatUserStore', () => ({
  useChatUserStore: Object.assign(
    (sel: (s: Record<string, unknown>) => unknown) => sel({ users: new Map() }),
    { getState: () => ({ users: new Map(), addUser: vi.fn() }) },
  ),
}));
vi.mock('../../stores/platformAccountStore', () => ({
  usePlatformAccountStore: (sel: (s: Record<string, unknown>) => unknown) =>
    sel({ kick: { connected: false }, youtube: { connected: false } }),
}));
vi.mock('../../stores/vodReplayStore', () => ({
  setVodReplayShowing: vi.fn(),
  useVodReplaySnapshot: () => ({ messages: [], error: null }),
  useVodReplayStore: (sel: (s: Record<string, unknown>) => unknown) => sel({ showing: 'live', active: false }),
}));
vi.mock('../../stores/pinStore', () => ({ usePinStore: (sel: (s: Record<string, unknown>) => unknown) => sel({ pins: {} }) }));
vi.mock('../../stores/automodStore', () => ({
  useAutomodStore: Object.assign(
    (sel: (s: Record<string, unknown>) => unknown) => sel({ held: {}, decided: {} }),
    { getState: () => ({ held: {}, decided: {}, seed: vi.fn(async () => {}) }) },
  ),
}));
vi.mock('../mentions/mentionInbox', () => ({
  useMentionsStore: (sel: (s: Record<string, unknown>) => unknown) =>
    sel({ arrival: null, composerBusy: {}, sheetIn: false }),
}));
vi.mock('../mentions/useMentionJump', () => ({ useMentionJump: () => {} }));
vi.mock('../mentions/InboxSheet', () => ({ InboxSheet: () => null }));
vi.mock('../mentions/InboxArrival', () => ({ InboxArrival: () => null }));
vi.mock('../../hooks/useChatRestriction', () => ({ useChatRestriction: () => null }));
vi.mock('./useChatWatchdog', () => ({ useChatWatchdog: () => {} }));
vi.mock('../phonePrefs', () => ({ usePhonePrefs: () => ({ swipeLearned: true }) }));
vi.mock('./replyHint', () => ({
  learnReplyHint: vi.fn(),
  replyHintOnPause: vi.fn(),
  useReplyHintLearned: () => true,
}));
vi.mock('./pausedOverlay', () => ({ useComposerRiserLift: () => 0 }));
vi.mock('./overVideo', () => ({
  OVER_VIDEO_CLASS: 'sn-over-video',
  useOverVideoStyle: () => undefined,
  useThemeDark: () => true,
}));
vi.mock('./ChatTabStrip', () => ({ ChatTabStrip: () => null }));
vi.mock('./MobileDropsLip', () => ({ MobileDropsLip: () => null }));
vi.mock('./MobileChatInput', () => ({
  MobileChatInput: () => null,
  composerRoomKey: () => 'twitch:room',
}));
vi.mock('../profile/UserProfileSheet', () => ({ UserProfileSheet: () => null }));
vi.mock('./AddChatSheet', () => ({ AddChatSheet: () => null }));
vi.mock('./EmoteSheet', () => ({ EmoteSheet: () => null }));
vi.mock('./ReplyThreadSheet', () => ({ ReplyThreadSheet: () => null }));
vi.mock('./SwipeModerator', () => ({ SwipeModerator: () => null }));
vi.mock('./ChatFanOut', () => ({ ChatFanOut: () => null }));
vi.mock('./ResumeLiveButton', () => ({ PausedOverlay: () => null }));
vi.mock('../../components/ChatMessageList', () => ({
  default: () => <div data-testid="chat-list" />,
}));

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: typeof MockResizeObserver }).ResizeObserver = MockResizeObserver;

import { MobileChatPane } from './MobileChatPane';

describe('MobileChatPane chat background', () => {
  let host: HTMLDivElement;
  let root: Root;

  const withBackground = (chat_background: unknown) => {
    appState = {
      ...appState,
      settings: { chat_design: { chat_background }, chat_input: {} },
    };
  };

  const listWrapper = () => host.querySelector('[data-chat-list]')!.parentElement!;

  beforeEach(() => {
    navState = {
      playerMode: 'full',
      settingsOpen: false,
      profileOpen: false,
      notificationsOpen: false,
      tagOpen: false,
      overlayStack: [],
    };
    appState = {
      streamUrl: 'https://example.test/live.m3u8',
      isLoading: false,
      isAuthenticated: true,
      currentUser: { user_id: 'u-1', login: 'viewer', display_name: 'Viewer' },
      currentStream: { user_id: 'b-1', user_login: 'room', user_name: 'Room' },
      currentVod: null,
      addToast: vi.fn(),
      settings: { chat_design: {}, chat_input: {} },
    };
    tabsState = {
      tabs: [{ channel: 'room', key: 'room', login: 'room', label: 'Room', provider: 'twitch', channelId: 'b-1' }],
      activeChannel: 'room',
      setActive: vi.fn(),
      addTab: vi.fn(),
      removeTab: vi.fn(),
      reload: vi.fn(),
    };
    metaState = { isConnected: true, userBadges: '', historyLoaded: true, roomState: {}, channelId: 'b-1' };
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it('paints the chosen background on the unmasked wrapper around the list', () => {
    withBackground('dots');
    act(() => {
      root.render(<MobileChatPane surface="watch" />);
    });
    const wrapper = listWrapper();
    expect(wrapper.getAttribute('data-chat-bg')).toBe('dots');
    expect(host.querySelector('[data-chat-list]')!.hasAttribute('data-chat-bg')).toBe(false);
  });

  it('leaves the plain ground alone for default, a missing value and an unknown one', () => {
    for (const value of ['default', undefined, null, 'wallpaper']) {
      withBackground(value);
      act(() => {
        root.render(<MobileChatPane surface="watch" />);
      });
      expect(listWrapper().hasAttribute('data-chat-bg')).toBe(false);
    }
  });

  it('draws no background over the video', () => {
    withBackground('mesh');
    act(() => {
      root.render(<MobileChatPane surface="watch" readOnly />);
    });
    expect(host.querySelector('[data-chat-bg]')).toBeNull();
  });
});
