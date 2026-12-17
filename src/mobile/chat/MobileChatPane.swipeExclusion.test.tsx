// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const setChatSwipeExclusionMock = vi.fn();
const hapticTickMock = vi.fn();
const addToastMock = vi.fn();
const setChannelPausedMock = vi.fn();
let capturedListProps: Record<string, unknown> = {};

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
  default: (props: Record<string, unknown>) => {
    capturedListProps = props;
    return <div data-testid="chat-list" />;
  },
}));

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: typeof MockResizeObserver }).ResizeObserver = MockResizeObserver;

import { MobileChatPane } from './MobileChatPane';

function makeRect(left: number, right: number, top: number, bottom: number): DOMRect {
  return {
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
    x: left,
    y: top,
    toJSON: () => {},
  } as DOMRect;
}

describe('MobileChatPane swipe exclusion and held-row wiring', () => {
  let host: HTMLDivElement;
  let root: Root;
  let listRect: DOMRect;

  beforeEach(() => {
    vi.useFakeTimers();
    setChatSwipeExclusionMock.mockClear();
    hapticTickMock.mockClear();
    addToastMock.mockClear();
    setChannelPausedMock.mockClear();
    capturedListProps = {};
    Object.defineProperty(window, 'innerWidth', { value: 360, configurable: true });
    listRect = makeRect(0, 360, 220, 740);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-chat-list')) return listRect;
      return makeRect(0, 360, 0, 740);
    });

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
      currentUser: { user_id: 'u-1', login: 'moduser', display_name: 'ModUser' },
      currentStream: { user_id: 'b-1', user_login: 'room', user_name: 'Room' },
      currentVod: null,
      addToast: addToastMock,
      settings: {
        chat_design: { mod_slider: true, mod_slider_flipped: false, mod_hold_buttons: true },
        chat_input: {},
      },
    };
    tabsState = {
      tabs: [{ channel: 'room', key: 'room', login: 'room', label: 'Room', provider: 'twitch', channelId: 'b-1' }],
      activeChannel: 'room',
      setActive: vi.fn(),
      addTab: vi.fn(),
      removeTab: vi.fn(),
      reload: vi.fn(),
    };
    metaState = {
      isConnected: true,
      userBadges: 'moderator/1',
      historyLoaded: true,
      roomState: {},
      channelId: 'b-1',
    };

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('claims both outer edges for a moderator with reply enabled, respects side-by-side non-contact, flips cleanly, clears on layer cover, and re-measures at 420ms', () => {
    act(() => {
      root.render(<MobileChatPane surface="watch" />);
    });

    expect(setChatSwipeExclusionMock).toHaveBeenLastCalledWith(expect.any(String), {
      left: { top: 220, bottom: 740 },
      right: { top: 220, bottom: 740 },
    });

    listRect = makeRect(0, 360, 260, 740);
    act(() => {
      vi.advanceTimersByTime(420);
    });
    expect(setChatSwipeExclusionMock).toHaveBeenLastCalledWith(expect.any(String), {
      left: { top: 260, bottom: 740 },
      right: { top: 260, bottom: 740 },
    });

    listRect = makeRect(420, 780, 0, 400);
    Object.defineProperty(window, 'innerWidth', { value: 780, configurable: true });
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(setChatSwipeExclusionMock).toHaveBeenLastCalledWith(expect.any(String), {
      left: null,
      right: { top: 0, bottom: 400 },
    });

    Object.defineProperty(window, 'innerWidth', { value: 360, configurable: true });
    listRect = makeRect(0, 360, 220, 740);
    metaState = { ...metaState, userBadges: '' };
    act(() => {
      root.render(<MobileChatPane surface="watch" />);
    });
    expect(setChatSwipeExclusionMock).toHaveBeenLastCalledWith(expect.any(String), {
      left: null,
      right: { top: 220, bottom: 740 },
    });

    appState = {
      ...appState,
      settings: {
        chat_design: { mod_slider: true, mod_slider_flipped: true, mod_hold_buttons: true },
        chat_input: {},
      },
    };
    act(() => {
      root.render(<MobileChatPane surface="watch" />);
    });
    expect(setChatSwipeExclusionMock).toHaveBeenLastCalledWith(expect.any(String), {
      left: { top: 220, bottom: 740 },
      right: null,
    });

    navState = { ...navState, settingsOpen: true };
    act(() => {
      root.render(<MobileChatPane surface="watch" />);
    });
    expect(setChatSwipeExclusionMock).toHaveBeenLastCalledWith(expect.any(String), null);
  });

  it('keeps isModerator unset on ChatMessageList, forwards deliberate pause with force, and triggers haptic + toast on onHeldRowMoved', () => {
    act(() => {
      root.render(<MobileChatPane surface="watch" />);
    });

    expect(capturedListProps.isModerator).toBeUndefined();
    const onPauseIntent = capturedListProps.onPauseIntent as (opts?: { deliberate?: boolean }) => void;
    const onHeldRowMoved = capturedListProps.onHeldRowMoved as () => void;

    act(() => {
      onPauseIntent({ deliberate: true });
    });
    expect(setChannelPausedMock).toHaveBeenCalledWith('room', true);

    act(() => {
      onHeldRowMoved();
    });
    expect(hapticTickMock).toHaveBeenCalledTimes(1);
    expect(addToastMock).toHaveBeenCalledWith(
      "Chat moved as you pressed, so it's paused. Tap again to choose.",
      'info',
    );
  });
});
