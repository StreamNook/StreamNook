// Turns a Twitch category into the activity line shown in live notifications.
// Games read naturally as "Playing <game>", but Twitch's non-game categories
// (Just Chatting, IRL, Music, ASMR, ...) don't, so those get a fitting verb.
// Keyed by the exact Twitch category display name; to add or reword one, edit
// this map. Anything not listed is assumed to be a game and uses "Playing".
import type { TranslateFn } from '../i18n';

const CATEGORY_ACTIVITY_KEYS: Record<string, string> = {
  'Just Chatting': 'live-activity-just-chatting',
  IRL: 'live-activity-irl',
  'Pools, Hot Tubs, and Beaches': 'live-activity-irl',
  'Travel & Outdoors': 'live-activity-travel',
  Music: 'live-activity-music',
  ASMR: 'live-activity-asmr',
  Art: 'live-activity-art',
  'Makers & Crafting': 'live-activity-makers',
  'Food & Drink': 'live-activity-food',
  'Beauty & Body Art': 'live-activity-beauty',
  'Fitness & Health': 'live-activity-fitness',
  'Talk Shows & Podcasts': 'live-activity-talk',
  'Special Events': 'live-activity-special-events',
  'Watch Party': 'live-activity-watch-party',
  Sports: 'live-activity-sports',
  'Science & Technology': 'live-activity-tech',
  'Software and Game Development': 'live-activity-coding',
  'Co-working & Studying': 'live-activity-coworking',
  Politics: 'live-activity-politics',
  'Animals, Aquariums, and Zoos': 'live-activity-animals',
};

export function liveActivityText(category: string | null | undefined, t: TranslateFn): string | null {
  const name = category?.trim();
  if (!name) return null;
  const key = CATEGORY_ACTIVITY_KEYS[name];
  return key ? t(key) : t('live-activity-playing', { game: name });
}
