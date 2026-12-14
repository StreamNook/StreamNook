import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { droppedOutcome, heldOutcome, sentOutcome, unconfirmedOutcome } from '../test/fixtures/sendOutcome';

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invokeMock(...a) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('./AppStore', () => ({
  useAppStore: {
    getState: () => ({ settings: {}, currentUser: null }),
    setState: vi.fn(),
    subscribe: () => () => {},
  },
}));
vi.mock('../services/emoteService', () => ({
  fetchAllEmotes: vi.fn(async () => null),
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

type Answer = (args: { message?: Record<string, string> } | undefined) => unknown;
type Row = {
  id: string;
  content?: string;
  user_id?: string;
  badges?: Array<{ name: string; version: string }>;
  own_optimistic?: boolean;
  own_send?: { state: string; reason?: string; text: string };
};

let answers: Record<string, Answer> = {};
const viewer = { userId: '123', username: 'viewer', displayName: 'Viewer' };

async function settle() {
  for (let i = 0; i < 6; i += 1) await vi.advanceTimersByTimeAsync(50);
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function builtRow(args: { message?: Record<string, string> } | undefined): Row {
  return {
    id: args?.message?.local_id ?? 'local-1',
    content: args?.message?.text ?? '',
    user_id: args?.message?.sender_id ?? viewer.userId,
    badges: [],
  };
}

function structuredEcho(room: string, id: string, content: string, badges = [{ name: 'subscriber', version: '12' }]) {
  return JSON.stringify({
    channel: room,
    provider: 'twitch',
    id,
    user_id: viewer.userId,
    username: viewer.username,
    display_name: viewer.displayName,
    content,
    color: '#9147ff',
    badges,
    tags: { id, 'user-id': viewer.userId },
    timestamp: String(Date.now()),
    segments: [{ type: 'text', content }],
  });
}

async function openRoom(room: string) {
  const { acquireChannel } = await import('./chatConnectionStore');
  const p = acquireChannel(room, '40');
  await settle();
  await p;
  await vi.advanceTimersByTimeAsync(1600);
  return FakeSocket.opened[FakeSocket.opened.length - 1];
}

describe('chatConnectionStore fast-echo interleavings', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    FakeSocket.opened = [];
    (globalThis as unknown as { WebSocket: typeof FakeSocket }).WebSocket = FakeSocket;
    answers = {
      start_chat: () => 4567,
      join_chat_channel: () => undefined,
      leave_chat_channel: () => undefined,
      preload_recent_messages: () => [],
      build_own_chat_message: (args) => builtRow(args),
      send_chat_message: () => sentOutcome('srv-default'),
    };
    invokeMock.mockReset().mockImplementation((cmd: string, args?: { message?: Record<string, string> }) => {
      const fn = answers[cmd];
      return fn ? Promise.resolve(fn(args)) : Promise.resolve(null);
    });
  });

  afterEach(async () => {
    try {
      const { releaseChannel, useChatConnectionStore } = await import('./chatConnectionStore');
      for (const ch of Array.from(useChatConnectionStore.getState().channels.keys())) {
        await releaseChannel(ch);
      }
    } catch {
      /* already torn down */
    }
    vi.useRealTimers();
  });

  it('Interleaving B (built -> echo -> sending): replaces optimistic row in place and keeps authoritative badges', async () => {
    const ws = await openRoom('roomb');
    const buildGate = deferred<Row>();
    const sendGate = deferred<ReturnType<typeof sentOutcome>>();
    answers.build_own_chat_message = () => buildGate.promise;
    answers.send_chat_message = () => sendGate.promise;

    const { sendChannelMessage, useChatConnectionStore } = await import('./chatConnectionStore');
    const p = sendChannelMessage('roomb', 'hello B', viewer);

    buildGate.resolve({ id: 'local-b', content: 'hello B', user_id: viewer.userId, badges: [] });
    await settle();

    ws.onmessage?.({ data: structuredEcho('roomb', 'srv-b', 'hello B') });
    await settle();

    sendGate.resolve(sentOutcome('srv-b'));
    await p;

    const slice = useChatConnectionStore.getState().channels.get('roomb')!;
    const rows = slice.messages as Row[];
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('srv-b');
    expect(rows[0].own_optimistic).toBeUndefined();
    expect(rows[0].badges).toEqual([{ name: 'subscriber', version: '12' }]);
  });

  it('Interleaving C (echo -> built -> sending): skips late optimistic push and treats rejected send as delivered', async () => {
    const ws = await openRoom('roomc');
    const buildGate = deferred<Row>();
    const sendGate = deferred<ReturnType<typeof sentOutcome>>();
    answers.build_own_chat_message = () => buildGate.promise;
    answers.send_chat_message = () => sendGate.promise;

    const { sendChannelMessage, useChatConnectionStore } = await import('./chatConnectionStore');
    const p = sendChannelMessage('roomc', 'hello C', viewer);

    ws.onmessage?.({ data: structuredEcho('roomc', 'srv-c', 'hello C') });
    await settle();

    buildGate.resolve({ id: 'local-c', content: 'hello C', user_id: viewer.userId, badges: [] });
    await settle();

    sendGate.reject(new Error('network reset after Twitch received it'));
    const outcome = await p;

    expect(outcome).toEqual({ message_id: 'srv-c', is_sent: true, drop_reason: null });
    const rows = useChatConnectionStore.getState().channels.get('roomc')!.messages as Row[];
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('srv-c');
    expect(rows[0].badges).toEqual([{ name: 'subscriber', version: '12' }]);
  });

  it('Interleaving C raw IRC echo with @mention matches withoutMention and resolves null message_id when id tag absent', async () => {
    const ws = await openRoom('roomraw');
    const buildGate = deferred<Row>();
    const sendGate = deferred<ReturnType<typeof sentOutcome>>();
    answers.build_own_chat_message = () => buildGate.promise;
    answers.send_chat_message = () => sendGate.promise;

    const { sendChannelMessage, useChatConnectionStore } = await import('./chatConnectionStore');
    const p = sendChannelMessage('roomraw', 'nice play', viewer, 'parent-1');

    ws.onmessage?.({
      data: `@user-id=${viewer.userId};badges=subscriber/6 :${viewer.username}!${viewer.username}@tmi.twitch.tv PRIVMSG #roomraw :@other nice play`,
    });
    await settle();

    buildGate.resolve({ id: 'local-raw', content: 'nice play', user_id: viewer.userId, badges: [] });
    await settle();

    sendGate.reject(new Error('timed out'));
    const outcome = await p;
    expect(outcome).toEqual({ message_id: null, is_sent: true, drop_reason: null });

    const rows = useChatConnectionStore.getState().channels.get('roomraw')!.messages;
    expect(rows).toHaveLength(1);
    expect(typeof rows[0]).toBe('string');
  });

  it('Interleaving D (sending -> echo -> built): skips late optimistic push cleanly', async () => {
    const ws = await openRoom('roomd');
    const buildGate = deferred<Row>();
    const sendGate = deferred<ReturnType<typeof sentOutcome>>();
    answers.build_own_chat_message = () => buildGate.promise;
    answers.send_chat_message = () => sendGate.promise;

    const { sendChannelMessage, useChatConnectionStore } = await import('./chatConnectionStore');
    const p = sendChannelMessage('roomd', 'hello D', viewer);

    sendGate.resolve(sentOutcome('srv-d'));
    await settle();
    ws.onmessage?.({ data: structuredEcho('roomd', 'srv-d', 'hello D') });
    await settle();

    buildGate.resolve({ id: 'local-d', content: 'hello D', user_id: viewer.userId, badges: [] });
    await p;

    const rows = useChatConnectionStore.getState().channels.get('roomd')!.messages as Row[];
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('srv-d');
  });

  it('preserves unconfirmed, held, and composer-busy refused rows even when sending settles before built', async () => {
    await openRoom('roomfail');
    const { sendChannelMessage, useChatConnectionStore } = await import('./chatConnectionStore');

    for (const [label, outcome, expectedState] of [
      ['unconfirmed msg', unconfirmedOutcome(), 'sending'],
      ['held msg', heldOutcome(), 'held'],
      ['refused msg', droppedOutcome('Blocked by channel'), 'refused'],
    ] as const) {
      const buildGate = deferred<Row>();
      answers.build_own_chat_message = (args) => {
        const r = builtRow(args);
        return buildGate.promise.then(() => r);
      };
      answers.send_chat_message = () => outcome;

      const p = sendChannelMessage('roomfail', label, viewer, undefined, undefined, { restoreToComposer: false });
      await settle();
      buildGate.resolve({ id: 'ignored', content: label, user_id: viewer.userId, badges: [] });
      await p;

      const rows = useChatConnectionStore.getState().channels.get('roomfail')!.messages as Row[];
      const row = rows.find((m) => m.content === label);
      expect(row, label).toBeTruthy();
      expect(row?.own_send?.state).toBe(expectedState);
    }
  });

  it('stampOwnRow drops duplicate optimistic row and bumps channel revision when echo arrived with altered content', async () => {
    const ws = await openRoom('roomstamp');
    const sendGate = deferred<ReturnType<typeof sentOutcome>>();
    answers.send_chat_message = () => sendGate.promise;

    const { sendChannelMessage, useChatConnectionStore } = await import('./chatConnectionStore');
    const p = sendChannelMessage('roomstamp', 'original words', viewer);
    await settle();

    ws.onmessage?.({ data: structuredEcho('roomstamp', 'srv-altered', 'completely different') });
    await settle();

    const revBefore = useChatConnectionStore.getState().revisionByChannel['roomstamp'] ?? 0;
    sendGate.resolve(sentOutcome('srv-altered'));
    await p;

    const state = useChatConnectionStore.getState();
    const rows = state.channels.get('roomstamp')!.messages as Row[];
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('srv-altered');
    expect(state.revisionByChannel['roomstamp']).toBeGreaterThan(revBefore);
  });

  it('hardRefreshChannel clears inFlightOwnSends', async () => {
    await openRoom('roomrefresh');
    const buildGate = deferred<Row>();
    const sendGate = deferred<ReturnType<typeof sentOutcome>>();
    answers.build_own_chat_message = () => buildGate.promise;
    answers.send_chat_message = () => sendGate.promise;

    const { hardRefreshChannel, sendChannelMessage, useChatConnectionStore } = await import('./chatConnectionStore');
    const p = sendChannelMessage('roomrefresh', 'mid-flight', viewer);

    expect(useChatConnectionStore.getState().channels.get('roomrefresh')!.inFlightOwnSends).toHaveLength(1);

    const refresh = hardRefreshChannel('roomrefresh', '40');
    await settle();
    await refresh;
    expect(useChatConnectionStore.getState().channels.get('roomrefresh')!.inFlightOwnSends).toHaveLength(0);

    buildGate.resolve({ id: 'local-r', content: 'mid-flight', user_id: viewer.userId, badges: [] });
    sendGate.resolve(sentOutcome('srv-r'));
    await p;
  });
});
