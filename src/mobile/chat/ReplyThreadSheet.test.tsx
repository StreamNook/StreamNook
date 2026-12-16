// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendChatMessage } from '../../services/twitchChat';
import type { EmoteSet } from '../../services/emoteService';
import { useAppStore } from '../../stores/AppStore';
import * as chatStore from '../../stores/chatConnectionStore';
import { useVodReplayStore } from '../../stores/vodReplayStore';
import { useChatTabsStore } from './chatTabsStore';
import { ReplyThreadSheet, type OpenMobileReplyThread } from './ReplyThreadSheet';
import { MobileChatInput, composerRoomKey } from './MobileChatInput';
import { MobileChatPane } from './MobileChatPane';
import { FAR_R, FAR_SPREAD, FAN_TILE, NEAR_R, NEAR_SPREAD } from './ChatFanOut';
import { SOLID_TINT } from '../../components/chat/ModBucketTile';
import type { ReplyClickContext } from '../../utils/chatTriageHelpers';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockState = vi.hoisted(() => ({
  liveMessages: [] as BackendChatMessage[],
  liveRenderToken: 1,
  onReplyClick: null as ((parentMsgId: string, context?: ReplyClickContext) => void) | null,
}));

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(async (cmd: string, args?: Record<string, unknown>) => {
    if (cmd === 'match_emote_tokens') return { rows: [], counts: {} };
    if (cmd === 'parse_text_segments') {
      const texts = (args?.texts as string[]) ?? [];
      return texts.map((text) =>
        text.includes('Kappa')
          ? [
              { type: 'text', content: text.replace('Kappa', '') },
              { type: 'emote', content: 'Kappa', emote_id: '25', emote_url: 'https://emotes.test/kappa.png' },
            ]
          : [{ type: 'text', content: text }],
      );
    }
    return null;
  }),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));

vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(),
}));

vi.mock('../../components/ChatMessageList', () => ({
  default: ({ onReplyClick }: { onReplyClick?: (parentMsgId: string, context?: ReplyClickContext) => void }) => {
    mockState.onReplyClick = onReplyClick ?? null;
    return <div data-testid="mock-chat-list" />;
  },
}));

vi.mock('./useChatWatchdog', () => ({ useChatWatchdog: () => {} }));
vi.mock('../mentions/useMentionJump', () => ({ useMentionJump: () => {} }));
vi.mock('../mentions/InboxSheet', () => ({ InboxSheet: () => null }));
vi.mock('../mentions/InboxArrival', () => ({ InboxArrival: () => null }));
vi.mock('../profile/UserProfileSheet', () => ({ UserProfileSheet: () => null }));
vi.mock('./AddChatSheet', () => ({ AddChatSheet: () => null }));
vi.mock('./EmoteSheet', () => ({ EmoteSheet: () => null }));
vi.mock('./MobileDropsLip', () => ({ MobileDropsLip: () => null }));
const motionComponents = new Map<string, React.FC<Record<string, unknown> & { children?: React.ReactNode }>>();
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  motion: new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        let Comp = motionComponents.get(prop);
        if (!Comp) {
          Comp = ({
            children,
            initial: _i,
            animate: _a,
            exit: _e,
            transition: _t,
            layoutId: _l,
            ...rest
          }: Record<string, unknown> & { children?: React.ReactNode }) =>
            React.createElement(prop, rest, children);
          motionComponents.set(prop, Comp);
        }
        return Comp;
      },
    },
  ),
}));

vi.mock('./ChatTabStrip', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./ChatTabStrip')>()),
  ChatTabStrip: () => null,
}));

const makeRow = (id: string, content: string, extra: Partial<BackendChatMessage> = {}): BackendChatMessage =>
  ({
    id,
    user_id: '1',
    username: 'alice',
    display_name: 'Alice',
    content,
    color: '#9147FF',
    badges: [],
    timestamp: '0',
    tags: id === 'root-1' ? {} : { 'reply-parent-msg-id': 'root-1', 'reply-thread-parent-msg-id': 'root-1' },
    ...extra,
  }) as BackendChatMessage;

const emptyEmotes: EmoteSet = {
  twitch: [{ id: '25', name: 'Kappa', url: 'https://emotes.test/kappa.png', provider: 'twitch' }],
  '7tv': [],
  bttv: [],
  ffz: [],
  kick: [],
  youtube: [],
};

const baseThread: OpenMobileReplyThread = {
  channelKey: 'alpha',
  rootId: 'root-1',
  parentMsgId: 'root-1',
  context: {
    threadParentMsgId: 'root-1',
    parentDisplayName: 'Porter',
    parentUserLogin: 'porter',
    parentMsgBody: 'earlier Kappa',
  },
};

let host: HTMLDivElement;
let root: Root | null = null;
let originalUser: ReturnType<typeof useAppStore.getState>['currentUser'];

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  originalUser = useAppStore.getState().currentUser;
  useAppStore.setState({
    currentUser: { username: 'viewer', user_id: 'u1', access_token: '' },
    currentMediaType: 'live',
  });
  mockState.liveMessages = [];
  mockState.liveRenderToken = 1;
  mockState.onReplyClick = null;
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  document.body.innerHTML = '';
  useAppStore.setState({ currentUser: originalUser });
  useVodReplayStore.setState({ active: false, showing: 'replay', messages: [], version: 0 });
  vi.restoreAllMocks();
});

describe('ReplyThreadSheet', () => {
  it('updates live on incoming replies, keeps scrolled-out rows non-interactive, and jumps on live row click', async () => {
    const onJump = vi.fn();
    const renderSheet = (msgs: BackendChatMessage[], renderToken: number) =>
      act(async () => {
        root!.render(
          <ReplyThreadSheet
            thread={baseThread}
            channelKey="alpha"
            override={{ messages: msgs, renderToken }}
            emoteTarget={{ provider: 'twitch', channel: 'alpha' }}
            emotes={emptyEmotes}
            noSend={false}
            replyEnabled={true}
            onReply={() => {}}
            onClose={() => {}}
            onJump={onJump}
          />,
        );
      });

    await renderSheet([makeRow('root-1', 'question'), makeRow('r1', 'first reply')], 1);
    expect(document.body.textContent).toContain('Reply thread');
    expect(document.body.textContent).toContain('2 messages');

    await renderSheet([makeRow('r2', 'second reply')], 2);
    expect(document.body.textContent).toContain('3 messages');
    expect(document.body.textContent).toContain('question');
    expect(document.body.textContent).toContain('first reply');
    expect(document.body.textContent).toContain('second reply');
    expect(document.body.textContent).toContain('Scrolled out');

    const buttons = Array.from(document.body.querySelectorAll('button'));
    const liveRowBtn = buttons.find((b) => b.textContent?.includes('second reply'));
    const scrolledRowBtn = buttons.find((b) => b.textContent?.includes('first reply'));
    expect(liveRowBtn).toBeTruthy();
    expect(scrolledRowBtn).toBeUndefined();

    await act(async () => liveRowBtn!.click());
    expect(onJump).toHaveBeenCalledWith('r2');
  });

  it('uses VOD replay override instead of live chat and respects /clearmessages hiddenIds', async () => {
    vi.spyOn(chatStore, 'useChannelChat').mockReturnValue({
      messages: [makeRow('root-1', 'live root'), makeRow('live-r1', 'live reply')],
      renderToken: 1,
      deletedMessageIds: new Set(),
      clearedUserContexts: new Map(),
      userBadges: '',
      roomState: { subsOnly: false, modes: null },
      isConnected: true,
      error: null,
      liveMessageCount: 2,
      pinnedMessage: null,
    } as ReturnType<typeof chatStore.useChannelChat>);

    const hiddenIds = new Set(['vod-hidden']);
    await act(async () => {
      root!.render(
        <ReplyThreadSheet
          thread={baseThread}
          channelKey="alpha"
          override={{
            messages: [
              makeRow('root-1', 'vod root'),
              makeRow('vod-hidden', 'cleared reply'),
              makeRow('vod-ok', 'visible vod reply'),
            ],
            renderToken: 5,
          }}
          hiddenIds={hiddenIds}
          emoteTarget={{ provider: 'twitch', channel: 'alpha' }}
          emotes={emptyEmotes}
          noSend={true}
          replyEnabled={false}
          onReply={() => {}}
          onClose={() => {}}
          onJump={() => {}}
        />,
      );
    });

    expect(document.body.textContent).toContain('vod root');
    expect(document.body.textContent).toContain('visible vod reply');
    expect(document.body.textContent).not.toContain('live reply');
    expect(document.body.textContent).not.toContain('cleared reply');
    const replyBtn = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent === 'Reply');
    expect(replyBtn).toBeUndefined();
  });

  it('renders emotes on live rows via emoteWordMap and scrolled-out roots via useTextEmotes', async () => {
    const liveReply = makeRow('r1', 'hi Kappa', {
      segments: [
        { type: 'text', content: 'hi ' },
        { type: 'emote', content: 'Kappa', emote_id: '25', emote_url: 'https://emotes.test/kappa.png' },
      ],
    });

    await act(async () => {
      root!.render(
        <ReplyThreadSheet
          thread={baseThread}
          channelKey="alpha"
          override={{ messages: [liveReply], renderToken: 1 }}
          emoteTarget={{ provider: 'twitch', channel: 'alpha' }}
          emotes={emptyEmotes}
          noSend={false}
          replyEnabled={true}
          onReply={() => {}}
          onClose={() => {}}
          onJump={() => {}}
        />,
      );
    });

    const imgs = document.body.querySelectorAll<HTMLImageElement>('img[alt="Kappa"]');
    expect(imgs.length).toBeGreaterThanOrEqual(2);
  });

  it('disables Reply on provisional root ids and closes on Escape', async () => {
    const onClose = vi.fn();
    await act(async () => {
      root!.render(
        <ReplyThreadSheet
          thread={{ channelKey: 'alpha', rootId: 'kick-local-1', parentMsgId: 'kick-local-1' }}
          channelKey="alpha"
          override={{ messages: [makeRow('kick-local-1', 'pending', { tags: {} })], renderToken: 1 }}
          emoteTarget={{ provider: 'kick', channel: 'alpha' }}
          emotes={null}
          noSend={false}
          replyEnabled={true}
          onReply={() => {}}
          onClose={onClose}
          onJump={() => {}}
        />,
      );
    });

    const replyBtn = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent === 'Reply');
    expect(replyBtn?.disabled).toBe(true);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('MobileChatInput room-keyed draftStateRef & composerRoomKey', () => {
  it('formats Twitch and Kick room keys identically without duplicating provider prefixes', () => {
    expect(composerRoomKey('twitch', 'Shroud')).toBe('twitch:shroud');
    expect(composerRoomKey('kick', 'Xqc')).toBe('kick:xqc');
    expect(composerRoomKey('twitch', null)).toBe('');
  });

  it('tracks isEmpty and edits synchronously on typing, refused restore, and clears ref on unmount', async () => {
    const composers = new Set<chatStore.OwnLineComposer>();
    vi.spyOn(chatStore, 'subscribeOwnLines').mockImplementation((c) => {
      composers.add(c);
      return () => composers.delete(c);
    });

    const draftStateRef: React.MutableRefObject<((roomKey: string) => { isEmpty: boolean; edits: number }) | null> = {
      current: null,
    };

    await act(async () => {
      root!.render(
        <MobileChatInput
          channel="Alpha"
          provider="twitch"
          channelId={null}
          channelLabel="Alpha"
          gating={{ blocked: null, reason: null, labels: [], restriction: null }}
          emotes={null}
          draftStateRef={draftStateRef}
          isModerator={false}
          modToolsOn={false}
          onToggleModTools={() => {}}
          onAddChat={() => {}}
          onReload={() => {}}
        />,
      );
    });

    expect(draftStateRef.current?.('twitch:alpha')).toEqual({ isEmpty: true, edits: 0 });

    const field = host.querySelector('textarea')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, 'hello');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(draftStateRef.current?.('twitch:alpha')).toEqual({ isEmpty: false, edits: 1 });

    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, '');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(draftStateRef.current?.('twitch:alpha')).toEqual({ isEmpty: true, edits: 2 });

    await act(async () => {
      for (const c of composers) {
        c.refused({ key: 'alpha', tempId: 'local-1', text: 'restored text', replyTo: null, reason: 'duplicate' });
      }
    });
    expect(draftStateRef.current?.('twitch:alpha')).toEqual({ isEmpty: false, edits: 3 });

    await act(async () => {
      root!.unmount();
    });
    root = null;
    expect(draftStateRef.current).toBeNull();
  });
});

describe('MobileChatPane auto-reply lifecycle & synchronous Reply focus', () => {
  it('auto-replies over empty box, preserves reply after typing, clears on composer unmount, and focuses synchronously on Reply tap', async () => {
    useChatTabsStore.setState({
      tabs: [
        {
          channel: 'alpha',
          login: 'alpha',
          label: 'Alpha',
          provider: 'twitch',
          channelId: '10',
          pinnedToStream: true,
          kept: true,
          live: true,
          viewerCount: null,
          mentions: 0,
        },
      ],
      activeChannel: 'alpha',
    });

    const msgs = [
      makeRow('root-1', 'origin', { username: 'porter', display_name: 'Porter', tags: {} }),
      makeRow('r1', 'first', { tags: { 'reply-parent-msg-id': 'root-1', 'reply-thread-parent-msg-id': 'root-1' } }),
      makeRow('r2', 'second', { tags: { 'reply-parent-msg-id': 'root-1', 'reply-thread-parent-msg-id': 'root-1' } }),
    ];

    vi.spyOn(chatStore, 'useChannelChat').mockImplementation(() => ({
      messages: msgs,
      renderToken: 1,
      deletedMessageIds: new Set(),
      clearedUserContexts: new Map(),
      userBadges: '',
      roomState: { subsOnly: false, modes: null },
      isConnected: true,
      error: null,
      liveMessageCount: msgs.length,
      pinnedMessage: null,
    }) as ReturnType<typeof chatStore.useChannelChat>);

    await act(async () => {
      root!.render(<MobileChatPane strip={false} />);
    });

    const textarea = host.querySelector('textarea')!;
    const focusSpy = vi.spyOn(textarea, 'focus');

    await act(async () => {
      mockState.onReplyClick?.('root-1', {
        threadParentMsgId: 'root-1',
        parentDisplayName: 'Porter',
        parentUserLogin: 'porter',
        parentMsgBody: 'origin',
      });
    });

    expect(document.body.textContent).toContain('Reply thread');
    expect(host.querySelector('[data-reply-card]')?.textContent).toContain('Porter');

    const closeBtn = document.body.querySelector<HTMLButtonElement>('button[aria-label="Close reply thread"]')!;
    await act(async () => closeBtn.click());
    expect(host.querySelector('[data-reply-card]')).toBeNull();

    await act(async () => {
      mockState.onReplyClick?.('root-1', {
        threadParentMsgId: 'root-1',
        parentDisplayName: 'Porter',
        parentUserLogin: 'porter',
        parentMsgBody: 'origin',
      });
    });
    expect(host.querySelector('[data-reply-card]')?.textContent).toContain('Porter');

    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, 'typed while open');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const closeBtn2 = document.body.querySelector<HTMLButtonElement>('button[aria-label="Close reply thread"]')!;
    await act(async () => closeBtn2.click());
    expect(host.querySelector('[data-reply-card]')?.textContent).toContain('Porter');

    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, '');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const cancelReply = host.querySelector<HTMLButtonElement>('button[aria-label="Cancel reply"]');
    if (cancelReply) await act(async () => cancelReply.click());

    await act(async () => {
      mockState.onReplyClick?.('root-1', {
        threadParentMsgId: 'root-1',
        parentDisplayName: 'Porter',
        parentUserLogin: 'porter',
        parentMsgBody: 'origin',
      });
    });

    focusSpy.mockClear();
    const replyBtn = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent === 'Reply')!;
    let focusedDuringClick = false;
    focusSpy.mockImplementation(() => {
      focusedDuringClick = true;
    });
    await act(async () => {
      replyBtn.click();
    });
    expect(focusedDuringClick).toBe(true);
    expect(host.querySelector('[data-reply-card]')?.textContent).toContain('Porter');

    await act(async () => {
      const cancelAgain = host.querySelector<HTMLButtonElement>('button[aria-label="Cancel reply"]');
      cancelAgain?.click();
    });
    await act(async () => {
      mockState.onReplyClick?.('root-1', {
        threadParentMsgId: 'root-1',
        parentDisplayName: 'Porter',
        parentUserLogin: 'porter',
        parentMsgBody: 'origin',
      });
    });
    expect(host.querySelector('[data-reply-card]')?.textContent).toContain('Porter');

    await act(async () => {
      useAppStore.setState({ currentMediaType: 'video' });
      useVodReplayStore.setState({ active: true, showing: 'replay', messages: [], version: 1 });
    });
    await act(async () => {
      useVodReplayStore.setState({ active: false, showing: 'live', messages: [], version: 2 });
      useAppStore.setState({ currentMediaType: 'live' });
    });
    expect(host.querySelector('[data-reply-card]')).toBeNull();
  });
});

describe('ChatFanOut radial clearance & thread tint', () => {
  it('maintains > 69.76px pairwise center spacing for 3 near + 6 far tiles at NEAR_R=78 and FAR_R=150', () => {
    expect(NEAR_R).toBe(78);
    expect(FAR_R).toBe(150);
    expect(SOLID_TINT.thread).toBeTruthy();
    expect(SOLID_TINT.translate).toBeTruthy();

    const originX = 180;
    const originY = 400;
    const placeRing = (count: number, radius: number, spread: number) => {
      const start = -90 - spread / 2;
      const step = count === 1 ? 0 : spread / (count - 1);
      return Array.from({ length: count }, (_, i) => {
        const deg = count === 1 ? -90 : start + step * i;
        const rad = (deg * Math.PI) / 180;
        return { x: originX + Math.cos(rad) * radius, y: originY + Math.sin(rad) * radius };
      });
    };

    const all = [...placeRing(3, NEAR_R, NEAR_SPREAD), ...placeRing(6, FAR_R, FAR_SPREAD)];
    const minActiveClearance = (FAN_TILE + FAN_TILE * 1.18) / 2;
    let minDist = Infinity;
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const d = Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y);
        if (d < minDist) minDist = d;
      }
    }
    expect(minDist).toBeGreaterThan(minActiveClearance);
    expect(minDist).toBeGreaterThanOrEqual(72);
  });
});
