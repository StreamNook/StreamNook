import type { TranslateFn } from '../i18n';
import type { ChatIdentityBadge } from '../types/profileView';

export interface ChannelBadgesResult {
  channel_id: string | null;
  channel_login: string;
  drops_signed_in: boolean;
  has_override: boolean;
  badges: ChatIdentityBadge[];
  channel_exclusive_ids: string[];
  authority_badges: ChatIdentityBadge[];
}

const MAX_CACHE_ENTRIES = 64;
const channelBadgesCache = new Map<string, ChannelBadgesResult>();

export function normalizeChannelLogin(login?: string | null): string {
  return (login ?? '').trim().replace(/^#+/, '').toLowerCase();
}

function cacheKey(userId: string, login: string): string {
  const uid = userId.trim();
  const ch = normalizeChannelLogin(login);
  return uid && ch ? `${uid}:${ch}` : '';
}

export function getCachedChannelBadges(userId: string, login: string): ChannelBadgesResult | null {
  const key = cacheKey(userId, login);
  if (!key) return null;
  const hit = channelBadgesCache.get(key) ?? null;
  if (hit) {
    channelBadgesCache.delete(key);
    channelBadgesCache.set(key, hit);
  }
  return hit;
}

export function setCachedChannelBadges(
  userId: string,
  login: string,
  result: ChannelBadgesResult,
): void {
  const key = cacheKey(userId, login);
  if (!key) return;
  channelBadgesCache.delete(key);
  channelBadgesCache.set(key, result);
  while (channelBadgesCache.size > MAX_CACHE_ENTRIES) {
    const oldest = channelBadgesCache.keys().next().value;
    if (typeof oldest === 'string') {
      channelBadgesCache.delete(oldest);
    } else {
      break;
    }
  }
}

export function clearChannelBadgesCacheForTest(): void {
  channelBadgesCache.clear();
}

export function isApprovalClosedError(err: unknown): boolean {
  return String(err).includes('APPROVAL_CLOSED');
}

export function formatChannelBadgeError(err: unknown, fallbackPrefix: string, t: TranslateFn): string {
  const text = String(err ?? '').trim();
  if (text.includes('NEEDS_DROPS_AUTH')) {
    return t('channel-badges-cache-connect-drops');
  }
  return text ? t('channel-badges-cache-error-detail', { prefix: fallbackPrefix, error: text }) : fallbackPrefix;
}

export function isChannelBadgesResult(value: unknown): value is ChannelBadgesResult {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ChannelBadgesResult>;
  return (
    typeof candidate.channel_login === 'string' &&
    typeof candidate.drops_signed_in === 'boolean' &&
    typeof candidate.has_override === 'boolean' &&
    Array.isArray(candidate.badges) &&
    Array.isArray(candidate.channel_exclusive_ids) &&
    Array.isArray(candidate.authority_badges)
  );
}

export function applyOptimisticChannelBadge(
  prev: ChannelBadgesResult,
  badge: ChatIdentityBadge | null,
): ChannelBadgesResult {
  return {
    ...prev,
    has_override: badge !== null,
    badges: prev.badges.map((b) => ({
      ...b,
      is_selected: badge !== null && b.id === badge.id && b.version === badge.version,
    })),
  };
}

export function applyOptimisticAuthorityBadge(
  prev: ChannelBadgesResult,
  badge: ChatIdentityBadge,
): ChannelBadgesResult {
  return {
    ...prev,
    authority_badges: prev.authority_badges.map((b) => ({
      ...b,
      is_selected: b.id === badge.id && b.version === badge.version,
    })),
  };
}
