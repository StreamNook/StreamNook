import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isModActionRow } from '../utils/chatEvents';
import { DEFAULT_CHAT_PROFILES, resolveEffectiveChatSettings } from '../utils/chatProfiles';

// IRC says a chatter was timed out but not by whom; a moderator's EventSub
// entry (`room-mod-log`) names who acted and why. The two land in either order
// and are joined for ten seconds. These drive the real store with the socket
// and the Tauri event faked.

const invokeMock = vi.fn();
const handlers: Record<string, (e: { payload: unknown }) => void> = {};
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invokeMock(...a) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, cb: (e: { payload: unknown }) => void) => {
    handlers[name] = cb;
    return () => {};
  }),
  emit: vi.fn(),
}));
const settings = { moderation: { show_mod_messages: true } };
vi.mock('./AppStore', () => ({
  useAppStore: {
    getState: () => ({ settings, currentUser: null, modLogs: [], addModLog: () => {} }),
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
  frame(data: string) {
    this.onmessage?.({ data });
  }
}

const ROOM = 'modroom';

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  FakeSocket.opened = [];
  settings.moderation.show_mod_messages = true;
  invokeMock.mockReset();
  invokeMock.mockImplementation(async (command: string) => {
    if (command === 'start_chat' || command === 'chat_bridge_port') return 4242;
    if (command === 'load_channel_history') return [];
    return undefined;
  });
  const { resetModJoinsForTest } = await import('./chatConnectionStore');
  resetModJoinsForTest();
});

afterEach(async () => {
  const { useChatConnectionStore, releaseChannel } = await import('./chatConnectionStore');
  for (const slice of Array.from(useChatConnectionStore.getState().channels.values())) {
    for (let i = 0; i < slice.refCount; i += 1) {
      await releaseChannel(slice.channel, slice.provider);
    }
  }
  await vi.advanceTimersByTimeAsync(20_000);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function settle() {
  for (let i = 0; i < 10; i += 1) await vi.advanceTimersByTimeAsync(10);
}

async function openRoom() {
  const { acquireChannel } = await import('./chatConnectionStore');
  const opening = acquireChannel(ROOM, '42', 'twitch');
  await settle();
  await opening;
}

function socket(): FakeSocket {
  const s = FakeSocket.opened.at(-1);
  if (!s) throw new Error('no socket opened');
  return s;
}

function clearChat(extra: Record<string, unknown> = { ban_duration: 600 }) {
  socket().frame(
    JSON.stringify({ type: 'CLEARCHAT', channel: ROOM, target_user_id: '7', target_user: 'gus', ...extra }),
  );
}

function modLog(entry: Record<string, unknown>) {
  const handler = handlers['room-mod-log'];
  if (!handler) throw new Error('room-mod-log is not being listened to');
  handler({
    payload: {
      id: `x-${Math.random()}`,
      channel: ROOM,
      action: 'timeout',
      moderator: 'kay_lee',
      target: 'gus',
      target_id: '7',
      line: 'kay_lee timed out gus for 10m',
      quote: 'spoilers',
      reason: 'spoilers',
      message_id: null,
      at_ms: Date.now(),
      liftable: true,
      ...entry,
    },
  });
}

async function slice() {
  const { useChatConnectionStore } = await import('./chatConnectionStore');
  const s = useChatConnectionStore.getState().channels.get(ROOM);
  if (!s) throw new Error('no slice');
  return s;
}

async function systemRows(): Promise<
  { id: string; content: string; segments: unknown[]; tags?: Map<string, string> | Record<string, string> }[]
> {
  const s = await slice();
  return s.messages.filter((m) => typeof m !== 'string' && m.username === 'System');
}

describe('naming the moderator on a timeout', () => {
  it('IRC first: the struck rows and the line gain the name when EventSub lands', async () => {
    await openRoom();
    clearChat();
    const before = await slice();
    const contextsBefore = before.clearedUserContexts;
    const ctxBefore = contextsBefore.get('7')!.context;
    expect(ctxBefore.by).toBeUndefined();
    const [row] = await systemRows();
    expect(row.content).toBe('gus was timed out for 10m.');
    const segmentsBefore = row.segments;

    await vi.advanceTimersByTimeAsync(3_000);
    modLog({});

    const after = await slice();
    expect(after.clearedUserContexts).not.toBe(contextsBefore);
    const ctx = after.clearedUserContexts.get('7')!.context;
    expect(ctx).not.toBe(ctxBefore);
    expect(ctx).toMatchObject({ type: 'timeout', duration: 600, by: 'kay_lee', reason: 'spoilers' });
    const rows = await systemRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(row.id);
    expect(rows[0].content).toBe('kay_lee timed out gus for 10m: spoilers');
    expect(rows[0].segments).not.toBe(segmentsBefore);
    expect(rows[0].segments).toEqual([{ type: 'text', content: 'kay_lee timed out gus for 10m: spoilers' }]);
  });

  it('EventSub first: CLEARCHAT writes the named line and the named context', async () => {
    await openRoom();
    modLog({});
    await vi.advanceTimersByTimeAsync(2_000);
    clearChat();

    const ctx = (await slice()).clearedUserContexts.get('7')!.context;
    expect(ctx).toMatchObject({ type: 'timeout', by: 'kay_lee', reason: 'spoilers' });
    const rows = await systemRows();
    expect(rows.map((r) => r.content)).toEqual(['kay_lee timed out gus for 10m: spoilers']);
  });

  it('a ban without a reason names only the moderator', async () => {
    await openRoom();
    modLog({ action: 'ban', line: 'kay_lee banned gus', reason: null, quote: null });
    clearChat({});
    const ctx = (await slice()).clearedUserContexts.get('7')!.context;
    expect(ctx.type).toBe('ban');
    expect(ctx.by).toBe('kay_lee');
    expect(ctx.reason).toBeUndefined();
    expect((await systemRows()).map((r) => r.content)).toEqual(['kay_lee banned gus']);
  });

  it('a waiting EventSub entry expires after ten seconds', async () => {
    await openRoom();
    modLog({});
    await vi.advanceTimersByTimeAsync(11_000);
    clearChat();
    expect((await slice()).clearedUserContexts.get('7')!.context.by).toBeUndefined();
    expect((await systemRows()).map((r) => r.content)).toEqual(['gus was timed out for 10m.']);
  });

  it('an IRC action stops waiting after ten seconds', async () => {
    await openRoom();
    clearChat();
    await vi.advanceTimersByTimeAsync(11_000);
    modLog({});
    expect((await slice()).clearedUserContexts.get('7')!.context.by).toBeUndefined();
    expect((await systemRows()).map((r) => r.content)).toEqual(['gus was timed out for 10m.']);
  });

  it('a timeout entry never names a ban', async () => {
    await openRoom();
    modLog({});
    clearChat({});
    expect((await slice()).clearedUserContexts.get('7')!.context.by).toBeUndefined();
  });

  it('names the struck rows and retains tagged mod-action rows even when show_mod_messages is off', async () => {
    settings.moderation.show_mod_messages = false;
    await openRoom();
    clearChat();
    modLog({});
    expect((await slice()).clearedUserContexts.get('7')!.context.by).toBe('kay_lee');
    const rows = await systemRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].content).toContain('kay_lee');
    expect(rows[0].tags instanceof Map).toBe(true);
    expect(isModActionRow(rows[0])).toBe(true);

    const hiddenEffective = resolveEffectiveChatSettings({ show_mod_messages: false }, null);
    const moddingProfile = DEFAULT_CHAT_PROFILES.find((p) => p.id === 'modding')!;
    const moddingEffective = resolveEffectiveChatSettings(
      { show_mod_messages: false },
      moddingProfile,
    );
    const isHidden = (eff: typeof hiddenEffective, row: (typeof rows)[number]) =>
      !eff.showModMessages && isModActionRow(row);
    expect(isHidden(hiddenEffective, rows[0])).toBe(true);
    expect(isHidden(moddingEffective, rows[0])).toBe(false);
  });
});

describe('rows only EventSub reports', () => {
  it('a warning gets its own line; a mode change does not (NOTICE writes that one)', async () => {
    await openRoom();
    modLog({ action: 'warn', line: 'kay_lee warned gus', reason: 'be nice', liftable: false });
    modLog({ action: 'slow', line: 'kay_lee turned on slow mode (30s)', reason: null, target_id: null });
    expect((await systemRows()).map((r) => r.content)).toEqual(['kay_lee warned gus: be nice']);
  });

  it('stores EventSub-only mod rows tagged with sn-mod-action even when show_mod_messages is off', async () => {
    settings.moderation.show_mod_messages = false;
    await openRoom();
    modLog({ action: 'unban', line: 'kay_lee unbanned gus', reason: null, liftable: false });
    const rows = await systemRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].content).toBe('kay_lee unbanned gus');
    expect(rows[0].tags instanceof Map).toBe(true);
    expect(isModActionRow(rows[0])).toBe(true);
  });

  it('a delete names the line CLEARMSG wrote instead of adding one', async () => {
    await openRoom();
    socket().frame(
      JSON.stringify({ type: 'CLEARMSG', channel: ROOM, target_msg_id: 'm-1', login: 'gus', message: 'the boss dies' }),
    );
    modLog({ action: 'delete', line: 'kay_lee deleted a message from gus', reason: null, message_id: 'm-1' });
    expect((await systemRows()).map((r) => r.content)).toEqual(['kay_lee deleted a message from gus']);
  });
});

describe('replaceSystemMessage', () => {
  it('rewords the row with a new segments array', async () => {
    const { injectSystemMessage, replaceSystemMessage } = await import('./chatConnectionStore');
    await openRoom();
    const id = injectSystemMessage(ROOM, 'before');
    const before = (await systemRows())[0];
    expect(replaceSystemMessage(ROOM, id, 'after')).toBe(true);
    const after = (await systemRows())[0];
    expect(after.content).toBe('after');
    expect(after).not.toBe(before);
    expect(after.segments).not.toBe(before.segments);
    expect(replaceSystemMessage(ROOM, 'missing', 'x')).toBe(false);
  });
});

describe('applyClearedContextsToRows (SN-878)', () => {
  it('marks deferred/backfilled rows older than clearedAtMs and skips rows newer than clearedAtMs', async () => {
    const { applyClearedContextsToRows, pruneDeletedMarks } = await import('./chatConnectionStore');
    const clearedAt = 1_700_000_050_000;
    const before = new Map([
      [
        '7',
        {
          context: { type: 'timeout' as const, duration: 600, username: 'gus' },
          affectedMessageIds: new Set(['m-live']),
          clearedAtMs: clearedAt,
        },
      ],
    ]);
    const rows = [
      { id: 'm-old', user_id: '7', timestamp: String(clearedAt - 5000) },
      { id: 'm-new', user_id: '7', timestamp: String(clearedAt + 5000) },
      { id: 'm-other', user_id: '9', timestamp: String(clearedAt - 1000) },
    ];
    const after = applyClearedContextsToRows(before, rows);
    expect(after).not.toBe(before);
    expect([...after.get('7')!.affectedMessageIds].sort()).toEqual(['m-live', 'm-old']);

    const marks = new Set(Array.from({ length: 850 }, (_, i) => `d-${i}`));
    const kept = pruneDeletedMarks(marks, [], 800);
    expect(kept.size).toBe(800);
    expect(kept.has('d-849')).toBe(true);
    expect(kept.has('d-49')).toBe(false);
  });
});

describe('ban, timeout, and clear notices in chat (SN-770)', () => {
  it('recovers the chatter display name from chat history when CLEARCHAT carries only a user id', async () => {
    await openRoom();
    const s = await slice();
    s.messages.push({
      id: 'm-prev',
      user_id: '99',
      username: 'spambot99',
      display_name: 'SpamBot99',
      content: 'free coins',
      segments: [{ type: 'text', content: 'free coins' }],
    } as never);

    socket().frame(
      JSON.stringify({ type: 'CLEARCHAT', channel: ROOM, target_user_id: '99', ban_duration: 120 }),
    );

    const rows = await systemRows();
    expect(rows.map((r) => r.content)).toEqual(['SpamBot99 was timed out for 2m.']);
    expect(isModActionRow(rows[0])).toBe(true);
    expect((await slice()).clearedUserContexts.get('99')!.context.username).toBe('SpamBot99');
  });

  it('writes ban, YouTube removal, full-clear, and deletion notices tagged as mod actions', async () => {
    await openRoom();
    socket().frame(JSON.stringify({ type: 'CLEARCHAT', channel: ROOM, target_user_id: '11', target_user: 'troll' }));
    socket().frame(
      JSON.stringify({ type: 'CLEARCHAT', channel: ROOM, provider: 'youtube', target_user_id: '12', target_user: 'ytuser' }),
    );
    socket().frame(JSON.stringify({ type: 'CLEARCHAT', channel: ROOM }));
    socket().frame(
      JSON.stringify({ type: 'CLEARMSG', channel: ROOM, target_msg_id: 'm-2', login: 'gus', reason: 'links' }),
    );

    const rows = await systemRows();
    expect(rows.map((r) => r.content)).toEqual([
      'troll was banned.',
      "ytuser's messages were removed.",
      'Chat was cleared by a moderator.',
      "gus's message was deleted (links).",
    ]);
    expect(rows.every((r) => isModActionRow(r))).toBe(true);
  });

  it('falls back to a neutral unnamed user when neither CLEARCHAT nor history has a name', async () => {
    await openRoom();
    socket().frame(JSON.stringify({ type: 'CLEARCHAT', channel: ROOM, target_user_id: '404' }));
    expect((await systemRows()).map((r) => r.content)).toEqual(['A user was banned.']);
  });
});
