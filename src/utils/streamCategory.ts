// What a stream's category label opens, and how Home gets there. TypeScript on
// purpose: the answer is Home's navigation state and a Rust call would only add
// a round trip per render. Twitch opens by id, or by name when the row has no
// id; another platform opens only with its own id, since a name cannot address a Kick category.

import type { TranslateFn } from '../i18n';
import type { TwitchCategory, TwitchStream } from '../types';
// Value imports carry the .ts extension, matching the other tested utils.
import { PROVIDER_WATCH, type ProviderCategory, type ProviderId } from '../types/providers.ts';
import { streamProvider } from './streamProvider.ts';

export type StreamCategoryTarget =
  | { kind: 'twitch'; category: TwitchCategory }
  | { kind: 'provider'; category: ProviderCategory };

type Row = Pick<TwitchStream, 'provider' | 'game_id' | 'game_name'>;

export function streamCategoryTarget(stream: Row | null | undefined): StreamCategoryTarget | null {
  const name = stream?.game_name?.trim();
  if (!stream || !name) return null;
  const provider = streamProvider(stream);
  const id = stream.game_id?.trim() || '';
  if (provider === 'twitch') {
    return { kind: 'twitch', category: { id, name, box_art_url: '' } };
  }
  if (PROVIDER_WATCH[provider]?.browse !== 'categories' || !id) return null;
  return {
    kind: 'provider',
    category: { provider, id, name, thumbnail: '', viewer_count: 0, channel_count: 0 },
  };
}

/** The target for what the player shows. Clips and VODs carry a placeholder
 *  name ("Twitch Clip"), so they open nothing; the offline room's broadcast
 *  keeps the channel's live id beside the VOD's own name, so it goes by name. */
export function currentCategoryTarget(
  stream: Row | null | undefined,
  mediaType: 'live' | 'clip' | 'video' | 'offline_chat' | null,
): StreamCategoryTarget | null {
  if (!stream) return null;
  if (mediaType === 'live') return streamCategoryTarget(stream);
  if (mediaType === 'offline_chat') return streamCategoryTarget({ ...stream, game_id: undefined });
  return null;
}

export type CategoryNavigation =
  | {
      platform: 'twitch' | null;
      patch: {
        homeActiveTab: 'category';
        homeSelectedCategory: TwitchCategory;
        homeLastExitedCategory: null;
        homeCategoryTab: 'live';
      };
    }
  | {
      platform: ProviderId | null;
      patch: {
        homeActiveTab: 'browse';
        homeProviderCategory: ProviderCategory;
        homeLastExitedProviderCategory: null;
      };
    };

/** How the store opens a target: the platform to switch to first (null when
 *  the current one already shows it), then the state to set. Opening is a new
 *  destination, so the forward step goes, and a category always opens on Live. */
export function categoryNavigation(
  target: StreamCategoryTarget,
  activePlatform: ProviderId | 'all',
): CategoryNavigation {
  if (target.kind === 'twitch') {
    return {
      platform: activePlatform === 'all' || activePlatform === 'twitch' ? null : 'twitch',
      patch: {
        homeActiveTab: 'category',
        homeSelectedCategory: target.category,
        homeLastExitedCategory: null,
        homeCategoryTab: 'live',
      },
    };
  }
  return {
    platform: activePlatform === target.category.provider ? null : target.category.provider,
    patch: {
      homeActiveTab: 'browse',
      homeProviderCategory: target.category,
      homeLastExitedProviderCategory: null,
    },
  };
}

/** What Home keys a category selection by: its id, or its lowercased name when it has none. */
export function categorySelectionKey(c: { id: string; name: string }): string {
  return c.id || c.name.toLowerCase();
}

/**
 * True when a different category is now selected than the one Home loaded for.
 * An empty or missing loaded key is not a reload: the first pass adopts the
 * selection and the remount fetch runs.
 */
export function categoryNeedsReload(
  loadedKey: string | null,
  selected: { id: string; name: string } | null,
): boolean {
  if (!loadedKey || !selected) return false;
  return categorySelectionKey(selected) !== loadedKey;
}

/**
 * True for the pass that follows an answer filling a nameless selection: same
 * key, the name was empty and now is not. That pass fetches only what needs the
 * name; the streams are already loading or landed.
 */
export function categoryFillOnly(
  prev: { key: string; name: string } | null,
  selected: { id: string; name: string } | null,
): boolean {
  if (!prev || !selected || prev.key === '') return false;
  return prev.key === categorySelectionKey(selected) && prev.name === '' && selected.name !== '';
}

/**
 * The note an empty category tab shows. A nameless category (a link before its
 * answer) must not read the empty name, so it gets the wording without one.
 * `tagCount` only chooses "that tag" or "those tags" for the tag-filter note.
 */
export function categoryNote(
  kind: 'live' | 'tags' | 'clips' | 'videos',
  name: string,
  t: TranslateFn,
  tagCount = 2,
): string {
  if (!name) {
    if (kind === 'clips') return t('stream-category-no-clips-anon');
    if (kind === 'videos') return t('stream-category-no-videos-anon');
    return t('stream-category-no-live-anon');
  }
  if (kind === 'clips') return t('stream-category-no-clips', { name });
  if (kind === 'videos') return t('stream-category-no-videos', { name });
  if (kind === 'tags') {
    return t('stream-category-no-tags', { name, count: tagCount });
  }
  return t('stream-category-no-live', { name });
}
