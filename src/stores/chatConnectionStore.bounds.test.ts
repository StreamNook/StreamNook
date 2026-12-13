// What the chat store keeps per channel must end with the channel: an emote set
// nobody reads any more, and deletion marks for rows long gone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const invokeMock = vi.fn();
const fetchAllEmotesMock = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invokeMock(...a) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('./AppStore', () => ({
  useAppStore: {
    getState: () => ({ settings: {}, currentUser: null, addModLog: vi.fn() }),
    setState: vi.fn(),
    subscribe: () => () => {},
  },
}));
vi.mock('../services/emoteService', () => ({
  fetchAllEmotes: fetchAllEmotesMock,
  fetchKickChannelEmotes: vi.fn(async () => null),
  fetchYouTubeChannelEmotes: vi.fn(async () => null),
  enhanceRustEmotes: vi.fn((x: unknown) => x),
  inlineEmoteTier: vi.fn(() => '2x'),
}));
vi.mock('../services/twitchBadges', () => ({
  parseBadges: vi.fn(() => []),
  initializeBadgeCache: vi.fn(async () => {}),
}));
vi.mock('../utils/platform', () => ({ IS_MOBILE: false }));
vi.mock('../utils/logger', () => ({
  Logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static opened: FakeSocket[] = [];
  readyState = FakeSocket.CONNECTING;
  onopen: ((e: unknown) => void) | null = null;
  onmessage: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onclose: ((e: unknown) => void) | null = null;
  constructor(public url: string) {
    setTimeout(() => {
      this.readyState = FakeSocket.OPEN;
      FakeSocket.opened.push(this);
      this.onopen?.({});
    }, 0);
  }
  send() {}
  close() {
    this.readyState = FakeSocket.CLOSED;
  }
}

const emoteSet = (name: string) => ({
  twitch: [],
  bttv: [],
  '7tv': [{ id: name, name, url: `https://cdn/${name}`, provider: '7tv' as const }],
  ffz: [],
  kick: [],
  youtube: [],
});

async function settle() {
  for (let i = 0; i < 10; i += 1) await vi.advanceTimersByTimeAsync(100);
}

async function openRoom(room: string) {
  const { acquireChannel } = await import('./chatConnectionStore');
  const opening = acquireChannel(room, '40');
  await settle();
  await opening;
  await settle();
  return FakeSocket.opened[FakeSocket.opened.length - 1];
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  FakeSocket.opened = [];
  fetchAllEmotesMock.mockReset();
  invokeMock.mockReset();
  invokeMock.mockImplementation(async (command: string) =>
    command === 'start_chat' || command === 'chat_bridge_port' ? 4242 : null,
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('emote sets nobody reads', () => {
  it('a fetch that lands after the channel was left is returned but not kept', async () => {
    const store = await import('./chatConnectionStore');
    let finish: (set: unknown) => void = () => {};
    fetchAllEmotesMock.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    await openRoom('leftroom');
    const pending = store.ensureChannelEmotes('leftroom', '40');
    await store.releaseChannel('leftroom');
    finish(emoteSet('late'));

    expect((await pending)?.['7tv'][0].name).toBe('late');
    expect(store.getChannelEmotes('leftroom')).toBeNull();
  });

  it('the last picker to leave a channel with no chat open takes its set along', async () => {
    const store = await import('./chatConnectionStore');
    fetchAllEmotesMock.mockImplementation(async (channel: string) => emoteSet(channel));
    for (let i = 0; i < 20; i += 1) {
      const leave = store.subscribeChannelEmotes(`room${i}`, () => {});
      await store.ensureChannelEmotes(`room${i}`, '1');
      expect(store.getChannelEmotes(`room${i}`)).not.toBeNull();
      leave();
      await settle();
      expect(store.getChannelEmotes(`room${i}`)).toBeNull();
    }
  });

  it('keeps the set through a re-subscribe, for a second picker and for an open chat', async () => {
    const store = await import('./chatConnectionStore');
    fetchAllEmotesMock.mockImplementation(async (channel: string) => emoteSet(channel));

    const first = store.subscribeChannelEmotes('again', () => {});
    await store.ensureChannelEmotes('again', '1');
    first();
    const second = store.subscribeChannelEmotes('again', () => {});
    const third = store.subscribeChannelEmotes('again', () => {});
    await settle();
    second();
    await settle();
    expect(store.getChannelEmotes('again')).not.toBeNull();
    third();

    await openRoom('openroom');
    const picker = store.subscribeChannelEmotes('openroom', () => {});
    await store.ensureChannelEmotes('openroom', '40');
    picker();
    await settle();
    expect(store.getChannelEmotes('openroom')).not.toBeNull();
    await store.releaseChannel('openroom');
    expect(store.getChannelEmotes('openroom')).toBeNull();
  });
});

describe('deletion marks', () => {
  it('keeps every mark whose row is shown and the newest, and drops the rest', async () => {
    const { pruneDeletedMarks } = await import('./chatConnectionStore');
    const marks = new Set(Array.from({ length: 3000 }, (_, i) => `d${i}`));
    const kept = pruneDeletedMarks(marks, [
      { id: 'd3' },
      { id: 'local-1', tags: { id: 'd7' } },
      '@badge-info=;id=d9;user-id=1 :x PRIVMSG #r :hi',
      { id: 'never-deleted' },
      null,
    ]);
    expect(kept.size).toBe(503);
    for (const id of ['d3', 'd7', 'd9', 'd2500', 'd2999']) expect(kept.has(id)).toBe(true);
    expect(kept.has('d10')).toBe(false);
    expect(kept.has('never-deleted')).toBe(false);
  });

  it('stays bounded over a long moderated chat while a shown row keeps its strike', async () => {
    const ws = await openRoom('modroom');
    const { useChatConnectionStore } = await import('./chatConnectionStore');
    const slice = () => useChatConnectionStore.getState().channels.get('modroom')!;
    const line = (id: string) =>
      ws.onmessage?.({
        data: JSON.stringify({
          channel: 'modroom', provider: 'twitch', id, user_id: '9', username: 'c', display_name: 'c', content: 'x',
          color: '#fff', badges: [], tags: { id, 'user-id': '9' }, timestamp: String(Date.now()), segments: [],
        }),
      });
    const remove = (id: string) =>
      ws.onmessage?.({
        data: JSON.stringify({ type: 'CLEARMSG', channel: 'modroom', target_msg_id: id, login: 'c', message: 'x' }),
      });

    line('shown');
    remove('shown');
    let largest = 0;
    for (let i = 0; i < 4000; i += 1) {
      remove(`gone${i}`);
      largest = Math.max(largest, slice().deletedMessageIds.size);
      if (!slice().messages.some((m) => m?.id === 'shown')) {
        line('shown');
        remove('shown');
      }
    }
    expect(largest).toBeLessThan(1100);
    expect(slice().messages.some((m) => m?.id === 'shown') && !slice().deletedMessageIds.has('shown')).toBe(false);
    expect(slice().deletedMessageIds.has('gone3999')).toBe(true);
    expect(slice().deletedMessageIds.has('gone3600')).toBe(true);
  });
});
