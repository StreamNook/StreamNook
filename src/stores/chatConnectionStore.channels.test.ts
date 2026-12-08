import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Each channel in a chat window connects on its own. These drive the real store
// with the Tauri calls and the socket faked, and check that one platform's
// failed connect never costs the window its socket or the other channels.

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

type Answer = (args: Record<string, unknown> | undefined) => unknown;
let answers: Record<string, Answer> = {};

function calls(command: string) {
  return invokeMock.mock.calls.filter((c) => c[0] === command);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  FakeSocket.opened = [];
  // Kick panes seed from scrollback on open.
  answers = { kick_chat_history: () => [] };
  invokeMock.mockReset();
  invokeMock.mockImplementation(async (command: string, args?: Record<string, unknown>) => {
    const answer = answers[command];
    return answer ? answer(args) : undefined;
  });
});

afterEach(async () => {
  const { useChatConnectionStore, releaseChannel } = await import('./chatConnectionStore');
  for (const slice of Array.from(useChatConnectionStore.getState().channels.values())) {
    for (let i = 0; i < slice.refCount; i += 1) {
      await releaseChannel(slice.channel.includes(':') ? slice.channel.split(':')[1] : slice.channel, slice.provider);
    }
  }
  // A non-Twitch source's last release tears down after a grace period; run it
  // out so the next test starts with no channels.
  await vi.advanceTimersByTimeAsync(20_000);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Await `p` while the fake clock runs, since the socket opens on a timer. */
async function withClock<T>(p: Promise<T>): Promise<T> {
  await settle();
  return p;
}

async function settle() {
  // Let the connect's awaits and the fake socket's open run.
  for (let i = 0; i < 10; i += 1) await vi.advanceTimersByTimeAsync(10);
}

describe('each chat channel connects on its own', () => {
  it('uses Twitch slow-mode results to guard only that account in that room', async () => {
    answers.chat_bridge_port = answers.start_chat = () => 4242;
    answers.send_chat_message = () => ({ message_id: 'posted', is_sent: true, drop_reason: null, slow_mode_wait_ms: 3000 });
    const { acquireChannel, sendChannelMessage } = await import('./chatConnectionStore');
    await withClock(acquireChannel('slowroom', '42'));
    await withClock(acquireChannel('nextroom', '43'));
    const viewer = { userId: '123', username: 'viewer', displayName: 'Viewer' };
    const alt = { userId: '456', login: 'alternate', displayName: 'Alternate' };
    const send = (room: string, sender?: typeof alt) => sendChannelMessage(room, 'guess', viewer, undefined, sender);

    expect((await send('slowroom'))?.is_sent).toBe(true);
    expect(await send('slowroom')).toMatchObject({ is_sent: false, slow_mode_wait_ms: 3000 });
    expect(calls('send_chat_message')).toHaveLength(1);
    expect(calls('build_own_chat_message')).toHaveLength(1);
    expect((await send('nextroom'))?.is_sent).toBe(true);
    answers.send_chat_message = () => ({ message_id: null, is_sent: false, drop_reason: 'Slow mode', slow_mode_wait_ms: 5000 });
    expect((await send('slowroom', alt))?.slow_mode_wait_ms).toBe(5000);
    expect(calls('send_chat_message')).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(3000);
    answers.send_chat_message = () => ({ message_id: 'posted', is_sent: true, drop_reason: null, slow_mode_wait_ms: 0 });
    expect((await send('slowroom'))?.is_sent).toBe(true);
    expect(await send('slowroom', alt)).toMatchObject({ is_sent: false, slow_mode_wait_ms: 2000 });
    expect(calls('send_chat_message')).toHaveLength(4);
  });

  it('an offline YouTube channel opened first still gives the window its socket', async () => {
    answers.chat_bridge_port = () => 4242;
    answers.provider_chat_connect = (a) =>
      a?.provider === 'youtube' ? Promise.reject(new Error("'x' isn't live right now")) : Promise.resolve(4242);
    answers.start_chat = () => 4242;
    answers.join_chat_channel = () => undefined;
    const { acquireChannel, useChatConnectionStore } = await import('./chatConnectionStore');

    await withClock(acquireChannel('UCoffline', null, 'youtube'));
    expect(FakeSocket.opened.map((s) => s.url)).toEqual(['ws://localhost:4242']);

    await withClock(acquireChannel('xqc', '71092938', 'twitch'));
    const channels = useChatConnectionStore.getState().channels;
    expect(channels.get('xqc')?.isConnected).toBe(true);
    const youtube = Array.from(channels.values()).find((s) => s.provider === 'youtube');
    expect(youtube?.isConnected).toBe(false);
    expect(youtube?.error).toMatch(/isn't live/);
    // One socket for the window, whatever the YouTube channel did.
    expect(FakeSocket.opened).toHaveLength(1);
  });

  it('a Twitch start that fails still opens the socket for the others', async () => {
    answers.start_chat = () => Promise.reject(new Error('IRC connect failed'));
    answers.chat_bridge_port = () => 5151;
    answers.provider_chat_connect = () => 5151;
    const { acquireChannel, useChatConnectionStore } = await import('./chatConnectionStore');

    await withClock(acquireChannel('xqc', '71092938', 'twitch'));
    expect(FakeSocket.opened.map((s) => s.url)).toEqual(['ws://localhost:5151']);
    expect(useChatConnectionStore.getState().channels.get('xqc')?.error).toMatch(/IRC connect failed/);

    await withClock(acquireChannel('xqc', null, 'kick'));
    const kick = Array.from(useChatConnectionStore.getState().channels.values()).find((s) => s.provider === 'kick');
    expect(kick?.isConnected).toBe(true);
  });

  it('a failed channel retries alone, and stops once released', async () => {
    let tries = 0;
    answers.chat_bridge_port = () => 4242;
    answers.provider_chat_connect = () => {
      tries += 1;
      return tries < 3 ? Promise.reject(new Error('not live yet')) : Promise.resolve(4242);
    };
    const { acquireChannel, useChatConnectionStore } = await import('./chatConnectionStore');

    await withClock(acquireChannel('somecreator', null, 'tiktok'));
    expect(tries).toBe(1);

    await vi.advanceTimersByTimeAsync(30_000);
    await settle();
    expect(tries).toBe(2);

    // Backs off: the next try waits twice as long.
    await vi.advanceTimersByTimeAsync(30_000);
    await settle();
    expect(tries).toBe(2);
    await vi.advanceTimersByTimeAsync(30_000);
    await settle();
    expect(tries).toBe(3);

    const tiktok = Array.from(useChatConnectionStore.getState().channels.values()).find((s) => s.provider === 'tiktok');
    expect(tiktok?.isConnected).toBe(true);

    // Connected: nothing further is scheduled.
    await vi.advanceTimersByTimeAsync(600_000);
    expect(calls('provider_chat_connect')).toHaveLength(3);
  });

  it('a released channel is not retried', async () => {
    answers.chat_bridge_port = () => 4242;
    answers.provider_chat_connect = () => Promise.reject(new Error('not live'));
    const { acquireChannel, releaseChannel } = await import('./chatConnectionStore');

    await withClock(acquireChannel('keepsoffline', null, 'tiktok'));
    await withClock(acquireChannel('xqc', '71092938', 'twitch'));
    await releaseChannel('keepsoffline', 'tiktok');
    await vi.advanceTimersByTimeAsync(600_000);
    expect(calls('provider_chat_connect')).toHaveLength(1);
  });
});

describe('a non-Twitch source released and taken back', () => {
  it('keeps the live connection when re-acquired inside the grace', async () => {
    answers.chat_bridge_port = () => 4242;
    answers.provider_chat_connect = () => 4242;
    const { acquireChannel, releaseChannel, useChatConnectionStore } = await import('./chatConnectionStore');

    await withClock(acquireChannel('UCsomeone', null, 'youtube'));
    await releaseChannel('UCsomeone', 'youtube');
    await vi.advanceTimersByTimeAsync(5_000);
    await withClock(acquireChannel('UCsomeone', null, 'youtube'));
    await vi.advanceTimersByTimeAsync(60_000);

    expect(calls('provider_chat_connect')).toHaveLength(1);
    expect(calls('provider_chat_disconnect')).toHaveLength(0);
    expect(useChatConnectionStore.getState().channels.get('youtube:ucsomeone')?.refCount).toBe(1);
  });

  it('tears down once the grace runs out', async () => {
    answers.chat_bridge_port = () => 4242;
    answers.provider_chat_connect = () => 4242;
    const { acquireChannel, releaseChannel, useChatConnectionStore } = await import('./chatConnectionStore');

    await withClock(acquireChannel('UCsomeone', null, 'youtube'));
    await releaseChannel('UCsomeone', 'youtube');
    expect(calls('provider_chat_disconnect')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(20_000);

    expect(calls('provider_chat_disconnect')).toHaveLength(1);
    expect(useChatConnectionStore.getState().channels.has('youtube:ucsomeone')).toBe(false);
  });
});

describe('several Twitch chats joining at once', () => {
  it("a join waits for the first room's connect, which sweeps the window's claims", async () => {
    let finishStart: (port: number) => void = () => {};
    answers.chat_bridge_port = () => 4242;
    answers.start_chat = () => new Promise<number>((r) => (finishStart = r));
    answers.join_chat_channel = () => undefined;
    const { acquireChannel } = await import('./chatConnectionStore');

    const first = acquireChannel('a', '1', 'twitch');
    const second = acquireChannel('b', '2', 'twitch');
    await settle();
    expect(calls('join_chat_channel')).toHaveLength(0);

    finishStart(4242);
    await withClock(first);
    await withClock(second);
    expect(calls('join_chat_channel').map((c) => c[1])).toEqual([{ channel: 'b' }]);
  });

  it('a room let go while it waited is never joined', async () => {
    let finishStart: (port: number) => void = () => {};
    answers.chat_bridge_port = () => 4242;
    answers.start_chat = () => new Promise<number>((r) => (finishStart = r));
    answers.join_chat_channel = () => undefined;
    answers.leave_chat_channel = () => undefined;
    const { acquireChannel, releaseChannel } = await import('./chatConnectionStore');

    const first = acquireChannel('a', '1', 'twitch');
    const second = acquireChannel('b', '2', 'twitch');
    await settle();
    await releaseChannel('b', 'twitch');
    finishStart(4242);
    await withClock(first);
    await withClock(second);
    expect(calls('join_chat_channel')).toHaveLength(0);
  });

  it('a join waits for a rebuild in flight, which restarts the connection', async () => {
    let finishRebuild: (port: number | null) => void = () => {};
    answers.chat_bridge_port = () => 4242;
    answers.start_chat = () => 4242;
    answers.join_chat_channel = () => undefined;
    answers.rebuild_chat = () => new Promise<number | null>((r) => (finishRebuild = r));
    const { acquireChannel, rebuildTwitchChat } = await import('./chatConnectionStore');

    await withClock(acquireChannel('a', '1', 'twitch'));
    const rebuilding = rebuildTwitchChat('test');
    const second = acquireChannel('b', '2', 'twitch');
    await settle();
    expect(calls('join_chat_channel')).toHaveLength(0);

    finishRebuild(null);
    await withClock(rebuilding);
    await withClock(second);
    expect(calls('join_chat_channel').map((c) => c[1])).toEqual([{ channel: 'b' }]);
  });

  it('a rebuild Rust declines at once never ends the wait for one still running', async () => {
    let finishRebuild: (port: number | null) => void = () => {};
    let asked = 0;
    answers.chat_bridge_port = () => 4242;
    answers.start_chat = () => 4242;
    answers.join_chat_channel = () => undefined;
    answers.rebuild_chat = () => {
      asked += 1;
      return asked === 1 ? new Promise<number | null>((r) => (finishRebuild = r)) : null;
    };
    const { acquireChannel, rebuildTwitchChat } = await import('./chatConnectionStore');

    await withClock(acquireChannel('a', '1', 'twitch'));
    const running = rebuildTwitchChat('watchdog');
    expect(await withClock(rebuildTwitchChat('return'))).toBe(false);
    const second = acquireChannel('b', '2', 'twitch');
    await settle();
    expect(calls('join_chat_channel')).toHaveLength(0);

    finishRebuild(null);
    await withClock(running);
    await withClock(second);
    expect(calls('join_chat_channel').map((c) => c[1])).toEqual([{ channel: 'b' }]);
  });

  it('a rebuild that never answers stops holding joins once its wait has passed', async () => {
    answers.chat_bridge_port = () => 4242;
    answers.start_chat = () => 4242;
    answers.join_chat_channel = () => undefined;
    answers.rebuild_chat = () => new Promise<number | null>(() => {});
    const { acquireChannel, rebuildTwitchChat } = await import('./chatConnectionStore');

    await withClock(acquireChannel('a', '1', 'twitch'));
    void rebuildTwitchChat('lost');
    await vi.advanceTimersByTimeAsync(46_000);
    await withClock(acquireChannel('b', '2', 'twitch'));
    expect(calls('join_chat_channel').map((c) => c[1])).toEqual([{ channel: 'b' }]);
  });

  it('a join waits out a first connect slower than one short round', async () => {
    let finishStart: (port: number) => void = () => {};
    answers.chat_bridge_port = () => 4242;
    answers.start_chat = () => new Promise<number>((r) => (finishStart = r));
    answers.join_chat_channel = () => undefined;
    const { acquireChannel } = await import('./chatConnectionStore');

    const first = acquireChannel('a', '1', 'twitch');
    const second = acquireChannel('b', '2', 'twitch');
    await settle();
    await vi.advanceTimersByTimeAsync(40_000);
    expect(calls('join_chat_channel')).toHaveLength(0);

    finishStart(4242);
    await withClock(first);
    await withClock(second);
    expect(calls('join_chat_channel').map((c) => c[1])).toEqual([{ channel: 'b' }]);
  });
});
