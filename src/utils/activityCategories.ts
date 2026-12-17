import type { CSSProperties } from 'react';
import type { TranslateFn } from '../i18n';
import type { ActivityKind } from '../types/activity';

// Visual grouping for activity events. Each kind maps to a category that drives
// its accent color in the feed, and each kind has a short human label for the
// row. Mirrors the mod-log category pattern so the widget and any future filter
// UI never drift.

export interface ActivityCategory {
  key: string;
  labelKey: string;
  color: string;
  kinds: ActivityKind[];
}

export const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  { key: 'money', labelKey: 'activity-categories-money', color: '#ffb224', kinds: ['bits', 'superchat', 'supersticker', 'rant'] },
  { key: 'sub', labelKey: 'activity-categories-sub', color: '#8e4ec6', kinds: ['sub', 'resub', 'subgift', 'giftbomb', 'membership', 'member_milestone'] },
  { key: 'gift', labelKey: 'activity-categories-gift', color: '#e5484d', kinds: ['gift', 'like'] },
  { key: 'raid', labelKey: 'activity-categories-raid', color: '#f76808', kinds: ['raid', 'host'] },
  { key: 'community', labelKey: 'activity-categories-community', color: '#30a46c', kinds: ['follow', 'join', 'share'] },
  { key: 'channel', labelKey: 'activity-categories-channel', color: '#0091ff', kinds: ['channelpoints', 'hypetrain'] },
  { key: 'stream', labelKey: 'activity-categories-stream', color: '#7c8694', kinds: ['stream_online', 'stream_offline'] },
  { key: 'other', labelKey: 'activity-categories-other', color: '#7c8694', kinds: ['other'] },
];

const KIND_TO_CATEGORY: Record<string, ActivityCategory> = (() => {
  const m: Record<string, ActivityCategory> = {};
  for (const c of ACTIVITY_CATEGORIES) for (const k of c.kinds) m[k] = c;
  return m;
})();

export function categoryForKind(kind: ActivityKind): ActivityCategory {
  return KIND_TO_CATEGORY[kind] ?? ACTIVITY_CATEGORIES[ACTIVITY_CATEGORIES.length - 1];
}

export function colorForKind(kind: ActivityKind): string {
  return categoryForKind(kind).color;
}

const KIND_LABEL_KEY: Record<ActivityKind, string> = {
  follow: 'activity-categories-kind-follow',
  sub: 'activity-categories-kind-sub',
  resub: 'activity-categories-kind-resub',
  subgift: 'activity-categories-kind-subgift',
  giftbomb: 'activity-categories-kind-giftbomb',
  raid: 'activity-categories-kind-raid',
  bits: 'activity-categories-kind-bits',
  superchat: 'activity-categories-kind-superchat',
  supersticker: 'activity-categories-kind-supersticker',
  membership: 'activity-categories-kind-membership',
  member_milestone: 'activity-categories-kind-member-milestone',
  gift: 'activity-categories-kind-gift',
  like: 'activity-categories-kind-like',
  share: 'activity-categories-kind-share',
  join: 'activity-categories-kind-join',
  host: 'activity-categories-kind-host',
  rant: 'activity-categories-kind-rant',
  channelpoints: 'activity-categories-kind-channelpoints',
  hypetrain: 'activity-categories-kind-hypetrain',
  stream_online: 'activity-categories-kind-stream-online',
  stream_offline: 'activity-categories-kind-stream-offline',
  other: 'activity-categories-kind-other',
};

export function labelForKind(kind: ActivityKind, t: TranslateFn): string {
  return t(KIND_LABEL_KEY[kind] ?? 'activity-categories-kind-other');
}

export function activityHighlightStyle(color: string): CSSProperties {
  return { backgroundColor: `${color}14`, borderColor: `${color}66` };
}
