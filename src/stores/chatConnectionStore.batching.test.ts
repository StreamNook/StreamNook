/**
 * Unit tests for timed chat message batching, immediate CLEARMSG flush,
 * own-message echo fast-path, live duration decrease, and release timer cleanup.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sentOutcome } from '../test/fixtures/sendOutcome';

const invokeMock = vi.fn();
const addModLogMock = vi.fn();

type MockAppState = {
  settings: {
    chat_render?: {
      batch_duration_ms?: number;
      message_buffer_cap?: number;
    };
    moderation?: {
      ignore_clear_chat?: boolean;
    };
  };
  currentUser: { user_id: string; login: string; display_name: string } | null;
  addModLog: typeof addModLogMock;
};

let appState: MockAppState = {
  settings: { chat_render: { batch_duration_ms: 0 } },
  currentUser: null,
  addModLog: addModLogMock,
};
const listeners = new Set<(state: MockAppState) => void>();

function setBatchDuration(ms: number) {
  appState = {
    ...appState,
    settings: {
      ...appState.settings,
      chat_render: { ...appState.settings.chat_render, batch_duration_ms: ms },
    },
  };
  for (const listener of listeners) listener(appState);
}

vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invokeMock(...a) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('./AppStore', () => ({
  useAppStore: {
    getState: () => appState,
    setState: vi.fn(),
    subscribe: (fn: (state: MockAppState) => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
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

const viewer = { userId: '123', username: 'viewer', displayName: 'Viewer' };

function chatFrame(room: string, id: string, content: string, userId = '999', username = 'chatter') {
  return JSON.stringify({
    channel: room,
    provider: 'twitch',
    id,
    user_id: userId,
    username,
    display_name: username,
    content,
    color: '#9147ff',
    badges: [],
    tags: { id, 'user-id': userId },
    timestamp: String(Date.now()),
    segments: [{ type: 'text', content }],
  });
}

async function settle() {
  for (let i = 0; i < 6; i += 1) await vi.advanceTimersByTimeAsync(50);
}

async function openRoom(room: string) {
  const { acquireChannel } = await import('./chatConnectionStore');
  const p = acquireChannel(room, '40');
  await settle();
  await p;
  await vi.advanceTimersByTimeAsync(1600);
  return FakeSocket.opened[FakeSocket.opened.length - 1];
}

describe('chatConnectionStore message batching', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    listeners.clear();
    addModLogMock.mockReset();
    appState = {
      settings: { chat_render: { batch_duration_ms: 0 } },
      currentUser: { user_id: viewer.userId, login: viewer.username, display_name: viewer.displayName },
      addModLog: addModLogMock,
    };
    FakeSocket.opened = [];
    (globalThis as unknown as { WebSocket: typeof FakeSocket }).WebSocket = FakeSocket;
    invokeMock.mockImplementation(async (cmd: string, args?: { message?: Record<string, string> }) => {
      switch (cmd) {
        case 'start_chat':
          return 4567;
        case 'join_chat_channel':
        case 'leave_chat_channel':
          return null;
        case 'build_own_chat_message':
          return {
            id: args?.message?.local_id ?? 'local-1',
            content: args?.message?.text ?? '',
            user_id: args?.message?.sender_id ?? viewer.userId,
            badges: [],
          };
        case 'send_chat_message':
          return sentOutcome('srv-own-1');
        default:
          return null;
      }
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    invokeMock.mockReset();
  });

  it('batches incoming messages for batch_duration_ms without dropping any', async () => {
    const ws = await openRoom('batchroom');
    const { useChatConnectionStore } = await import('./chatConnectionStore');
    setBatchDuration(400);

    ws.onmessage?.({ data: chatFrame('batchroom', 'm0', 'warm up') });
    await vi.advanceTimersByTimeAsync(300);
    ws.onmessage?.({ data: chatFrame('batchroom', 'm1', 'first') });
    ws.onmessage?.({ data: chatFrame('batchroom', 'm2', 'second') });
    ws.onmessage?.({ data: chatFrame('batchroom', 'm3', 'third') });

    await vi.advanceTimersByTimeAsync(350);
    const early = (useChatConnectionStore.getState().channels.get('batchroom')?.messages ?? []).map(
      (m) => (m as { id: string }).id,
    );
    expect(early).toEqual(['m0']);

    await vi.advanceTimersByTimeAsync(60);
    const ids = (useChatConnectionStore.getState().channels.get('batchroom')?.messages ?? []).map(
      (m) => (m as { id: string }).id,
    );
    expect(ids).toEqual(['m0', 'm1', 'm2', 'm3']);
  });

  it('shows a line at once in a slow chat even with a long batch window', async () => {
    const ws = await openRoom('slowroom');
    const { useChatConnectionStore } = await import('./chatConnectionStore');
    setBatchDuration(1000);

    for (const id of ['s1', 's2', 's3']) {
      ws.onmessage?.({ data: chatFrame('slowroom', id, 'a quiet line') });
      await vi.advanceTimersByTimeAsync(300);
      const ids = (useChatConnectionStore.getState().channels.get('slowroom')?.messages ?? []).map(
        (m) => (m as { id: string }).id,
      );
      expect(ids).toContain(id);
      await vi.advanceTimersByTimeAsync(1500);
    }
  });

  it('flushes immediately on CLEARMSG so deletes catch queued rows', async () => {
    const ws = await openRoom('clearroom');
    const { useChatConnectionStore } = await import('./chatConnectionStore');
    setBatchDuration(1000);

    ws.onmessage?.({ data: chatFrame('clearroom', 'del-target', 'oops') });
    expect(useChatConnectionStore.getState().channels.get('clearroom')?.messages ?? []).toHaveLength(0);

    ws.onmessage?.({
      data: JSON.stringify({
        type: 'CLEARMSG',
        channel: 'clearroom',
        target_msg_id: 'del-target',
        login: 'chatter',
      }),
    });

    const slice = useChatConnectionStore.getState().channels.get('clearroom');
    expect(slice?.deletedMessageIds.has('del-target')).toBe(true);
    expect(slice?.messages.some((m) => typeof m !== 'string' && m.id === 'del-target')).toBe(true);
  });

  it('flushes immediately when batch_duration_ms decreases while a batch timer is pending', async () => {
    const ws = await openRoom('decreaseroom');
    const { useChatConnectionStore } = await import('./chatConnectionStore');
    setBatchDuration(1000);

    ws.onmessage?.({ data: chatFrame('decreaseroom', 'm-dec', 'waiting') });
    await vi.advanceTimersByTimeAsync(100);
    expect(useChatConnectionStore.getState().channels.get('decreaseroom')?.messages ?? []).toHaveLength(0);

    setBatchDuration(50);
    const ids = (useChatConnectionStore.getState().channels.get('decreaseroom')?.messages ?? []).map(
      (m) => (m as { id: string }).id,
    );
    expect(ids).toEqual(['m-dec']);
  });

  it('flushes own-message echo upgrades without stalling behind a 1000ms batch window', async () => {
    const ws = await openRoom('ownroom');
    const { sendChannelMessage, useChatConnectionStore } = await import('./chatConnectionStore');
    setBatchDuration(1000);

    let sendCount = 0;
    const baseImpl = invokeMock.getMockImplementation();
    invokeMock.mockImplementation(async (cmd: string, args?: { message?: Record<string, string> }) => {
      if (cmd === 'send_chat_message') {
        sendCount += 1;
        return sentOutcome(`srv-own-${sendCount}`);
      }
      return baseImpl ? baseImpl(cmd, args) : null;
    });

    await sendChannelMessage('ownroom', 'hello chat', {
      userId: viewer.userId,
      username: viewer.username,
      displayName: viewer.displayName,
    });

    const revBeforeEmpty = useChatConnectionStore.getState().revision;
    const chRevBeforeEmpty = useChatConnectionStore.getState().revisionByChannel['ownroom'] ?? 0;
    ws.onmessage?.({
      data: JSON.stringify({
        channel: 'ownroom',
        provider: 'twitch',
        id: 'srv-own-1',
        user_id: viewer.userId,
        username: viewer.username,
        display_name: viewer.displayName,
        content: 'hello chat',
        color: '#9147ff',
        badges: [{ name: 'subscriber', version: '12' }],
        tags: { id: 'srv-own-1', 'user-id': viewer.userId },
        timestamp: String(Date.now()),
        segments: [{ type: 'text', content: 'hello chat' }],
      }),
    });

    await vi.advanceTimersByTimeAsync(20);
    expect(useChatConnectionStore.getState().revision).toBeGreaterThan(revBeforeEmpty);
    expect(useChatConnectionStore.getState().revisionByChannel['ownroom'] ?? 0).toBeGreaterThan(chRevBeforeEmpty);
    const rowsAfterFirst = useChatConnectionStore.getState().channels.get('ownroom')?.messages ?? [];
    expect((rowsAfterFirst[0] as { badges?: Array<{ name: string }> }).badges).toEqual([
      { name: 'subscriber', version: '12' },
    ]);

    await sendChannelMessage('ownroom', 'second hello', {
      userId: viewer.userId,
      username: viewer.username,
      displayName: viewer.displayName,
    });

    ws.onmessage?.({ data: chatFrame('ownroom', 'other-warm-up', 'busy chat', '888', 'other') });
    await vi.advanceTimersByTimeAsync(300);
    ws.onmessage?.({ data: chatFrame('ownroom', 'other-batched-1', 'waiting in batch', '888', 'other') });
    expect(
      (useChatConnectionStore.getState().channels.get('ownroom')?.messages ?? []).some(
        (m) => typeof m !== 'string' && m.id === 'other-batched-1',
      ),
    ).toBe(false);

    const revBeforeActive = useChatConnectionStore.getState().revision;
    const chRevBeforeActive = useChatConnectionStore.getState().revisionByChannel['ownroom'] ?? 0;
    ws.onmessage?.({
      data: JSON.stringify({
        channel: 'ownroom',
        provider: 'twitch',
        id: 'srv-own-2',
        user_id: viewer.userId,
        username: viewer.username,
        display_name: viewer.displayName,
        content: 'second hello',
        color: '#9147ff',
        badges: [{ name: 'vip', version: '1' }],
        tags: { id: 'srv-own-2', 'user-id': viewer.userId },
        timestamp: String(Date.now()),
        segments: [{ type: 'text', content: 'second hello' }],
      }),
    });

    await vi.advanceTimersByTimeAsync(20);
    expect(useChatConnectionStore.getState().revision).toBeGreaterThan(revBeforeActive);
    expect(useChatConnectionStore.getState().revisionByChannel['ownroom'] ?? 0).toBeGreaterThan(chRevBeforeActive);
    const rowsAfterSecond = useChatConnectionStore.getState().channels.get('ownroom')?.messages ?? [];
    const upgradedSecond = rowsAfterSecond.find((m) => typeof m !== 'string' && m.id === 'srv-own-2') as
      | { badges?: Array<{ name: string }> }
      | undefined;
    expect(upgradedSecond?.badges).toEqual([{ name: 'vip', version: '1' }]);
    expect(rowsAfterSecond.some((m) => typeof m !== 'string' && m.id === 'other-batched-1')).toBe(true);
  });

  it('disarms pending batch timers cleanly when releasing the last channel', async () => {
    const ws = await openRoom('leaveroom');
    const { releaseChannel, useChatConnectionStore } = await import('./chatConnectionStore');
    setBatchDuration(1000);

    ws.onmessage?.({ data: chatFrame('leaveroom', 'm-stale', 'should clear') });
    await releaseChannel('leaveroom');

    expect(useChatConnectionStore.getState().channels.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    const revAfterRelease = useChatConnectionStore.getState().revision;
    await vi.advanceTimersByTimeAsync(2000);
    expect(useChatConnectionStore.getState().revision).toBe(revAfterRelease);
  });

  it('keeps per-channel batching isolated so a bursting background room does not stall a quiet active room (SN-637)', async () => {
    const ws = await openRoom('busyroom');
    await openRoom('quietroom');
    const { useChatConnectionStore } = await import('./chatConnectionStore');
    setBatchDuration(600);

    // Burst two rows into busyroom so its batch timer arms for 600ms.
    ws.onmessage?.({ data: chatFrame('busyroom', 'b0', 'warm') });
    await vi.advanceTimersByTimeAsync(260);
    ws.onmessage?.({ data: chatFrame('busyroom', 'b1', 'burst1') });
    ws.onmessage?.({ data: chatFrame('busyroom', 'b2', 'burst2') });
    expect(useChatConnectionStore.getState().channels.get('busyroom')?.messages ?? []).toHaveLength(1);

    // First message into quietroom must disarm the background batch delay and flush
    // on the normal latency cap rather than waiting 600ms.
    ws.onmessage?.({ data: chatFrame('quietroom', 'q1', 'hello quiet') });
    await vi.advanceTimersByTimeAsync(260);
    const quietIds = (useChatConnectionStore.getState().channels.get('quietroom')?.messages ?? []).map(
      (m) => (m as { id: string }).id,
    );
    expect(quietIds).toEqual(['q1']);
  });
});
