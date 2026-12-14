import type { MessageRepeatSettings, RepeatMatchMode } from '../types';
import type { ProviderId } from '../types/providers';
import type { BackendChatMessage } from '../services/twitchChat';
import { parseKey, sliceLookupKey } from './providerKey';

const MAX_KEY_LENGTH = 200;
const MAX_PARTICIPANTS = 20;

export const REPEAT_DEFAULT_COLOR = '#8b8b8b';

export interface RepeatParticipant {
  userId: string;
  displayName: string;
}

export interface RepeatEntry {
  count: number;
  participants: readonly RepeatParticipant[];
}

export interface ProjectRepeatOptions {
  settings?: MessageRepeatSettings;
  localR9k?: boolean;
  isModerator?: boolean;
  isModeratorForChannel?: (channelKey: string) => boolean;
  isLocalR9kForChannel?: (channelKey: string) => boolean;
  perChannel?: boolean;
  viewerUserId?: string | null;
  viewerLogin?: string | null;
  kickViewerLogin?: string | null;
  isRowHidden?: (m: BackendChatMessage) => boolean;
}

export interface RepeatProjection {
  visible: (string | BackendChatMessage)[];
  repeats: ReadonlyMap<string, RepeatEntry>;
}

export const EMPTY_REPEAT_MAP: ReadonlyMap<string, RepeatEntry> = new Map();

export function normalizeForRepeat(content: string, mode: RepeatMatchMode = 'normalized'): string | null {
  if (!content) return null;
  let s = content.trim();
  if (!s) return null;
  if (s.startsWith('/')) return null;

  if (mode === 'normalized') {
    s = s.toLowerCase().replace(/\s+/g, ' ').replace(/[!?.,~]+$/, '').trim();
    if (!s) return null;
  }

  return s.length > MAX_KEY_LENGTH ? s.slice(0, MAX_KEY_LENGTH) : s;
}

export function isPrivilegedChatter(
  badges: Array<{ name: string }> | undefined | null,
): boolean {
  if (!Array.isArray(badges) || badges.length === 0) return false;
  return badges.some(
    (b) => b.name === 'broadcaster' || b.name === 'moderator' || b.name === 'vip',
  );
}

export function sameRepeatEntry(a?: RepeatEntry, b?: RepeatEntry): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.count !== b.count || a.participants.length !== b.participants.length) return false;
  for (let i = 0; i < a.participants.length; i += 1) {
    if (
      a.participants[i].userId !== b.participants[i].userId ||
      a.participants[i].displayName !== b.participants[i].displayName
    ) {
      return false;
    }
  }
  return true;
}

export function parseMessageTimestampMs(m: BackendChatMessage): number | null {
  const tagTs = m.tags?.['tmi-sent-ts']?.trim();
  const raw = tagTs || (typeof m.timestamp === 'string' ? m.timestamp.trim() : '');
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return Number.isFinite(n) ? (n < 1e12 ? n * 1000 : n) : null;
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

interface OpenRun {
  anchorId: string;
  anchorParticipant: RepeatParticipant;
  atMs: number | null;
  count: number;
  followups: RepeatParticipant[];
}

export function projectMessageRepeats(
  messages: (string | BackendChatMessage)[],
  opts: ProjectRepeatOptions = {},
): RepeatProjection {
  const settings = opts.settings;
  const configuredMode = settings?.mode ?? 'off';
  const perChannel = opts.perChannel === true;
  const keepAllWhenMod = settings?.keep_all_when_moderator ?? true;
  const localR9k = opts.localR9k === true;

  if (!perChannel) {
    const mode = localR9k ? (configuredMode === 'label' ? 'label' : 'collapse') : configuredMode;
    const moderatingHere = localR9k ? false : keepAllWhenMod && opts.isModerator === true;
    if (mode === 'off' || moderatingHere) {
      return { visible: messages, repeats: EMPTY_REPEAT_MAP };
    }
  } else if (configuredMode === 'off' && !localR9k && !opts.isLocalR9kForChannel) {
    return { visible: messages, repeats: EMPTY_REPEAT_MAP };
  }

  const matchMode = settings?.match ?? 'normalized';
  const threshold = Math.max(2, settings?.threshold ?? 2);
  const windowMs = Math.max(1, settings?.window_seconds ?? 60) * 1000;
  const exemptPrivileged = settings?.exempt_privileged ?? true;
  const viewerUserId = opts.viewerUserId || null;
  const normViewerLogin = opts.viewerLogin ? opts.viewerLogin.toLowerCase() : null;
  const normKickLogin = opts.kickViewerLogin ? opts.kickViewerLogin.toLowerCase() : null;

  const visible: (string | BackendChatMessage)[] = [];
  const repeats = new Map<string, RepeatEntry>();
  const openRuns = new Map<string, OpenRun>();

  for (const m of messages) {
    if (typeof m === 'string') {
      visible.push(m);
      continue;
    }
    if (opts.isRowHidden?.(m) === true) {
      visible.push(m);
      continue;
    }

    const rawChan = (m.channel ?? '').replace(/^#/, '');
    const pk = parseKey(rawChan);
    const sliceKey = sliceLookupKey((m.provider as ProviderId | undefined) || pk.provider, pk.channel);

    const rowLocalR9k = perChannel
      ? (opts.isLocalR9kForChannel ? opts.isLocalR9kForChannel(sliceKey) : localR9k)
      : localR9k;
    const rowMode = rowLocalR9k
      ? (configuredMode === 'label' ? 'label' : 'collapse')
      : configuredMode;
    const rowIsMod = perChannel
      ? (opts.isModeratorForChannel ? opts.isModeratorForChannel(sliceKey) : opts.isModerator === true)
      : opts.isModerator === true;
    const rowModerating = rowLocalR9k ? false : keepAllWhenMod && rowIsMod;

    if (rowMode === 'off' || rowModerating) {
      visible.push(m);
      continue;
    }

    if (
      Boolean(m.metadata?.msg_type) ||
      Boolean(m.tags?.['custom-reward-id']) ||
      Boolean(m.tags?.['sn-reward-title']) ||
      Boolean(m.tags?.['msg-id']) ||
      m.username === 'System' ||
      Boolean(m.id?.startsWith('system-')) ||
      Boolean(m.automodHeld) ||
      Boolean(m.own_send) ||
      (m.metadata?.bits_amount ?? 0) > 0 ||
      Boolean(m.tags?.['bits']) ||
      m.metadata?.is_mentioned === true ||
      m.metadata?.is_reply_to_me === true
    ) {
      visible.push(m);
      continue;
    }

    const isTwitchRow = !m.provider || m.provider === 'twitch';
    const isViewerOwn = isTwitchRow
      ? (Boolean(viewerUserId) && m.user_id === viewerUserId) ||
        (Boolean(normViewerLogin) && m.username?.toLowerCase() === normViewerLogin)
      : m.provider === 'kick'
        ? Boolean(normKickLogin) && m.username?.toLowerCase() === normKickLogin
        : false;
    if (isViewerOwn) {
      visible.push(m);
      continue;
    }

    if (
      m.tags?.['first-msg'] === '1' ||
      m.metadata?.is_first_message === true ||
      (exemptPrivileged && isPrivilegedChatter(m.badges))
    ) {
      visible.push(m);
      continue;
    }

    const normKey = normalizeForRepeat(m.content ?? '', matchMode);
    if (!normKey) {
      visible.push(m);
      continue;
    }

    const runKey = perChannel ? `${sliceKey}\0${normKey}` : normKey;
    const msgMs = parseMessageTimestampMs(m);
    const existing = openRuns.get(runKey);
    const withinWindow =
      existing !== undefined &&
      (msgMs === null || existing.atMs === null || Math.abs(msgMs - existing.atMs) <= windowMs);

    if (existing && withinWindow) {
      const priorFollowups = existing.followups.slice();
      existing.count += 1;
      existing.atMs =
        msgMs !== null && existing.atMs !== null
          ? Math.max(existing.atMs, msgMs)
          : (msgMs ?? existing.atMs);
      if (existing.followups.length < MAX_PARTICIPANTS) {
        existing.followups.push({
          userId: m.user_id,
          displayName: m.display_name || m.username,
        });
      }
      if (rowMode === 'collapse') {
        if (existing.count >= threshold) {
          repeats.set(existing.anchorId, {
            count: existing.count,
            participants: existing.followups.slice(),
          });
        }
        if (existing.count < threshold) {
          visible.push(m);
        }
      } else {
        visible.push(m);
        if (existing.count >= threshold) {
          repeats.set(m.id, {
            count: existing.count,
            participants: [existing.anchorParticipant, ...priorFollowups].slice(0, MAX_PARTICIPANTS),
          });
        }
      }
    } else {
      openRuns.set(runKey, {
        anchorId: m.id,
        anchorParticipant: {
          userId: m.user_id,
          displayName: m.display_name || m.username,
        },
        atMs: msgMs,
        count: 1,
        followups: [],
      });
      visible.push(m);
    }
  }

  if (visible.length === messages.length && repeats.size === 0) {
    return { visible: messages, repeats: EMPTY_REPEAT_MAP };
  }
  return { visible, repeats };
}
