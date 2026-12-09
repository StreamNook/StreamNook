import { describe, it, expect } from 'vitest';
import {
  readStoredChatSize,
  writeStoredChatSize,
  extractComposerEmotes,
  collectReplyThread,
  mergeThread,
  readReplyThread,
  repliedThreadRootOf,
  CHAT_WIDTH_STORAGE_KEY,
  CHAT_HEIGHT_STORAGE_KEY,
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
  });
});
