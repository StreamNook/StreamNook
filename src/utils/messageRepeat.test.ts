// The normalizer decides what counts as "the same message", so a mistake here
// either folds messages that aren't the same or fails to fold a real wave.

import { test } from 'vitest';
import assert from 'node:assert/strict';

import type { BackendChatMessage } from '../services/twitchChat';
import {
  EMPTY_REPEAT_MAP,
  REPEAT_DEFAULT_COLOR,
  isPrivilegedChatter,
  normalizeForRepeat,
  parseMessageTimestampMs,
  projectMessageRepeats,
  sameRepeatEntry,
} from './messageRepeat.ts';

function makeMsg(overrides: Partial<BackendChatMessage> & { id: string }): BackendChatMessage {
  return {
    username: 'chatter',
    display_name: 'Chatter',
    user_id: '100',
    timestamp: '1700000000000',
    content: 'LULW',
    badges: [],
    tags: {},
    channel: 'xqc',
    provider: 'twitch',
    ...overrides,
  };
}

test('folds case, spacing and trailing punctuation by default', () => {
  const key = normalizeForRepeat('LULW');
  assert.equal(normalizeForRepeat('lulw'), key);
  assert.equal(normalizeForRepeat('  LULW  '), key);
  assert.equal(normalizeForRepeat('LULW!!'), key);
  assert.equal(normalizeForRepeat('LULW...'), key);
});

test('collapses runs of internal whitespace', () => {
  assert.equal(normalizeForRepeat('KEKW    KEKW'), normalizeForRepeat('KEKW KEKW'));
});

test('exact mode keeps case and trailing punctuation apart', () => {
  assert.notEqual(normalizeForRepeat('LULW', 'exact'), normalizeForRepeat('lulw', 'exact'));
  assert.notEqual(normalizeForRepeat('LULW', 'exact'), normalizeForRepeat('LULW!!', 'exact'));
  // Exact still trims, so surrounding whitespace alone is not a difference.
  assert.equal(normalizeForRepeat('  LULW  ', 'exact'), normalizeForRepeat('LULW', 'exact'));
});

test('emote-only messages take part — that is the main case', () => {
  assert.ok(normalizeForRepeat('OMEGALUL'));
  assert.equal(normalizeForRepeat('OMEGALUL'), normalizeForRepeat('omegalul'));
});

test('different messages do not share a key', () => {
  assert.notEqual(normalizeForRepeat('hello there'), normalizeForRepeat('hello there!'.replace('there', 'world')));
  assert.notEqual(normalizeForRepeat('LULW'), normalizeForRepeat('KEKW'));
});

test('opts out of empty messages and slash commands', () => {
  assert.equal(normalizeForRepeat(''), null);
  assert.equal(normalizeForRepeat('   '), null);
  assert.equal(normalizeForRepeat('/ban someone'), null);
  // Punctuation-only collapses to empty under normalization rather than
  // becoming a key every "!!!" would join.
  assert.equal(normalizeForRepeat('!!!'), null);
  // ...but exact mode has no stripping step, so it stays a real key.
  assert.ok(normalizeForRepeat('!!!', 'exact'));
});

test('truncates very long messages instead of holding them whole', () => {
  const key = normalizeForRepeat('a'.repeat(500));
  assert.ok(key);
  assert.equal(key!.length, 200);
});

test('privileged chatters are detected from the badges array', () => {
  assert.equal(isPrivilegedChatter([{ name: 'broadcaster' }]), true);
  assert.equal(isPrivilegedChatter([{ name: 'moderator' }]), true);
  assert.equal(isPrivilegedChatter([{ name: 'vip' }]), true);
  assert.equal(isPrivilegedChatter([{ name: 'subscriber' }, { name: 'vip' }]), true);
  assert.equal(isPrivilegedChatter([{ name: 'subscriber' }, { name: 'founder' }]), false);
  assert.equal(isPrivilegedChatter([]), false);
  assert.equal(isPrivilegedChatter(undefined), false);
  assert.equal(isPrivilegedChatter(null), false);
});

test('parseMessageTimestampMs handles empty strings, epoch seconds/ms, tags, and ISO-8601', () => {
  assert.equal(parseMessageTimestampMs(makeMsg({ id: '1', timestamp: '' })), null);
  assert.equal(parseMessageTimestampMs(makeMsg({ id: '2', timestamp: '   ' })), null);
  assert.equal(parseMessageTimestampMs(makeMsg({ id: '3', timestamp: '1700000000' })), 1700000000000);
  assert.equal(parseMessageTimestampMs(makeMsg({ id: '4', timestamp: '1700000000123' })), 1700000000123);
  assert.equal(
    parseMessageTimestampMs(makeMsg({ id: '5', timestamp: '1700000000000', tags: { 'tmi-sent-ts': '1700000005000' } })),
    1700000005000,
  );
  assert.equal(
    parseMessageTimestampMs(makeMsg({ id: '6', timestamp: '2026-12-10T12:00:00.250Z' })),
    Date.parse('2026-12-10T12:00:00.250Z'),
  );
  assert.equal(parseMessageTimestampMs(makeMsg({ id: '7', timestamp: 'not-a-date' })), null);
});

test('sameRepeatEntry compares counts and participant identities deeply', () => {
  const a = { count: 2, participants: [{ userId: '2', displayName: 'Bob' }] };
  const b = { count: 2, participants: [{ userId: '2', displayName: 'Bob' }] };
  const c = { count: 3, participants: [{ userId: '2', displayName: 'Bob' }] };
  const d = { count: 2, participants: [{ userId: '2', displayName: 'Bobby' }] };
  assert.equal(sameRepeatEntry(undefined, undefined), true);
  assert.equal(sameRepeatEntry(a, a), true);
  assert.equal(sameRepeatEntry(a, b), true);
  assert.equal(sameRepeatEntry(a, undefined), false);
  assert.equal(sameRepeatEntry(a, c), false);
  assert.equal(sameRepeatEntry(a, d), false);
  assert.equal(REPEAT_DEFAULT_COLOR, '#8b8b8b');
});

test('non-destructive projection restores every row across collapse, off, and label modes', () => {
  const msgs = [
    makeMsg({ id: 'm1', user_id: '1', username: 'alice', display_name: 'Alice', content: 'LULW', timestamp: '1700000001000' }),
    makeMsg({ id: 'm2', user_id: '2', username: 'bob', display_name: 'Bob', content: 'lulw!', timestamp: '1700000002000' }),
    makeMsg({ id: 'm3', user_id: '3', username: 'charlie', display_name: 'Charlie', content: 'LULW', timestamp: '1700000003000' }),
  ];

  const collapsed = projectMessageRepeats(msgs, { settings: { mode: 'collapse' } });
  assert.deepEqual(
    collapsed.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['m1'],
  );
  assert.deepEqual(collapsed.repeats.get('m1'), {
    count: 3,
    participants: [
      { userId: '2', displayName: 'Bob' },
      { userId: '3', displayName: 'Charlie' },
    ],
  });

  const off = projectMessageRepeats(msgs, { settings: { mode: 'off' } });
  assert.equal(off.visible, msgs);
  assert.equal(off.repeats, EMPTY_REPEAT_MAP);

  const labeled = projectMessageRepeats(msgs, { settings: { mode: 'label' } });
  assert.deepEqual(
    labeled.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['m1', 'm2', 'm3'],
  );
  assert.equal(labeled.repeats.get('m1'), undefined);
  assert.deepEqual(labeled.repeats.get('m2'), {
    count: 2,
    participants: [{ userId: '1', displayName: 'Alice' }],
  });
  assert.deepEqual(labeled.repeats.get('m3'), {
    count: 3,
    participants: [
      { userId: '1', displayName: 'Alice' },
      { userId: '2', displayName: 'Bob' },
    ],
  });
});

test('exempts provider-scoped viewer messages without cross-provider numeric user_id collisions', () => {
  const msgs = [
    makeMsg({ id: 't1', provider: 'twitch', channel: 'xqc', user_id: '42', username: 'alice', display_name: 'Alice', content: 'GG', timestamp: '1700000001000' }),
    makeMsg({ id: 't2', provider: 'twitch', channel: 'xqc', user_id: '777', username: 'viewer', display_name: 'Viewer', content: 'GG', timestamp: '1700000002000' }),
    makeMsg({ id: 'k1', provider: 'kick', channel: 'kick:slug', user_id: '10', username: 'other', display_name: 'Other', content: 'GG', timestamp: '1700000003000' }),
    makeMsg({ id: 'k2', provider: 'kick', channel: 'kick:slug', user_id: '777', username: 'stranger', display_name: 'Stranger', content: 'GG', timestamp: '1700000004000' }),
    makeMsg({ id: 'k3', provider: 'kick', channel: 'kick:slug', user_id: '999', username: 'MyKickName', display_name: 'MyKickName', content: 'GG', timestamp: '1700000005000' }),
  ];

  const projected = projectMessageRepeats(msgs, {
    settings: { mode: 'collapse' },
    perChannel: true,
    viewerUserId: '777',
    viewerLogin: 'Viewer',
    kickViewerLogin: 'mykickname',
  });

  assert.deepEqual(
    projected.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['t1', 't2', 'k1', 'k3'],
  );
  assert.equal(projected.repeats.get('t1'), undefined);
  assert.deepEqual(projected.repeats.get('k1'), {
    count: 2,
    participants: [{ userId: '777', displayName: 'Stranger' }],
  });
});

test('exempts mentions, replies, first-time chatters, privileged chatters, and system rows', () => {
  const msgs = [
    makeMsg({ id: 'm1', user_id: '1', username: 'a', content: 'hi', timestamp: '1700000001000' }),
    makeMsg({ id: 'm2', user_id: '2', username: 'b', content: 'hi', timestamp: '1700000002000', metadata: { is_mentioned: true } as BackendChatMessage['metadata'] }),
    makeMsg({ id: 'm3', user_id: '3', username: 'c', content: 'hi', timestamp: '1700000003000', metadata: { is_reply_to_me: true } as BackendChatMessage['metadata'] }),
    makeMsg({ id: 'm4', user_id: '4', username: 'd', content: 'hi', timestamp: '1700000004000', tags: { 'first-msg': '1' } }),
    makeMsg({ id: 'm5', user_id: '5', username: 'e', content: 'hi', timestamp: '1700000005000', badges: [{ name: 'vip', version: '1' }] }),
    makeMsg({ id: 'system-1', user_id: '0', username: 'System', content: 'hi', timestamp: '1700000006000' }),
    makeMsg({ id: 'm7', user_id: '7', username: 'g', content: 'hi', timestamp: '1700000007000' }),
  ];

  const projected = projectMessageRepeats(msgs, { settings: { mode: 'collapse' } });
  assert.deepEqual(
    projected.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['m1', 'm2', 'm3', 'm4', 'm5', 'system-1'],
  );
  assert.equal(projected.repeats.get('m1')?.count, 2);
});

test('skips hidden rows via isRowHidden so a hidden row never anchors a visible wave', () => {
  const msgs = [
    makeMsg({ id: 'hidden-1', user_id: '1', username: 'alice', display_name: 'Alice', content: 'W', timestamp: '1700000001000' }),
    makeMsg({ id: 'vis-2', user_id: '2', username: 'bob', display_name: 'Bob', content: 'W', timestamp: '1700000002000' }),
    makeMsg({ id: 'vis-3', user_id: '3', username: 'carol', display_name: 'Carol', content: 'W', timestamp: '1700000003000' }),
  ];

  const projected = projectMessageRepeats(msgs, {
    settings: { mode: 'collapse' },
    isRowHidden: (m) => m.id === 'hidden-1',
  });

  assert.deepEqual(
    projected.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['hidden-1', 'vis-2'],
  );
  assert.equal(projected.repeats.get('hidden-1'), undefined);
  assert.deepEqual(projected.repeats.get('vis-2'), {
    count: 2,
    participants: [{ userId: '3', displayName: 'Carol' }],
  });
});

test('moderated channels stay expanded unless /localr9k explicitly overrides them', () => {
  const msgs = [
    makeMsg({ id: 'm1', user_id: '1', content: 'KEKW', timestamp: '1700000001000' }),
    makeMsg({ id: 'm2', user_id: '2', content: 'KEKW', timestamp: '1700000002000' }),
  ];

  const modded = projectMessageRepeats(msgs, {
    settings: { mode: 'collapse', keep_all_when_moderator: true },
    isModerator: true,
  });
  assert.equal(modded.visible.length, 2);
  assert.equal(modded.repeats.size, 0);

  const forced = projectMessageRepeats(msgs, {
    settings: { mode: 'off', keep_all_when_moderator: true },
    isModerator: true,
    localR9k: true,
  });
  assert.deepEqual(
    forced.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['m1'],
  );
  assert.equal(forced.repeats.get('m1')?.count, 2);
});

test('perChannel scopes runs and callbacks by canonical sliceKey', () => {
  const seenKeys = new Set<string>();
  const msgs = [
    makeMsg({ id: 'a1', provider: 'twitch', channel: '#Alpha', user_id: '1', content: 'pog', timestamp: '1700000001000' }),
    makeMsg({ id: 'b1', provider: 'kick', channel: 'kick:Beta', user_id: '2', content: 'pog', timestamp: '1700000002000' }),
    makeMsg({ id: 'a2', provider: 'twitch', channel: 'alpha', user_id: '3', content: 'pog', timestamp: '1700000003000' }),
    makeMsg({ id: 'b2', provider: 'kick', channel: 'Beta', user_id: '4', content: 'pog', timestamp: '1700000004000' }),
  ];

  const projected = projectMessageRepeats(msgs, {
    settings: { mode: 'collapse' },
    perChannel: true,
    isLocalR9kForChannel: (key) => {
      seenKeys.add(key);
      return false;
    },
    isModeratorForChannel: (key) => key === 'kick:beta',
  });

  assert.deepEqual([...seenKeys].sort(), ['alpha', 'kick:beta']);
  assert.deepEqual(
    projected.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['a1', 'b1', 'b2'],
  );
  assert.equal(projected.repeats.get('a1')?.count, 2);
  assert.equal(projected.repeats.get('b1'), undefined);
});

test('sliding window tolerates negative jitter, advances monotonically, and respects threshold', () => {
  const msgs = [
    makeMsg({ id: 'm1', user_id: '1', content: 'spam', timestamp: '1700000010000' }),
    makeMsg({ id: 'm2', user_id: '2', content: 'spam', timestamp: '1700000008000' }),
    makeMsg({ id: 'm3', user_id: '3', content: 'spam', timestamp: '1700000020000' }),
    makeMsg({ id: 'm4', user_id: '4', content: 'spam', timestamp: '1700000090000' }),
  ];

  const projected = projectMessageRepeats(msgs, {
    settings: { mode: 'collapse', window_seconds: 15, threshold: 3 },
  });

  assert.deepEqual(
    projected.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['m1', 'm2', 'm4'],
  );
  assert.equal(projected.repeats.get('m1')?.count, 3);
  assert.equal(projected.repeats.get('m4'), undefined);
});

test('exempts paid Bits cheers by metadata bits_amount or tags bits', () => {
  const msgs = [
    makeMsg({ id: 'b1', user_id: '1', username: 'alice', content: 'Cheer100 hype', timestamp: '1700000001000', metadata: { bits_amount: 100 } as BackendChatMessage['metadata'] }),
    makeMsg({ id: 'b2', user_id: '2', username: 'bob', content: 'Cheer100 hype', timestamp: '1700000002000', tags: { bits: '100' } }),
    makeMsg({ id: 'b3', user_id: '3', username: 'carol', content: 'Cheer100 hype', timestamp: '1700000003000' }),
    makeMsg({ id: 'b4', user_id: '4', username: 'dave', content: 'Cheer100 hype', timestamp: '1700000004000' }),
  ];

  const projected = projectMessageRepeats(msgs, { settings: { mode: 'collapse' } });
  assert.deepEqual(
    projected.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['b1', 'b2', 'b3'],
  );
  assert.equal(projected.repeats.get('b1'), undefined);
  assert.equal(projected.repeats.get('b2'), undefined);
  assert.equal(projected.repeats.get('b3')?.count, 2);
});

test('exempts channel-point redemptions and Twitch msg-id tagged rows from repeat collapse (SN-530)', () => {
  const msgs = [
    makeMsg({ id: 'r1', user_id: '1', username: 'alice', content: 'hydrate', timestamp: '1700000001000', tags: { 'custom-reward-id': 'rew-1' } }),
    makeMsg({ id: 'r2', user_id: '2', username: 'bob', content: 'hydrate', timestamp: '1700000002000', tags: { 'sn-reward-title': 'Hydrate' } }),
    makeMsg({ id: 'r3', user_id: '3', username: 'carol', content: 'hydrate', timestamp: '1700000003000', tags: { 'msg-id': 'highlighted-message' } }),
    makeMsg({ id: 'p1', user_id: '4', username: 'dave', content: 'hydrate', timestamp: '1700000004000' }),
    makeMsg({ id: 'p2', user_id: '5', username: 'eve', content: 'hydrate', timestamp: '1700000005000' }),
  ];

  const projected = projectMessageRepeats(msgs, { settings: { mode: 'collapse' } });
  assert.deepEqual(
    projected.visible.map((m) => (typeof m === 'string' ? m : m.id)),
    ['r1', 'r2', 'r3', 'p1'],
  );
  assert.equal(projected.repeats.get('r1'), undefined);
  assert.equal(projected.repeats.get('r2'), undefined);
  assert.equal(projected.repeats.get('r3'), undefined);
  assert.equal(projected.repeats.get('p1')?.count, 2);
});
