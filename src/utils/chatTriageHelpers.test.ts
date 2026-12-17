import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  readStoredChatSize,
  writeStoredChatSize,
  extractComposerEmotes,
  collectReplyThread,
  isRealMessageId,
  mergeThread,
  readReplyThread,
  repliedThreadRootOf,
  CHAT_WIDTH_STORAGE_KEY,
  CHAT_HEIGHT_STORAGE_KEY,
  type ReplyThreadView,
} from './chatTriageHelpers';
import type { EmoteSet } from '../services/emoteService';
import type { BackendChatMessage } from '../services/twitchChat';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

function makeMsg(overrides: Partial<BackendChatMessage> & { id: string }): BackendChatMessage {
  return {
    id: overrides.id,
    user_id: overrides.user_id ?? '12345',
    username: overrides.username ?? 'user',
    display_name: overrides.display_name ?? 'User',
    content: overrides.content ?? 'hello',
    color: overrides.color ?? '#9147FF',
    badges: [],
    tags: overrides.tags ?? {},
    timestamp: overrides.timestamp ?? Date.now(),
    metadata: overrides.metadata,
  } as unknown as BackendChatMessage;
}

describe('chatSize persistence helpers (SN-764)', () => {
  it('persists and clamps side width and bottom height independently', () => {
    const store = makeMemoryStorage();
    writeStoredChatSize('right', 420.4, store);
    writeStoredChatSize('bottom', 260, store);

    expect(store.getItem(CHAT_WIDTH_STORAGE_KEY)).toBe('420');
    expect(store.getItem(CHAT_HEIGHT_STORAGE_KEY)).toBe('260');
    expect(readStoredChatSize('left', 340, store)).toBe(420);
    expect(readStoredChatSize('bottom', 300, store)).toBe(260);
  });

  it('clamps out-of-range values and falls back on missing or invalid entries', () => {
    const store = makeMemoryStorage();
    expect(readStoredChatSize('right', 340, store)).toBe(340);

    store.setItem(CHAT_WIDTH_STORAGE_KEY, 'not-a-number');
    expect(readStoredChatSize('right', 340, store)).toBe(340);

    writeStoredChatSize('right', 9999, store);
    expect(readStoredChatSize('right', 340, store)).toBe(1200);

    writeStoredChatSize('bottom', 40, store);
    expect(readStoredChatSize('bottom', 300, store)).toBe(150);
  });
});

describe('extractComposerEmotes (SN-764)', () => {
  const emotes: EmoteSet = {
    '7tv': [{ id: '7tv-1', name: 'peepoHappy', url: 'https://cdn.7tv.app/emote/7tv-1/2x.webp', provider: '7tv' }],
    bttv: [
      { id: 'bttv-1', name: 'KEKW', url: 'https://cdn.betterttv.net/emote/bttv-1/2x', provider: 'bttv' },
      // Same name as 7TV emote to check 7TV > BTTV precedence
      { id: 'bttv-dup', name: 'peepoHappy', url: 'https://example.com/bttv-dup', provider: 'bttv' },
    ],
    ffz: [],
    twitch: [
      { id: 'tw-1', name: 'Kappa', url: 'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0', provider: 'twitch' },
    ],
    kick: [],
    youtube: [],
  };

  it('returns recognized emotes in typed order respecting provider precedence', () => {
    const res = extractComposerEmotes('hello peepoHappy world KEKW Kappa', emotes);
    expect(res.map((m) => m.emote.name)).toEqual(['peepoHappy', 'KEKW', 'Kappa']);
    expect(res[0].emote.provider).toBe('7tv');
  });

  it('returns empty for plain text or empty input', () => {
    expect(extractComposerEmotes('just normal text', emotes)).toEqual([]);
    expect(extractComposerEmotes('   ', emotes)).toEqual([]);
  });
});

describe('collectReplyThread (SN-764)', () => {
  it('opens the thread drawer when the parent scrolled out of history', () => {
    const reply1 = makeMsg({
      id: 'r1',
      username: 'alice',
      display_name: 'Alice',
      content: 'agree with that',
      tags: { 'reply-parent-msg-id': 'gone-root', 'reply-thread-parent-msg-id': 'gone-root' },
    });
    const thread = collectReplyThread([reply1], 'gone-root', {
      threadParentMsgId: 'gone-root',
      parentDisplayName: 'Porter',
      parentMsgBody: 'original message from earlier',
    });

    expect(thread.shouldOpenDrawer).toBe(true);
    expect(thread.root.inHistory).toBe(false);
    expect(thread.root.displayName).toBe('Porter');
    expect(thread.root.content).toBe('original message from earlier');
    expect(thread.replies).toHaveLength(1);
    expect(thread.replies[0].id).toBe('r1');
  });

  it('opens the thread drawer for multi-message threads even when root survives', () => {
    const root = makeMsg({ id: 'root-1', username: 'porter', display_name: 'Porter', content: 'first' });
    const r1 = makeMsg({
      id: 'r1',
      username: 'alice',
      display_name: 'Alice',
      content: 'second',
      tags: { 'reply-parent-msg-id': 'root-1', 'reply-thread-parent-msg-id': 'root-1' },
    });
    const r2 = makeMsg({
      id: 'r2',
      username: 'bob',
      display_name: 'Bob',
      content: 'third',
      tags: { 'reply-parent-msg-id': 'r1', 'reply-thread-parent-msg-id': 'root-1' },
    });

    const thread = collectReplyThread([root, r1, r2], 'r1', {
      threadParentMsgId: 'root-1',
      parentDisplayName: 'Alice',
      parentMsgBody: 'second',
    });

    expect(thread.shouldOpenDrawer).toBe(true);
    expect(thread.root.inHistory).toBe(true);
    expect(thread.root.id).toBe('root-1');
    expect(thread.replies.map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  it('jumps directly without opening the drawer for a single reply whose root is still in history', () => {
    const root = makeMsg({ id: 'root-1', username: 'porter', display_name: 'Porter', content: 'first' });
    const r1 = makeMsg({
      id: 'r1',
      username: 'alice',
      display_name: 'Alice',
      content: 'reply',
      tags: { 'reply-parent-msg-id': 'root-1', 'reply-thread-parent-msg-id': 'root-1' },
    });

    const thread = collectReplyThread([root, r1], 'root-1', {
      threadParentMsgId: 'root-1',
      parentDisplayName: 'Porter',
      parentMsgBody: 'first',
    });

    expect(thread.shouldOpenDrawer).toBe(false);
    expect(thread.root.inHistory).toBe(true);
    expect(thread.replies).toHaveLength(1);
  });
});

describe('mergeThread', () => {
  const root = makeMsg({ id: 'root-1', username: 'porter', display_name: 'Porter', content: 'first' });
  const replyTo = (id: string, content: string) =>
    makeMsg({
      id,
      username: 'alice',
      display_name: 'Alice',
      content,
      tags: { 'reply-parent-msg-id': 'root-1', 'reply-thread-parent-msg-id': 'root-1' },
    });
  const fold = (prev: ReturnType<typeof readReplyThread>['view'] | null, buffer: BackendChatMessage[]) => {
    const { view, liveIds } = readReplyThread(buffer, 'root-1');
    return mergeThread(prev, view, liveIds);
  };

  it('adds a reply that arrives while the thread is open', () => {
    const opened = fold(null, [root, replyTo('r1', 'one')]);
    const next = fold(opened, [root, replyTo('r1', 'one'), replyTo('r2', 'two')]);
    expect(next.replies.map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  it('keeps replies that scrolled out of the buffer, ahead of the live ones', () => {
    const opened = fold(null, [root, replyTo('r1', 'one'), replyTo('r2', 'two')]);
    const next = fold(opened, [replyTo('r2', 'two'), replyTo('r3', 'three')]);
    expect(next.replies.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    expect(next.replies[0].inHistory).toBe(false);
    expect(next.replies[1].inHistory).toBe(true);
    expect(next.root.id).toBe('root-1');
    expect(next.root.content).toBe('first');
    expect(next.root.inHistory).toBe(false);
  });

  it('replaces the own local row with its stamped id, never showing both', () => {
    const opened = fold(null, [root, replyTo('local-123-abc', 'mine')]);
    expect(opened.replies.map((r) => r.id)).toEqual(['local-123-abc']);
    const next = fold(opened, [root, replyTo('real-1', 'mine')]);
    expect(next.replies.map((r) => r.id)).toEqual(['real-1']);
  });

  it('drops an own local row that Twitch refused', () => {
    const opened = fold(null, [root, replyTo('r1', 'one'), replyTo('local-9-x', 'refused')]);
    const next = fold(opened, [root, replyTo('r1', 'one')]);
    expect(next.replies.map((r) => r.id)).toEqual(['r1']);
  });

  it('reads one chat only when a scope is given', () => {
    const { view } = readReplyThread([root, replyTo('r1', 'one'), replyTo('k1', 'other room')], 'root-1', undefined, (id) => id !== 'k1');
    expect(view.replies.map((r) => r.id)).toEqual(['r1']);
  });
});

describe('repliedThreadRootOf', () => {
  it('finds the thread of a message that has replies, and nothing for one without', () => {
    const root = makeMsg({ id: 'root-1', content: 'first' });
    const r1 = makeMsg({
      id: 'r1',
      tags: { 'reply-parent-msg-id': 'root-1', 'reply-thread-parent-msg-id': 'root-1' },
    });
    const r2 = makeMsg({
      id: 'r2',
      tags: { 'reply-parent-msg-id': 'r1', 'reply-thread-parent-msg-id': 'root-1' },
    });
    expect(repliedThreadRootOf([root, r1], 'root-1')).toBe('root-1');
    expect(repliedThreadRootOf([root, r1, r2], 'r1')).toBe('root-1');
    expect(repliedThreadRootOf([root, r1], 'r1')).toBeNull();
    expect(repliedThreadRootOf([root, r1], 'root-1', (id) => id !== 'r1')).toBeNull();
    expect(repliedThreadRootOf([root, r1], '')).toBeNull();
  });
});

describe('synthetic root login preference', () => {
  it('prefers parentUserLogin over lowercased parentDisplayName for localized names', () => {
    const reply = makeMsg({
      id: 'r1',
      tags: { 'reply-parent-msg-id': 'gone-root', 'reply-thread-parent-msg-id': 'gone-root' },
    });
    const view = collectReplyThread([reply], 'gone-root', {
      threadParentMsgId: 'gone-root',
      parentDisplayName: '太郎 (taro)',
      parentUserLogin: 'taro',
      parentMsgBody: 'hello',
    });
    expect(view.root.username).toBe('taro');
    expect(view.root.displayName).toBe('太郎 (taro)');
  });

  it("names the thread's own first author, never the clicked reply's parent, and lists that parent once", () => {
    const parent = makeMsg({
      id: 'p1',
      username: 'rasmirx',
      display_name: 'RasmirX',
      content: 'because i hit enter',
      tags: { 'reply-parent-msg-id': 'gone-root', 'reply-thread-parent-msg-id': 'gone-root' },
    });
    const child = makeMsg({
      id: 'c1',
      tags: { 'reply-parent-msg-id': 'p1', 'reply-thread-parent-msg-id': 'gone-root' },
    });
    const view = collectReplyThread([parent, child], 'p1', {
      threadParentMsgId: 'gone-root',
      threadParentUserLogin: 'tp_rush',
      threadParentDisplayName: 'tP_Rush',
      parentDisplayName: 'RasmirX',
      parentUserLogin: 'rasmirx',
      parentMsgBody: '@tP_Rush because i hit enter',
    });
    expect(view.root).toMatchObject({ id: 'gone-root', username: 'tp_rush', displayName: 'tP_Rush', inHistory: false });
    expect(view.root.content).not.toContain('because i hit enter');
    expect(view.replies.filter((r) => r.displayName === 'RasmirX')).toHaveLength(1);
  });
});

interface FixtureDesc {
  id: string;
  parent_msg_id: string | null;
  thread_root_id: string | null;
}

interface FixturePlanExpected {
  root_id: string;
  root_in_history: boolean;
  keep_previous_root: boolean;
  should_open_drawer: boolean;
  replies: Array<{ id: string; in_history: boolean }>;
}

interface FixtureFile {
  real_id_cases: Array<{ id: string; expected: boolean }>;
  plan_cases: Array<{
    name: string;
    request: {
      messages: FixtureDesc[];
      parent_msg_id: string;
      thread_root_id: string | null;
      previous_root_id: string | null;
      previous_reply_ids: string[];
    };
    expected: FixturePlanExpected;
  }>;
  multi_tick_cases: Array<{
    name: string;
    parent_msg_id: string;
    thread_root_id: string | null;
    ticks: Array<{
      messages: FixtureDesc[];
      expected: FixturePlanExpected;
    }>;
  }>;
  root_cases: Array<{
    name: string;
    messages: FixtureDesc[];
    message_id: string;
    expected: string | null;
  }>;
}

function descToMsg(d: FixtureDesc): BackendChatMessage {
  const tags: Record<string, string> = {};
  if (d.parent_msg_id) tags['reply-parent-msg-id'] = d.parent_msg_id;
  if (d.thread_root_id) tags['reply-thread-parent-msg-id'] = d.thread_root_id;
  return makeMsg({
    id: d.id,
    content: `body-${d.id}`,
    tags,
  });
}

describe('shared Rust parity fixture (reply_thread_cases.json)', () => {
  const fixture: FixtureFile = JSON.parse(
    readFileSync(new URL('../../src-tauri/tests/fixtures/reply_thread_cases.json', import.meta.url), 'utf8'),
  );

  it('matches every real_id_case', () => {
    for (const c of fixture.real_id_cases) {
      expect(isRealMessageId(c.id), c.id).toBe(c.expected);
    }
  });

  it('matches every plan_case', () => {
    for (const c of fixture.plan_cases) {
      const { request, expected } = c;
      const msgs = request.messages.map(descToMsg);
      const ctx = request.thread_root_id
        ? {
            threadParentMsgId: request.thread_root_id,
            parentDisplayName: 'Root',
            parentMsgBody: 'synthetic',
          }
        : undefined;
      const { view: next, liveIds } = readReplyThread(msgs, request.parent_msg_id, ctx);

      const prev: ReplyThreadView | null = request.previous_root_id
        ? {
            rootId: request.previous_root_id,
            root: {
              id: request.previous_root_id,
              username: 'prevroot',
              displayName: 'PrevRoot',
              color: '#9147FF',
              content: 'cached-root-body',
              inHistory: true,
            },
            replies: request.previous_reply_ids.map((id) => ({
              id,
              username: 'u',
              displayName: 'U',
              color: '#9147FF',
              content: `prev-${id}`,
              inHistory: true,
            })),
            shouldOpenDrawer: true,
          }
        : null;

      const merged = mergeThread(prev, next, liveIds);
      expect(merged.rootId, c.name).toBe(expected.root_id);
      expect(merged.root.inHistory, c.name).toBe(expected.root_in_history);
      expect(merged.shouldOpenDrawer, c.name).toBe(expected.should_open_drawer);
      if (expected.keep_previous_root) {
        expect(merged.root.content, c.name).toBe('cached-root-body');
      }
      expect(
        merged.replies.map((r) => ({ id: r.id, in_history: r.inHistory })),
        c.name,
      ).toEqual(expected.replies);
    }
  });

  it('matches every multi_tick_case including 3-tick scrolled-out root retention', () => {
    for (const c of fixture.multi_tick_cases) {
      let prev: ReplyThreadView | null = null;
      for (const [idx, tick] of c.ticks.entries()) {
        const msgs = tick.messages.map(descToMsg);
        const ctx = c.thread_root_id
          ? {
              threadParentMsgId: c.thread_root_id,
              parentDisplayName: 'Fallback',
              parentMsgBody: 'synthetic-fallback',
            }
          : undefined;
        const { view: next, liveIds } = readReplyThread(msgs, c.parent_msg_id, ctx);
        const merged = mergeThread(prev, next, liveIds);
        const label = `${c.name} tick ${idx}`;
        expect(merged.rootId, label).toBe(tick.expected.root_id);
        expect(merged.root.inHistory, label).toBe(tick.expected.root_in_history);
        expect(merged.shouldOpenDrawer, label).toBe(tick.expected.should_open_drawer);
        if (tick.expected.keep_previous_root) {
          expect(merged.root.content, label).toBe(`body-${tick.expected.root_id}`);
        }
        expect(
          merged.replies.map((r) => ({ id: r.id, in_history: r.inHistory })),
          label,
        ).toEqual(tick.expected.replies);
        prev = merged;
      }
    }
  });

  it('matches every root_case', () => {
    for (const c of fixture.root_cases) {
      const msgs = c.messages.map(descToMsg);
      expect(repliedThreadRootOf(msgs, c.message_id), c.name).toBe(c.expected);
    }
  });
});
