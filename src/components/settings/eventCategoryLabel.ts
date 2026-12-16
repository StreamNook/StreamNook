// Chat event category names, translated where the app shows them (Chat
// settings). The English words stay in overlayConfig, which is synced to the
// English-only overlay site, so translation happens here, at the read site.
import type { TranslateFn } from '../../i18n';
import type { ProviderId } from '../../types/providers';
import { EVENT_CATEGORIES, PROVIDER_CATEGORY_LABELS, type EventCategory } from '../overlay/overlayConfig';

export const EVENT_CATEGORY_KEYS: Record<EventCategory, string> = {
  subscription: 'chat-event-category-subscription',
  gift: 'chat-event-category-gift',
  raid: 'chat-event-category-raid',
  cheer: 'chat-event-category-cheer',
  milestone: 'chat-event-category-milestone',
  redemption: 'chat-event-category-redemption',
  follow: 'chat-event-category-follow',
  announcement: 'chat-event-category-announcement',
  legendary: 'chat-event-category-legendary',
};

export const PROVIDER_CATEGORY_KEYS: Partial<Record<ProviderId, Partial<Record<EventCategory, string>>>> = {
  twitch: { cheer: 'chat-event-category-twitch-cheer' },
  youtube: { cheer: 'chat-event-category-youtube-cheer' },
  tiktok: { cheer: 'chat-event-category-tiktok-cheer' },
};

export function eventCategoryLabel(t: TranslateFn, category: EventCategory, provider?: ProviderId): string {
  const providerKey = provider ? PROVIDER_CATEGORY_KEYS[provider]?.[category] : undefined;
  const providerWord = provider ? PROVIDER_CATEGORY_LABELS[provider]?.[category] : undefined;
  if (providerKey && providerWord) return t.or(providerKey, providerWord);
  return t.or(EVENT_CATEGORY_KEYS[category], EVENT_CATEGORIES.find((c) => c.id === category)?.label ?? category);
}
