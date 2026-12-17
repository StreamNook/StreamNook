import type { Emote, EmoteSet } from '../services/emoteService';
import type { BackendChatMessage, MessageSegment } from '../services/twitchChat';
import { listsByPrecedence } from './emotePrecedence';
import { t } from '../i18n';

export const CHAT_WIDTH_STORAGE_KEY = 'streamnook_chat_width';
export const CHAT_HEIGHT_STORAGE_KEY = 'streamnook_chat_height';

export const CHAT_WIDTH_MIN = 250;
export const CHAT_WIDTH_MAX = 1200;
export const CHAT_HEIGHT_MIN = 150;
export const CHAT_HEIGHT_MAX = 800;

export function clampChatSize(placement: string, value: number): number {
  const rounded = Math.round(value);
  if (placement === 'bottom') {
    return Math.max(CHAT_HEIGHT_MIN, Math.min(CHAT_HEIGHT_MAX, rounded));
  }
  return Math.max(CHAT_WIDTH_MIN, Math.min(CHAT_WIDTH_MAX, rounded));
}

export function readStoredChatSize(
  placement: string,
  fallback: number,
  storage?: Pick<Storage, 'getItem'> | null,
): number {
  const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store || placement === 'hidden') return fallback;
  const key = placement === 'bottom' ? CHAT_HEIGHT_STORAGE_KEY : CHAT_WIDTH_STORAGE_KEY;
  try {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
    return clampChatSize(placement, parsed);
  } catch {
    return fallback;
  }
}

export function writeStoredChatSize(
  placement: string,
  size: number,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store || placement === 'hidden' || !Number.isFinite(size)) return;
  const key = placement === 'bottom' ? CHAT_HEIGHT_STORAGE_KEY : CHAT_WIDTH_STORAGE_KEY;
  try {
    store.setItem(key, String(clampChatSize(placement, size)));
  } catch {
    // Ignore storage quota / private-mode errors.
  }
}

export interface ComposerEmoteMatch {
  emote: Emote;
  key: string;
}

const MAX_COMPOSER_PREVIEW_EMOTES = 24;

export function extractComposerEmotes(
  input: string,
  emotes: EmoteSet | null | undefined,
): ComposerEmoteMatch[] {
  if (!input.trim() || !emotes) return [];

  const lookup = new Map<string, Emote>();
  // listsByPrecedence returns highest-priority lists first: the first match wins, as in chat rows.
  for (const list of listsByPrecedence(emotes)) {
    for (const emote of list) {
      if (!lookup.has(emote.name)) {
        lookup.set(emote.name, emote);
      }
    }
  }
  if (lookup.size === 0) return [];

  const matches: ComposerEmoteMatch[] = [];
  const tokens = input.split(/\s+/);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;
    const found = lookup.get(token);
    if (found) {
      matches.push({ emote: found, key: `${i}:${found.provider}:${found.id}:${found.name}` });
      if (matches.length >= MAX_COMPOSER_PREVIEW_EMOTES) break;
    }
  }
  return matches;
}

export interface ReplyClickContext {
  threadParentMsgId?: string;
  /** Who wrote the thread's first message (Twitch's `reply-thread-parent-*`
   *  tags), for a stand-in when that message left chat. */
  threadParentUserLogin?: string;
  threadParentDisplayName?: string;
  parentDisplayName: string;
  parentUserLogin?: string;
  parentMsgBody: string;
  parentUserId?: string;
  clickedMsgId?: string;
}

export interface ReplyThreadEntry {
  id: string;
  username: string;
  displayName: string;
  color: string;
  content: string;
  /** Rust's segments for `content`, when the row carried them: its emotes as
   *  the chat row draws them. Absent for raw IRC lines and stand-in roots. */
  segments?: readonly MessageSegment[];
  inHistory: boolean;
}

export interface ReplyThreadView {
  rootId: string;
  root: ReplyThreadEntry;
  replies: ReplyThreadEntry[];
  /** Open the inline thread viewer when the parent scrolled out OR the thread has 2+ replies. */
  shouldOpenDrawer: boolean;
}

function readTagFromRaw(raw: string, tagName: string): string | undefined {
  if (!raw.startsWith('@')) return undefined;
  const spaceIdx = raw.indexOf(' ');
  const header = spaceIdx === -1 ? raw.slice(1) : raw.slice(1, spaceIdx);
  const prefix = `${tagName}=`;
  for (const part of header.split(';')) {
    if (part.startsWith(prefix)) {
      return part.slice(prefix.length).replace(/\\s/g, ' ');
    }
  }
  return undefined;
}

function messageIdOf(msg: BackendChatMessage | string): string | undefined {
  if (typeof msg === 'string') return readTagFromRaw(msg, 'id');
  return msg.id || msg.tags?.id;
}

function replyParentIdOf(msg: BackendChatMessage | string): string | undefined {
  if (typeof msg === 'string') return readTagFromRaw(msg, 'reply-parent-msg-id');
  return msg.metadata?.reply_info?.parent_msg_id || msg.tags?.['reply-parent-msg-id'];
}

function replyThreadRootIdOf(msg: BackendChatMessage | string): string | undefined {
  if (typeof msg === 'string') return readTagFromRaw(msg, 'reply-thread-parent-msg-id');
  return msg.tags?.['reply-thread-parent-msg-id'];
}

function toThreadEntry(msg: BackendChatMessage | string): ReplyThreadEntry | null {
  if (typeof msg === 'string') {
    const id = readTagFromRaw(msg, 'id');
    if (!id) return null;
    const displayName = readTagFromRaw(msg, 'display-name') || 'Unknown';
    const color = readTagFromRaw(msg, 'color') || '#9147FF';
    const privIdx = msg.indexOf('PRIVMSG ');
    let content = '';
    if (privIdx !== -1) {
      const colonIdx = msg.indexOf(' :', privIdx);
      if (colonIdx !== -1) content = msg.slice(colonIdx + 2).trim();
    }
    return {
      id,
      username: displayName.toLowerCase(),
      displayName,
      color,
      content,
      inHistory: true,
    };
  }
  return {
    id: msg.id,
    username: msg.username,
    displayName: msg.display_name || msg.tags?.['display-name'] || msg.username,
    color: msg.color || msg.tags?.color || '#9147FF',
    content: msg.content,
    ...(msg.segments ? { segments: msg.segments } : {}),
    inHistory: true,
  };
}

/**
 * The thread's first message after it left chat. The click's context names
 * the clicked reply's parent; that is the first message only when the parent
 * started the thread. Otherwise the parent is a reply listed below, and the
 * first message's author comes from the thread tags, its words unknown.
 */
function standInRoot(rootId: string, parentMsgId: string, context?: ReplyClickContext): ReplyThreadEntry {
  const parentIsRoot = !context?.threadParentMsgId || context.threadParentMsgId === parentMsgId;
  const login = parentIsRoot ? context?.parentUserLogin : context?.threadParentUserLogin;
  const shown = parentIsRoot ? context?.parentDisplayName : context?.threadParentDisplayName;
  return {
    id: rootId,
    username: login || shown?.toLowerCase() || '',
    displayName: shown || login || t('chat-thread-earlier-message'),
    color: '',
    content: (parentIsRoot && context?.parentMsgBody) || t('chat-thread-left-chat'),
    inHistory: false,
  };
}

export function collectReplyThread(
  messages: Array<BackendChatMessage | string>,
  parentMsgId: string,
  context?: ReplyClickContext,
): ReplyThreadView {
  const rootId = context?.threadParentMsgId || parentMsgId;
  if (!rootId) {
    return {
      rootId: '',
      root: standInRoot('', parentMsgId, context),
      replies: [],
      shouldOpenDrawer: true,
    };
  }
  let rootEntry: ReplyThreadEntry | null = null;
  const replies: ReplyThreadEntry[] = [];
  const seen = new Set<string>();

  for (const msg of messages) {
    const id = messageIdOf(msg);
    if (!id || seen.has(id)) continue;

    if (id === rootId) {
      rootEntry = toThreadEntry(msg);
      seen.add(id);
      continue;
    }

    const msgParent = replyParentIdOf(msg) || undefined;
    const msgThreadRoot = replyThreadRootIdOf(msg) || undefined;
    const belongs =
      msgThreadRoot === rootId ||
      msgParent === rootId ||
      (!!parentMsgId && msgParent === parentMsgId) ||
      (!!parentMsgId && id === parentMsgId && id !== rootId);

    if (belongs) {
      const entry = toThreadEntry(msg);
      if (entry) {
        replies.push(entry);
        seen.add(id);
      }
    }
  }

  const root: ReplyThreadEntry = rootEntry ?? standInRoot(rootId, parentMsgId, context);

  return {
    rootId,
    root,
    replies,
    shouldOpenDrawer: !root.inHistory || replies.length >= 2,
  };
}

export const LOCAL_MESSAGE_ID_PREFIX = 'local-';
export const KICK_LOCAL_MESSAGE_ID_PREFIX = 'kick-local-';

export function isRealMessageId(id: string | null | undefined): id is string {
  return (
    !!id &&
    !id.startsWith(LOCAL_MESSAGE_ID_PREFIX) &&
    !id.startsWith(KICK_LOCAL_MESSAGE_ID_PREFIX)
  );
}

/**
 * Read a reply thread from the rows of one chat in the buffer (`inScope` picks
 * them in a merged feed), with the ids of every row read so `mergeThread` can
 * tell which shown entries are still live.
 */
export function readReplyThread(
  messages: Array<BackendChatMessage | string>,
  parentMsgId: string,
  context?: ReplyClickContext,
  inScope?: (id: string) => boolean,
): { view: ReplyThreadView; liveIds: Set<string> } {
  const scoped: Array<BackendChatMessage | string> = [];
  const liveIds = new Set<string>();
  for (const msg of messages) {
    const id = messageIdOf(msg);
    if (!id || (inScope && !inScope(id))) continue;
    scoped.push(msg);
    liveIds.add(id);
  }
  return { view: collectReplyThread(scoped, parentMsgId, context), liveIds };
}

/**
 * The root of the thread a message heads or sits in, when the buffer holds a
 * reply to it; null when nothing replied to it.
 */
export function repliedThreadRootOf(
  messages: Array<BackendChatMessage | string>,
  messageId: string,
  inScope?: (id: string) => boolean,
): string | null {
  if (!messageId) return null;
  let ownRoot: string | undefined;
  let replied = false;
  for (const msg of messages) {
    const id = messageIdOf(msg);
    if (!id || (inScope && !inScope(id))) continue;
    if (id === messageId) {
      if (ownRoot === undefined) ownRoot = replyThreadRootIdOf(msg) || replyParentIdOf(msg);
      continue;
    }
    if (replyParentIdOf(msg) === messageId || replyThreadRootIdOf(msg) === messageId) replied = true;
  }
  return replied ? ownRoot || messageId : null;
}

/**
 * Fold a fresh read of a reply thread into the one already shown. Replies that
 * scrolled out of the buffer stay, ahead of the live ones (they are older);
 * the live buffer decides everything else. The user's own row under its
 * provisional id leaves the buffer when the platform stamps its real id on it
 * (the stamped row arrives in `next`) or refuses it, so a provisional entry
 * missing from the buffer is dropped rather than kept as scrolled out.
 */
export function mergeThread(
  prev: ReplyThreadView | null,
  next: ReplyThreadView,
  liveIds: ReadonlySet<string>,
): ReplyThreadView {
  if (!prev || prev.rootId !== next.rootId) return next;
  const fresh = new Set(next.replies.map((entry) => entry.id));
  const seenScrolled = new Set<string>();
  const scrolledOut = prev.replies
    .filter((entry) => {
      if (
        entry.id === next.rootId ||
        fresh.has(entry.id) ||
        liveIds.has(entry.id) ||
        !isRealMessageId(entry.id) ||
        seenScrolled.has(entry.id)
      ) {
        return false;
      }
      seenScrolled.add(entry.id);
      return true;
    })
    .map((entry) => (entry.inHistory ? { ...entry, inHistory: false } : entry));
  const root = next.root.inHistory
    ? next.root
    : prev.root.inHistory
      ? { ...prev.root, inHistory: false }
      : prev.root;
  return { ...next, root, replies: [...scrolledOut, ...next.replies] };
}
