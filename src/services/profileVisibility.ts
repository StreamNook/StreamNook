// What a member can hide from their public profile, one switch per stat, and
// the rules for reading and saving those choices. Stored in
// `user_profile_prefs.hidden_sections`; older apps saved one key per SECTION, and
// a section key on its own still hides the whole section.

export type ProfileStatKey =
  | 'hours'
  | 'roast_line'
  | 'twitch_age'
  | 'followers'
  | 'account_type'
  | 'messages'
  | 'streams'
  | 'favorite_channel'
  | 'subs_gifted'
  | 'cosmetics'
  | 'member_rank'
  | 'emotes'
  | 'accolades'
  | 'views'
  | 'joined'
  | 'relics'
  | 'badge_collection'
  | 'paints'
  | 'watch_platforms'
  | 'watch_rhythm'
  | 'watch_week'
  | 'watch_streak';

export interface ProfileVisibilityGroup {
  label: string;
  labelKey: string;
  /** The section key older apps saved for this group, when there was one. */
  sectionKey: string | null;
  items: Array<{ key: ProfileStatKey; label: string; labelKey: string }>;
}

export const PROFILE_VISIBILITY_GROUPS: ProfileVisibilityGroup[] = [
  {
    label: 'Hours watched',
    labelKey: 'profile-visibility-hours-watched',
    sectionKey: 'roast',
    items: [
      { key: 'hours', label: 'Hours watched', labelKey: 'profile-visibility-hours-watched' },
      { key: 'roast_line', label: 'The line about your hours', labelKey: 'profile-visibility-roast-line' },
    ],
  },
  {
    label: 'Twitch',
    labelKey: 'profile-visibility-twitch',
    sectionKey: 'twitch',
    items: [
      { key: 'twitch_age', label: 'Twitch account age', labelKey: 'profile-visibility-twitch-age' },
      { key: 'followers', label: 'Followers', labelKey: 'profile-visibility-followers' },
      { key: 'account_type', label: 'Account type', labelKey: 'profile-visibility-account-type' },
    ],
  },
  {
    label: 'Lifetime',
    labelKey: 'profile-visibility-lifetime',
    sectionKey: 'lifetime',
    items: [
      { key: 'messages', label: 'Messages sent', labelKey: 'profile-visibility-messages-sent' },
      { key: 'streams', label: 'Streams watched', labelKey: 'profile-visibility-streams-watched' },
      { key: 'favorite_channel', label: 'Top channels', labelKey: 'profile-visibility-top-channels' },
      { key: 'subs_gifted', label: 'Subs gifted', labelKey: 'profile-visibility-subs-gifted' },
      { key: 'cosmetics', label: 'Cosmetics count', labelKey: 'profile-visibility-cosmetics-count' },
      { key: 'member_rank', label: 'Member rank', labelKey: 'profile-visibility-member-rank' },
    ],
  },
  {
    label: 'Top emotes',
    labelKey: 'profile-visibility-top-emotes',
    sectionKey: 'emotes',
    items: [{ key: 'emotes', label: 'Top emotes', labelKey: 'profile-visibility-top-emotes' }],
  },
  {
    label: 'Accolades',
    labelKey: 'profile-visibility-accolades',
    sectionKey: 'accolades',
    items: [{ key: 'accolades', label: 'Accolades', labelKey: 'profile-visibility-accolades' }],
  },
  {
    label: 'Profile views',
    labelKey: 'profile-visibility-profile-views',
    sectionKey: 'views',
    items: [{ key: 'views', label: 'Profile views', labelKey: 'profile-visibility-profile-views' }],
  },
  {
    label: 'Collection',
    labelKey: 'profile-visibility-collection',
    sectionKey: null,
    items: [
      { key: 'joined', label: 'When you joined StreamNook', labelKey: 'profile-visibility-joined' },
      { key: 'relics', label: 'Relics', labelKey: 'profile-visibility-relics' },
      { key: 'badge_collection', label: 'Badge collection', labelKey: 'profile-visibility-badge-collection' },
      { key: 'paints', label: '7TV paints', labelKey: 'profile-visibility-paints' },
    ],
  },
  {
    label: 'How you watch',
    labelKey: 'profile-visibility-how-you-watch',
    sectionKey: null,
    items: [
      { key: 'watch_platforms', label: 'Hours by platform', labelKey: 'profile-visibility-watch-platforms' },
      { key: 'watch_rhythm', label: 'Your day and rhythm', labelKey: 'profile-visibility-watch-rhythm' },
      { key: 'watch_week', label: 'Your week', labelKey: 'profile-visibility-watch-week' },
      { key: 'watch_streak', label: 'Longest streak', labelKey: 'profile-visibility-watch-streak' },
    ],
  },
];

/** The catalog this build knows. A save sends it, so the site can tell an older
 *  client (which does not know the newer keys, and would drop them on save) from
 *  one that chose to show them. Bump it with every key added below. */
export const VISIBILITY_CATALOG = 2;

/** Keys added in catalog 2. An older client's save keeps these as stored. */
export const ADDED_IN_CATALOG_2: readonly ProfileStatKey[] = [
  'watch_platforms',
  'watch_rhythm',
  'watch_week',
  'watch_streak',
];

const SECTION_OF = new Map<string, string>();
const STATS_OF = new Map<string, ProfileStatKey[]>();
for (const g of PROFILE_VISIBILITY_GROUPS) {
  if (!g.sectionKey) continue;
  STATS_OF.set(
    g.sectionKey,
    g.items.map((i) => i.key),
  );
  for (const i of g.items) if (i.key !== g.sectionKey) SECTION_OF.set(i.key, g.sectionKey);
}

export const PROFILE_VISIBILITY_KEYS: ReadonlySet<string> = new Set([
  ...PROFILE_VISIBILITY_GROUPS.flatMap((g) => g.items.map((i) => i.key)),
  ...STATS_OF.keys(),
]);

export function isStatHidden(stored: readonly string[], stat: ProfileStatKey): boolean {
  if (stored.includes(stat)) return true;
  const section = SECTION_OF.get(stat);
  if (!section || !stored.includes(section)) return false;
  // The section key hides the whole section only when none of its stats were
  // saved on their own (the way older apps saved it).
  return !(STATS_OF.get(section) ?? []).some((k) => stored.includes(k));
}

export function hiddenStats(stored: readonly string[]): Set<ProfileStatKey> {
  const out = new Set<ProfileStatKey>();
  for (const g of PROFILE_VISIBILITY_GROUPS) for (const i of g.items) if (isStatHidden(stored, i.key)) out.add(i.key);
  return out;
}

/** What to save for a set of hidden stats: the stats, plus the older section
 *  key for any section with a stat hidden, so older apps hide that section. */
export function storedKeys(hidden: ReadonlySet<ProfileStatKey>): string[] {
  const out = new Set<string>(hidden);
  for (const g of PROFILE_VISIBILITY_GROUPS) {
    if (g.sectionKey && g.items.some((i) => hidden.has(i.key))) out.add(g.sectionKey);
  }
  return [...out];
}

/** The stored list after one stat is switched. Keys this build does not know (a
 *  newer catalog's) are kept as stored, so switching one stat never shows a part
 *  a newer app hid. */
export function toggleStat(stored: readonly string[], stat: ProfileStatKey): string[] {
  const hidden = hiddenStats(stored);
  if (hidden.has(stat)) hidden.delete(stat);
  else hidden.add(stat);
  const unknown = stored.filter((k) => !PROFILE_VISIBILITY_KEYS.has(k));
  return [...new Set([...storedKeys(hidden), ...unknown])];
}
