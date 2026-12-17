// The signed-in account's Twitch emote catalog standing, built in Rust
// (services/emote_standing.rs & services/emote_alerts.rs): limited-time global
// emotes earnable now, earned recently, every owned global kind, channel emotes
// folded last, waiting Emote drops alerts, and cached Rewards section counts.
import { invoke } from '@tauri-apps/api/core';
import type { MissingNow } from '../mobile/rewards/rewardsModel';

export const EMOTE_STANDING_CHANGED_EVENT = 'emote-standing-changed';
export const EMOTE_ALERTS_PENDING_EVENT = 'emote-alerts-pending';

export type EmoteRefresh = 'none' | 'if_stale' | 'now';

export type EmoteKind =
  | 'drops'
  | 'legendary'
  | 'hype_train'
  | 'events'
  | 'two_factor'
  | 'prime'
  | 'turbo'
  | 'channel';

export type TileState = 'yours' | 'earnable' | 'locked';

export type OwnedState = 'fresh' | 'stale' | 'failed' | 'loading';

export interface CatalogEmote {
  id: string;
  name: string;
  /** Only set when not the emote's own Twitch CDN image for `id`. */
  image?: string;
  animated?: boolean;
  state: TileState;
  tier?: string;
}

export interface EmoteGroup {
  kind: EmoteKind;
  title: string;
  how_to: string;
  owned: number;
  owned_line: string;
  tiles: CatalogEmote[];
}

export interface ChannelGroup {
  owner_id: string;
  name: string;
  count: number;
  tiles: CatalogEmote[];
}

export interface ChannelFold {
  title: string;
  how_to: string;
  count: number;
  channels: ChannelGroup[];
}

export interface EarnedEmote {
  key: string;
  title: string;
  image: string;
  game: string;
  earned_ms: number;
}

export interface EmoteStanding {
  state: 'signed_out' | 'loading' | 'failed' | 'none' | 'list';
  signed_in: boolean;
  drops_signed_in: boolean;
  refreshing: boolean;
  owned_state: OwnedState;
  campaigns_ready: boolean;
  strip: MissingNow;
  strip_title: string;
  stale_note: string | null;
  empty_line: string | null;
  earned_title: string;
  earned: EarnedEmote[];
  groups: EmoteGroup[];
  channel_fold: ChannelFold;
  owned_total: number;
  owned_line: string;
  earnable_count: number;
  next_change_ms: number | null;
}

export interface EmoteAlertView {
  id: string;
  kind: 'new' | 'closing';
  title: string;
  body: string;
  image_url: string;
  action_label: string;
  tab: string;
}

export interface RewardsCounts {
  drops: number | null;
  badges: number | null;
  emotes: number | null;
}

/** Twitch CDN image for an owned emote id when `tile.image` is omitted. */
export function emoteCdnUrl(id: string): string {
  return `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/2.0`;
}

export function emoteTileImage(tile: Pick<CatalogEmote, 'id' | 'image'>): string {
  return tile.image || emoteCdnUrl(tile.id);
}

// Keyed by locale so a language switch never paints cached words from the
// previous locale. Newest-request-wins prevents out-of-order answers from
// regressing the view.
let cachedLocale: string | null = null;
let lastStanding: EmoteStanding | null = null;
let requestSeq = 0;
let storedSeq = 0;

export function getLastEmoteStanding(locale: string): EmoteStanding | null {
  return cachedLocale === locale ? lastStanding : null;
}

export function clearEmoteStandingCache(): void {
  cachedLocale = null;
  lastStanding = null;
  storedSeq = requestSeq;
}

export function getEmoteStanding(refresh: EmoteRefresh = 'none', locale?: string): Promise<EmoteStanding> {
  const seq = ++requestSeq;
  return invoke<EmoteStanding | null>('get_emote_standing', { refresh }).then((standing) => {
    if (standing && seq > storedSeq) {
      storedSeq = seq;
      lastStanding = standing;
      if (locale) cachedLocale = locale;
    }
    return standing as EmoteStanding;
  });
}

export function takeEmoteAlerts(): Promise<EmoteAlertView[]> {
  return invoke<EmoteAlertView[]>('take_emote_alerts');
}

export function getRewardsCounts(): Promise<RewardsCounts> {
  return invoke<Partial<RewardsCounts> | null>('get_rewards_counts').then((raw) => ({
    drops: typeof raw?.drops === 'number' ? raw.drops : null,
    badges: typeof raw?.badges === 'number' ? raw.badges : null,
    emotes: typeof raw?.emotes === 'number' ? raw.emotes : null,
  }));
}
