import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { droppedOutcome, heldOutcome, sentOutcome, slowedOutcome, unconfirmedOutcome } from '../test/fixtures/sendOutcome';

// A line Twitch refused comes back to the user in the room it was sent to,
// and a line Twitch may have posted waits for its echo instead of coming back.
// These drive the real store with the Tauri calls and the socket faked.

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
  username?: string;
  own_optimistic?: boolean;
  own_send?: { state: string; reason?: string; text: string; putOnly?: boolean };
};
let answers: Record<string, Answer> = {};
const viewer = { userId: '123', username: 'viewer', displayName: 'Viewer' };

function calls(command: string) {
  return invokeMock.mock.calls.filter((c) => c[0] === command);
}

async function settle() {
  for (let i = 0; i < 10; i += 1) await vi.advanceTimersByTimeAsync(10);
}

async function openRooms(...rooms: string[]) {
  const { acquireChannel } = await import('./chatConnectionStore');
  for (const [i, room] of rooms.entries()) {
    const p = acquireChannel(room, String(40 + i));
    await settle();
    await p;
  }
}

function frame(payload: unknown) {
  FakeSocket.opened[0].onmessage?.({ data: JSON.stringify(payload) });
}

/** The row id the store gave its `n`th send. */
function localIdOf(n: number): string {
  return String((calls('send_chat_message')[n][1] as { localId?: string }).localId);
}

function refusedFrame(channel: string, localId: string, code: string, reason: string, extra: Record<string, unknown> = {}) {
  frame({ type: 'OWN_LINE_REFUSED', channel, local_id: localId, kind: 'refused', code, reason, text: '', reply_parent_id: null, ...extra });
}

async function rows(room: string) {
  const { useChatConnectionStore } = await import('./chatConnectionStore');
  return (useChatConnectionStore.getState().channels.get(room)?.messages ?? []) as Row[];
}

async function ownRows(room: string) {
  return (await rows(room)).filter((m) => m && typeof m === 'object' && m.own_optimistic);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  FakeSocket.opened = [];
  answers = {
    chat_bridge_port: () => 4242,
    start_chat: () => 4242,
    build_own_chat_message: (a) => ({
      id: a?.message?.local_id,
      content: a?.message?.text,
      user_id: a?.message?.sender_id,
      username: a?.message?.sender_login,
      display_name: a?.message?.sender_display_name,
      timestamp: String(Date.now()),
      badges: [],
      tags: {},
    }),
    send_chat_message: () => sentOutcome(),
  };
  invokeMock.mockReset();
  invokeMock.mockImplementation(async (command: string, args?: Record<string, unknown>) => {
    const answer = answers[command];
    return answer ? answer(args) : undefined;
  });
});

afterEach(async () => {
  const { useChatConnectionStore, releaseChannel, setOwnLineParker } = await import('./chatConnectionStore');
  setOwnLineParker(null);
  for (const slice of Array.from(useChatConnectionStore.getState().channels.values())) {
    for (let i = 0; i < slice.refCount; i += 1) await releaseChannel(slice.channel, slice.provider);
  }
  await vi.advanceTimersByTimeAsync(20_000);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a refused line', () => {
  it('a refused frame hands back only the row it names, and the NOTICE says why in that room only', async () => {
    const { sendChannelMessage, subscribeOwnLines } = await import('./chatConnectionStore');
    await openRooms('rooma', 'roomb');
    const handed: string[] = [];
    const off = subscribeOwnLines({
      refused: (line) => {
        handed.push(`${line.key}:${line.text}:${line.reason}`);
        return 'restored';
      },
      put: () => false,
    });
    try {
      await sendChannelMessage('rooma', 'first a', viewer);
      await sendChannelMessage('rooma', 'hello a', viewer);
      await sendChannelMessage('roomb', 'hello b', viewer);
      const [first] = await ownRows('rooma');
      expect(localIdOf(0)).toBe(first.id);
      refusedFrame('rooma', localIdOf(0), 'msg_ratelimit', 'you are sending messages too quickly');
      frame({ type: 'NOTICE', channel: 'rooma', msg_id: 'msg_ratelimit', message: 'Your message was not sent because you are sending messages too quickly.' });

      expect(handed).toEqual(['rooma:first a:you are sending messages too quickly']);
      expect((await ownRows('rooma')).map((m) => m.content)).toEqual(['hello a']);
      expect((await ownRows('roomb')).map((m) => m.content)).toEqual(['hello b']);
      const said = (room: string) => rows(room).then((r) => r.filter((m) => m?.username === 'System').map((m) => m.content));
      expect(await said('rooma')).toEqual(['Your message was not sent because you are sending messages too quickly.']);
      expect(await said('roomb')).toEqual([]);
    } finally {
      off();
    }
  });

  it('a slow-mode refusal starts the countdown again from the wait Rust sends', async () => {
    const { sendChannelMessage } = await import('./chatConnectionStore');
    const { slowModeDeadline, useChatSlowModeStore } = await import('./chatSlowModeStore');
    await openRooms('slowa');
    await sendChannelMessage('slowa', 'too soon', viewer);
    refusedFrame('slowa', localIdOf(0), 'msg_slowmode', 'slow mode is on', { slow_mode_wait_ms: 7000 });
    const left = slowModeDeadline(useChatSlowModeStore.getState().deadlines, 'slowa', '123') - Date.now();
    expect(left).toBe(7000);
    const [row] = await ownRows('slowa');
    expect(row.own_send).toMatchObject({ state: 'refused', reason: 'slow mode is on', text: 'too soon' });
  });

  it('a NOTICE alone never touches an own row, and a frame for a row this window does not hold does nothing', async () => {
    const { sendChannelMessage, subscribeOwnLines } = await import('./chatConnectionStore');
    await openRooms('noguess');
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      await sendChannelMessage('noguess', 'still mine', viewer);
      frame({ type: 'NOTICE', channel: 'noguess', msg_id: 'msg_ratelimit', message: 'You are sending messages too quickly.' });
      refusedFrame('noguess', 'local-held-by-another-window', 'msg_ratelimit', 'you are sending messages too quickly');
      expect(refused).not.toHaveBeenCalled();
      const [row] = await ownRows('noguess');
      expect(row.own_send).toBeUndefined();
      expect(row.id).toBe(localIdOf(0));
    } finally {
      off();
    }
  });

  it('a Helix drop goes back into an empty chat box, and the send reads as not sent', async () => {
    const { sendChannelMessage, subscribeOwnLines, throwIfLineRefused, OwnLineRefusedError } = await import('./chatConnectionStore');
    await openRooms('dropa');
    answers.send_chat_message = () => droppedOutcome('Your message could not be sent.');
    const box = { text: '' };
    const off = subscribeOwnLines({
      refused: (line) => {
        if (line.key !== 'dropa' || box.text) return box.text ? 'kept' : null;
        box.text = line.text;
        return 'restored';
      },
      put: () => false,
    });
    try {
      const outcome = await sendChannelMessage('dropa', 'my words', viewer);
      expect(box.text).toBe('my words');
      expect(await ownRows('dropa')).toHaveLength(0);
      expect(() => throwIfLineRefused(outcome)).toThrow(OwnLineRefusedError);
    } finally {
      off();
    }
  });

  it('with words already in the box, the row stays as Not sent and Resend sends it again', async () => {
    const { sendChannelMessage, subscribeOwnLines, resendOwnLine } = await import('./chatConnectionStore');
    await openRooms('keepa');
    answers.send_chat_message = () => droppedOutcome();
    const off = subscribeOwnLines({ refused: () => 'kept', put: () => false });
    try {
      await sendChannelMessage('keepa', 'first try', viewer);
      const [row] = await ownRows('keepa');
      expect(row.own_send).toMatchObject({ state: 'refused', reason: 'Twitch refused it', text: 'first try' });

      answers.send_chat_message = () => sentOutcome('real-1');
      await resendOwnLine('keepa', row.id);
      expect(calls('send_chat_message')).toHaveLength(2);
      expect(calls('send_chat_message')[1][1]).toMatchObject({ message: 'first try', targetChannel: 'keepa' });
      const after = await ownRows('keepa');
      expect(after.map((m) => [m.id, m.own_send])).toEqual([['real-1', undefined]]);
    } finally {
      off();
    }
  });

  it('a send that fails outright leaves a Not sent row with its reason, and Resend sends it again', async () => {
    const { sendChannelMessage, subscribeOwnLines, resendOwnLine, OwnLineRefusedError } = await import('./chatConnectionStore');
    await openRooms('failsa');
    answers.send_chat_message = () => {
      throw new Error('the network dropped');
    };
    const off = subscribeOwnLines({ refused: () => 'kept', put: () => false });
    try {
      await expect(sendChannelMessage('failsa', 'lost words', viewer)).rejects.toBeInstanceOf(OwnLineRefusedError);
      const [row] = await ownRows('failsa');
      expect(row.own_send).toMatchObject({ state: 'refused', reason: 'the network dropped', text: 'lost words' });

      answers.send_chat_message = () => sentOutcome('real-2');
      await resendOwnLine('failsa', row.id);
      expect((await ownRows('failsa')).map((m) => [m.id, m.own_send])).toEqual([['real-2', undefined]]);
    } finally {
      off();
    }
  });

  it('a send that fails outright goes back into an empty box with the reason', async () => {
    const { sendChannelMessage, subscribeOwnLines } = await import('./chatConnectionStore');
    await openRooms('failsb');
    answers.send_chat_message = () => {
      throw 'timed out';
    };
    const handed: string[] = [];
    const off = subscribeOwnLines({
      refused: (line) => {
        handed.push(`${line.text}:${line.reason}`);
        return 'restored';
      },
      put: () => false,
    });
    try {
      await expect(sendChannelMessage('failsb', 'try me', viewer)).rejects.toThrow('timed out');
      expect(handed).toEqual(['try me:timed out']);
      expect(await ownRows('failsb')).toHaveLength(0);
    } finally {
      off();
    }
  });

  it('a refused line goes back as the typed words, without the duplicate-bypass tail', async () => {
    const { sendChannelMessage, subscribeOwnLines, typedTextOf } = await import('./chatConnectionStore');
    const { DUPLICATE_BYPASS_SUFFIX } = await import('../utils/sentContent');
    await openRooms('tail');
    answers.send_chat_message = () => droppedOutcome();
    const handed: string[] = [];
    const off = subscribeOwnLines({
      refused: (line) => {
        handed.push(line.text);
        return 'kept';
      },
      put: () => false,
    });
    try {
      await sendChannelMessage('tail', `same again${DUPLICATE_BYPASS_SUFFIX}`, viewer);
      expect(handed).toEqual(['same again']);
      expect(typedTextOf('plain')).toBe('plain');
    } finally {
      off();
    }
  });

  it('a Resend that meets a slow-mode wait hands the line back instead of losing it', async () => {
    const { sendChannelMessage, subscribeOwnLines, resendOwnLine } = await import('./chatConnectionStore');
    await openRooms('slowre');
    answers.send_chat_message = () => droppedOutcome();
    const off = subscribeOwnLines({ refused: () => 'kept', put: () => false });
    try {
      await sendChannelMessage('slowre', 'wait for it', viewer);
      const [row] = await ownRows('slowre');
      off();
      answers.send_chat_message = () => slowedOutcome(4000);
      const handed: string[] = [];
      const again = subscribeOwnLines({
        refused: (line) => {
          handed.push(`${line.text}:${line.reason}`);
          return 'restored';
        },
        put: () => false,
      });
      try {
        await resendOwnLine('slowre', row.id);
      } finally {
        again();
      }
      expect(handed).toEqual(['wait for it:slow mode is on, send again in 4s']);
    } finally {
      off();
    }
  });

  it.each([0, 30_000])('a Resend Twitch posts with a %i ms wait before the next line stays posted', async (waitMs) => {
    const { sendChannelMessage, subscribeOwnLines, resendOwnLine } = await import('./chatConnectionStore');
    const room = `posted${waitMs}`;
    await openRooms(room);
    answers.send_chat_message = () => droppedOutcome();
    const handed: string[] = [];
    const off = subscribeOwnLines({
      refused: (line) => {
        handed.push(`${line.text}:${line.reason}`);
        return 'kept';
      },
      put: () => false,
    });
    try {
      await sendChannelMessage(room, 'second chance', viewer);
      const [row] = await ownRows(room);
      handed.length = 0;
      answers.send_chat_message = () => sentOutcome('posted-1', waitMs);
      await resendOwnLine(room, row.id);
      expect((await ownRows(room)).map((m) => [m.id, m.own_send])).toEqual([['posted-1', undefined]]);
      expect(handed).toEqual([]);
      expect((await rows(room)).filter((m) => m?.username === 'System')).toEqual([]);
    } finally {
      off();
    }
  });

  it('a refusal NOTICE never lands on a line still waiting on Twitch', async () => {
    const { sendChannelMessage, subscribeOwnLines } = await import('./chatConnectionStore');
    await openRooms('waiting');
    answers.send_chat_message = () => unconfirmedOutcome();
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      await sendChannelMessage('waiting', 'maybe posted', viewer);
      frame({ type: 'NOTICE', channel: 'waiting', msg_id: 'msg_ratelimit', message: 'You are sending messages too quickly.' });
      expect(refused).not.toHaveBeenCalled();
      expect((await ownRows('waiting'))[0]?.own_send?.state).toBe('sending');
    } finally {
      off();
    }
  });

  it('an accepted frame stamps the real id on its row only, and the echo then upgrades it in place', async () => {
    const { sendChannelMessage } = await import('./chatConnectionStore');
    await openRooms('stamp');
    await sendChannelMessage('stamp', 'first', viewer);
    await sendChannelMessage('stamp', 'second', viewer);
    frame({ type: 'OWN_LINE_ACCEPTED', channel: 'stamp', local_id: localIdOf(1), message_id: 'real-2', approved: false });
    expect((await ownRows('stamp')).map((m) => [m.content, m.id])).toEqual([
      ['first', localIdOf(0)],
      ['second', 'real-2'],
    ]);
    frame({ id: 'real-2', channel: 'stamp', user_id: '123', username: 'viewer', display_name: 'Viewer', content: 'second', timestamp: String(Date.now()), badges: [], tags: {} });
    expect((await rows('stamp')).filter((m) => m?.content === 'second')).toHaveLength(1);
  });

  it('an unconfirmed frame marks its row May not have posted at once and hands nothing back', async () => {
    const { sendChannelMessage, subscribeOwnLines } = await import('./chatConnectionStore');
    await openRooms('unsure');
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      await sendChannelMessage('unsure', 'one', viewer);
      await sendChannelMessage('unsure', 'two', viewer);
      frame({ type: 'OWN_LINE_UNCONFIRMED', channel: 'unsure', local_id: localIdOf(0) });
      expect((await ownRows('unsure')).map((m) => [m.content, m.own_send?.state])).toEqual([
        ['one', 'unconfirmed'],
        ['two', undefined],
      ]);
      expect(refused).not.toHaveBeenCalled();
    } finally {
      off();
    }
  });

  it('a line sent while the room is not connected goes back to an empty box with the reason', async () => {
    const { sendChannelMessage, subscribeOwnLines, useChatConnectionStore } = await import('./chatConnectionStore');
    await openRooms('offline1');
    useChatConnectionStore.getState().channels.get('offline1')!.isConnected = false;
    const handed: string[] = [];
    const off = subscribeOwnLines({
      refused: (line) => {
        handed.push(`${line.text}:${line.reason}`);
        return 'restored';
      },
      put: () => false,
    });
    try {
      expect(await sendChannelMessage('offline1', 'are you there', viewer)).toBeNull();
      expect(handed).toEqual(['are you there:chat is not connected']);
      expect(await ownRows('offline1')).toHaveLength(0);
    } finally {
      off();
    }
  });

  it('a line sent while the room is not connected stays as a Not sent row when the box has new words', async () => {
    const { sendChannelMessage, subscribeOwnLines, putOwnLineInBox, useChatConnectionStore } = await import('./chatConnectionStore');
    await openRooms('offline2');
    useChatConnectionStore.getState().channels.get('offline2')!.isConnected = false;
    const put = vi.fn(() => true);
    const off = subscribeOwnLines({ refused: () => 'kept', put });
    try {
      expect(await sendChannelMessage('offline2', 'older words', viewer)).toBeNull();
      const [row] = await ownRows('offline2');
      expect(row.own_send).toMatchObject({ state: 'refused', reason: 'chat is not connected', text: 'older words' });
      expect(putOwnLineInBox('offline2', row.id)).toBe(true);
      expect(put).toHaveBeenCalledWith(expect.objectContaining({ text: 'older words' }));
      expect(await ownRows('offline2')).toHaveLength(0);
    } finally {
      off();
    }
  });

  it('a line another account wrote while the room was not connected resends from that account', async () => {
    const { sendChannelMessage, subscribeOwnLines, resendOwnLine, useChatConnectionStore } = await import('./chatConnectionStore');
    await openRooms('offline3');
    const slice = useChatConnectionStore.getState().channels.get('offline3')!;
    slice.isConnected = false;
    const second = { userId: '456', login: 'second', displayName: 'Second' };
    const off = subscribeOwnLines({ refused: () => 'kept', put: () => false });
    try {
      expect(await sendChannelMessage('offline3', 'from my other account', viewer, undefined, second)).toBeNull();
      const [row] = await ownRows('offline3');
      expect(row.own_send).toMatchObject({ state: 'refused', text: 'from my other account' });
      slice.isConnected = true;
      await resendOwnLine('offline3', row.id);
      expect(calls('send_chat_message').at(-1)?.[1]).toMatchObject({
        message: 'from my other account',
        senderId: '456',
        senderAccountId: '456',
      });
    } finally {
      off();
    }
  });

  it('a held frame leaves its line held for review, never handed back, with no Resend', async () => {
    const { sendChannelMessage, subscribeOwnLines, resendOwnLine } = await import('./chatConnectionStore');
    await openRooms('automod');
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      await sendChannelMessage('automod', 'checked by mods', viewer);
      frame({ type: 'OWN_LINE_REFUSED', channel: 'automod', local_id: localIdOf(0), kind: 'held', code: 'msg_rejected', reason: 'held for moderator review', text: 'checked by mods', reply_parent_id: null });
      expect(refused).not.toHaveBeenCalled();
      const [row] = await ownRows('automod');
      expect(row.own_send).toMatchObject({ state: 'held', text: 'checked by mods' });
      await resendOwnLine('automod', row.id);
      expect(calls('send_chat_message')).toHaveLength(1);
    } finally {
      off();
    }
  });

  it('a held frame for the older line never touches the newer one', async () => {
    const { sendChannelMessage, subscribeOwnLines } = await import('./chatConnectionStore');
    await openRooms('automod2');
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      await sendChannelMessage('automod2', 'older line', viewer);
      await sendChannelMessage('automod2', 'newer line', viewer);
      const held = { type: 'OWN_LINE_REFUSED', channel: 'automod2', local_id: localIdOf(0), kind: 'held', code: 'msg_rejected', reason: 'held for moderator review', text: 'older line', reply_parent_id: null };
      frame(held);
      frame(held);
      expect(refused).not.toHaveBeenCalled();
      expect((await ownRows('automod2')).map((m) => [m.content, m.own_send?.state])).toEqual([
        ['older line', 'held'],
        ['newer line', undefined],
      ]);
    } finally {
      off();
    }
  });

  it('a line with words the chat blocks offers Put in box only and never refills the box', async () => {
    const { sendChannelMessage, subscribeOwnLines, resendOwnLine } = await import('./chatConnectionStore');
    await openRooms('mandatory');
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      await sendChannelMessage('mandatory', 'blocked words', viewer);
      refusedFrame('mandatory', localIdOf(0), 'msg_rejected_mandatory', "it has words this chat doesn't allow");
      expect(refused).not.toHaveBeenCalled();
      const [row] = await ownRows('mandatory');
      expect(row.own_send).toMatchObject({ state: 'refused', reason: "it has words this chat doesn't allow", putOnly: true });
      await resendOwnLine('mandatory', row.id);
      expect(calls('send_chat_message')).toHaveLength(1);
    } finally {
      off();
    }
  });

  it('a refusal that overrides an accept reaches the row the accept stamped', async () => {
    const { sendChannelMessage, subscribeOwnLines, useChatConnectionStore } = await import('./chatConnectionStore');
    await openRooms('override');
    const off = subscribeOwnLines({ refused: () => 'kept', put: () => false });
    try {
      await sendChannelMessage('override', 'too fast', viewer);
      await sendChannelMessage('override', 'next one', viewer);
      frame({ type: 'OWN_LINE_ACCEPTED', channel: 'override', local_id: localIdOf(0), message_id: 'real-1', approved: false });
      expect(useChatConnectionStore.getState().channels.get('override')?.pendingUpgradeIds.has('real-1')).toBe(true);
      refusedFrame('override', localIdOf(0), 'msg_ratelimit', 'you are sending messages too quickly', { message_id: 'real-1' });
      expect((await ownRows('override')).map((m) => [m.content, m.id, m.own_send?.state])).toEqual([
        ['too fast', 'real-1', 'refused'],
        ['next one', localIdOf(1), undefined],
      ]);
      expect(useChatConnectionStore.getState().channels.get('override')?.pendingUpgradeIds.has('real-1')).toBe(false);
    } finally {
      off();
    }
  });

  it('an override refusal with an empty box restores the stamped row with its reply target', async () => {
    const { sendChannelMessage, subscribeOwnLines, useChatConnectionStore } = await import('./chatConnectionStore');
    await openRooms('override2');
    const handed: Array<{ text: string; replyTo: string | null; reason: string }> = [];
    const off = subscribeOwnLines({
      refused: (line) => {
        handed.push({ text: line.text, replyTo: line.replyTo, reason: line.reason });
        return 'restored';
      },
      put: () => false,
    });
    try {
      await sendChannelMessage('override2', 'replied too fast', viewer, 'parent-9');
      frame({ type: 'OWN_LINE_ACCEPTED', channel: 'override2', local_id: localIdOf(0), message_id: 'real-2', approved: false });
      refusedFrame('override2', localIdOf(0), 'msg_ratelimit', 'you are sending messages too quickly', { message_id: 'real-2' });
      expect(handed).toEqual([{ text: 'replied too fast', replyTo: 'parent-9', reason: 'you are sending messages too quickly' }]);
      expect(await ownRows('override2')).toHaveLength(0);
      expect(useChatConnectionStore.getState().channels.get('override2')?.pendingUpgradeIds.has('real-2')).toBe(false);
    } finally {
      off();
    }
  });

  it('an accept after May not have posted clears the mark and stamps the id', async () => {
    const { sendChannelMessage } = await import('./chatConnectionStore');
    await openRooms('lateok');
    await sendChannelMessage('lateok', 'did it land', viewer);
    frame({ type: 'OWN_LINE_UNCONFIRMED', channel: 'lateok', local_id: localIdOf(0) });
    frame({ type: 'OWN_LINE_ACCEPTED', channel: 'lateok', local_id: localIdOf(0), message_id: 'real-late', approved: false });
    expect((await ownRows('lateok')).map((m) => [m.id, m.own_send])).toEqual([['real-late', undefined]]);
  });

  it('the old guess and its word list are gone from the store', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('./chatConnectionStore.ts', import.meta.url), 'utf8');
    expect(src).not.toContain('REFUSAL_WORDS');
    expect(src).not.toContain('msg_ratelimit');
    expect(src).not.toMatch(/Date\.now\(\) - 5_000/);
  });

  it('a refused line in a room no box shows is parked as its draft', async () => {
    const { sendChannelMessage, setOwnLineParker } = await import('./chatConnectionStore');
    await openRooms('hidden');
    answers.send_chat_message = () => droppedOutcome();
    const parked: string[] = [];
    setOwnLineParker((line) => {
      parked.push(`${line.key}:${line.text}`);
      return true;
    });
    await sendChannelMessage('hidden', 'later', viewer);
    expect(parked).toEqual(['hidden:later']);
    expect(await ownRows('hidden')).toHaveLength(0);
  });

  it('restoreToComposer false skips composers and parker across stamped async IRC refusal and disconnected hold', async () => {
    const { sendChannelMessage, subscribeOwnLines, setOwnLineParker, useChatConnectionStore } = await import(
      './chatConnectionStore'
    );
    await openRooms('norestore1', 'norestore2');
    const refused = vi.fn(() => 'restored' as const);
    const parker = vi.fn(() => true);
    const off = subscribeOwnLines({ refused, put: () => false });
    setOwnLineParker(parker);
    try {
      await sendChannelMessage('norestore1', 'KEKW', viewer, undefined, undefined, { restoreToComposer: false });
      frame({
        type: 'OWN_LINE_ACCEPTED',
        channel: 'norestore1',
        local_id: localIdOf(0),
        message_id: 'real-moment',
        approved: false,
      });
      refusedFrame('norestore1', localIdOf(0), 'msg_ratelimit', 'you are sending messages too quickly', {
        message_id: 'real-moment',
      });
      expect(refused).not.toHaveBeenCalled();
      expect(parker).not.toHaveBeenCalled();
      const [stampedRow] = await ownRows('norestore1');
      expect(stampedRow.id).toBe('real-moment');
      expect(stampedRow.own_send).toMatchObject({
        state: 'refused',
        reason: 'you are sending messages too quickly',
        text: 'KEKW',
      });

      useChatConnectionStore.getState().channels.get('norestore2')!.isConnected = false;
      expect(
        await sendChannelMessage('norestore2', 'KEKW', viewer, undefined, undefined, { restoreToComposer: false }),
      ).toBeNull();
      expect(refused).not.toHaveBeenCalled();
      expect(parker).not.toHaveBeenCalled();
      const [offlineRow] = await ownRows('norestore2');
      expect(offlineRow.own_send).toMatchObject({
        state: 'refused',
        reason: 'chat is not connected',
        text: 'KEKW',
      });
    } finally {
      off();
    }
  });
});

describe('a line AutoMod holds', () => {
  const echo = (room: string, id: string, content: string) =>
    frame({ id, channel: room, user_id: '123', username: 'viewer', display_name: 'Viewer', content, timestamp: String(Date.now()), badges: [], tags: {} });

  it('a held Helix answer draws the held row, offers no Send again, and hands nothing back', async () => {
    const { sendChannelMessage, subscribeOwnLines, throwIfLineRefused } = await import('./chatConnectionStore');
    await openRooms('heldh');
    answers.send_chat_message = () => heldOutcome();
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      const outcome = await sendChannelMessage('heldh', 'check me', viewer);
      expect(() => throwIfLineRefused(outcome)).not.toThrow();
      const [row] = await ownRows('heldh');
      expect(row.own_send).toMatchObject({ state: 'held', text: 'check me' });
      expect(refused).not.toHaveBeenCalled();
    } finally {
      off();
    }
  });

  it('an approval clears the held mark, and an echo with another id then leaves one row', async () => {
    const { sendChannelMessage } = await import('./chatConnectionStore');
    await openRooms('approve');
    answers.send_chat_message = () => heldOutcome();
    await sendChannelMessage('approve', 'let it through', viewer);
    frame({ type: 'OWN_LINE_ACCEPTED', channel: 'approve', local_id: localIdOf(0), message_id: 'flagged-1', approved: true });
    const [row] = await ownRows('approve');
    expect(row.own_send).toBeUndefined();
    expect(row.id).toBe(localIdOf(0));
    echo('approve', 'echo-other-id', 'let it through');
    expect((await rows('approve')).filter((m) => m?.content === 'let it through').map((m) => m.id)).toEqual(['echo-other-id']);
  });

  it('an echo before the approval leaves one row, and the late approval draws nothing', async () => {
    const { sendChannelMessage } = await import('./chatConnectionStore');
    await openRooms('echofirst');
    answers.send_chat_message = () => heldOutcome();
    await sendChannelMessage('echofirst', 'quick mods', viewer);
    echo('echofirst', 'echo-1', 'quick mods');
    frame({ type: 'OWN_LINE_ACCEPTED', channel: 'echofirst', local_id: localIdOf(0), message_id: 'echo-1', approved: true });
    expect((await rows('echofirst')).filter((m) => m?.content === 'quick mods').map((m) => m.id)).toEqual(['echo-1']);
  });

  it('a denial marks the row with Put in box only and leaves the box untouched', async () => {
    const { sendChannelMessage, subscribeOwnLines, resendOwnLine } = await import('./chatConnectionStore');
    await openRooms('deny');
    answers.send_chat_message = () => heldOutcome();
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      await sendChannelMessage('deny', 'not allowed', viewer);
      await sendChannelMessage('deny', 'also held', viewer);
      frame({ type: 'OWN_LINE_REFUSED', channel: 'deny', local_id: localIdOf(0), kind: 'refused', code: 'automod_denied', reason: "a moderator didn't approve it", text: 'not allowed', reply_parent_id: null });
      expect(refused).not.toHaveBeenCalled();
      const rowsNow = await ownRows('deny');
      expect(rowsNow.map((m) => [m.content, m.own_send?.state])).toEqual([
        ['not allowed', 'refused'],
        ['also held', 'held'],
      ]);
      expect(rowsNow[0].own_send).toMatchObject({ reason: "a moderator didn't approve it", putOnly: true });
      await resendOwnLine('deny', rowsNow[0].id);
      expect(calls('send_chat_message')).toHaveLength(2);
    } finally {
      off();
    }
  });
});

describe('a line Twitch may have posted', () => {
  it('stays Sending, never comes back by itself, and its echo takes its place', async () => {
    const { sendChannelMessage, subscribeOwnLines } = await import('./chatConnectionStore');
    await openRooms('echoa');
    answers.send_chat_message = () => unconfirmedOutcome();
    const refused = vi.fn(() => 'restored' as const);
    const off = subscribeOwnLines({ refused, put: () => false });
    try {
      await sendChannelMessage('echoa', 'maybe posted', viewer);
      const [row] = await ownRows('echoa');
      expect(row.own_send).toMatchObject({ state: 'sending', text: 'maybe posted' });
      expect(refused).not.toHaveBeenCalled();

      frame({ id: 'echo-1', channel: 'echoa', user_id: '123', username: 'viewer', display_name: 'Viewer', content: 'maybe posted', timestamp: String(Date.now()), badges: [], tags: {} });
      const live = await rows('echoa');
      expect(live.some((m) => m?.own_optimistic)).toBe(false);
      expect(live.map((m) => m?.id)).toContain('echo-1');
      await vi.advanceTimersByTimeAsync(10_000);
      expect(refused).not.toHaveBeenCalled();
    } finally {
      off();
    }
  });

  it('says May not have posted after 10 s without an echo, and Restore puts it in the box', async () => {
    const { sendChannelMessage, subscribeOwnLines, putOwnLineInBox, UNCONFIRMED_ECHO_WAIT_MS } = await import('./chatConnectionStore');
    await openRooms('quiet');
    answers.send_chat_message = () => unconfirmedOutcome();
    const refused = vi.fn(() => 'restored' as const);
    const put = vi.fn(() => true);
    const off = subscribeOwnLines({ refused, put });
    try {
      await sendChannelMessage('quiet', 'did it land', viewer);
      await vi.advanceTimersByTimeAsync(UNCONFIRMED_ECHO_WAIT_MS - 1);
      expect((await ownRows('quiet'))[0]?.own_send?.state).toBe('sending');
      await vi.advanceTimersByTimeAsync(1);
      const [row] = await ownRows('quiet');
      expect(row.own_send?.state).toBe('unconfirmed');
      expect(refused).not.toHaveBeenCalled();

      expect(putOwnLineInBox('quiet', row.id)).toBe(true);
      expect(put).toHaveBeenCalledWith(expect.objectContaining({ key: 'quiet', text: 'did it land' }));
      expect(await ownRows('quiet')).toHaveLength(1);
    } finally {
      off();
    }
  });
});
