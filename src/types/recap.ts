// The Recap story's wire shapes, mirrored from Rust (PLAN 7.0):
// src-tauri/src/services/twitch_recap_story.rs (the answer and its cards) and
// src-tauri/src/commands/recap.rs (sharing). Field names are snake_case on the
// wire; an `Option` arrives as null. Rust words every title and number text.

export type EmoteState = 'granted' | 'available' | 'none';

export interface ShareableImage {
  card_id: string;
  locale: string;
  url: string;
}

export interface RecapShare {
  /** Twitch's own share images, the summary first. Often empty. */
  twitch_images: ShareableImage[];
  link: string;
  emote: EmoteState;
}

export interface RecapChannel {
  login: string;
  name: string;
  avatar_url: string | null;
  line: string | null;
}

export interface RecapCategory {
  name: string;
  art_url: string | null;
  top_line: string | null;
}

export interface RecapEmote {
  id: string;
  text: string;
  image_url: string;
  count_text: string;
}

export interface RecapStat {
  key: string;
  value_text: string;
  label: string;
}

export interface RecapClip {
  url: string;
  title: string;
  thumb_url: string | null;
  views_text: string;
}

export interface RecapYearBar {
  year: number;
  hours_text: string;
  fraction: number;
}

export type RecapCard =
  | { kind: 'intro'; title: string; hours_text: string; days_text: string | null }
  | { kind: 'channels'; title: string; channels: RecapChannel[] }
  | { kind: 'categories'; title: string; categories: RecapCategory[] }
  | { kind: 'chat'; title: string; messages_text: string; emotes: RecapEmote[] }
  | { kind: 'community'; title: string; stats: RecapStat[]; top_clip: RecapClip | null }
  | { kind: 'thank_you'; title: string; streamer_name: string; mp4_url: string; webm_url: string | null }
  | { kind: 'years'; title: string; bars: RecapYearBar[] };

export type RecapCardKind = RecapCard['kind'];

export interface RecapStory {
  year: number;
  /** Newest first. */
  years: number[];
  name: string;
  login: string;
  avatar_url: string | null;
  /** Empty cards are left out; the shells draw the share card last. */
  cards: RecapCard[];
  share: RecapShare;
}

export type RecapStoryAnswer =
  | { state: 'ready'; story: RecapStory }
  | { state: 'not_ready' }
  | { state: 'signed_out' }
  | { state: 'account_mismatch' }
  | { state: 'failed' };

export type RecapAnswerState = RecapStoryAnswer['state'];

export type ShareImage = 'twitch' | 'ours';
export type ShareAction = 'copy' | 'save' | 'share' | 'link';
export type ShareResult = 'copied' | 'saved' | 'shared' | 'link_copied';

/** `recap_share_preview`: our picture as Rust drew and keeps it. */
export interface RecapSharePreview {
  /** `data:image/png;base64,...`: the very PNG a share of ours sends. */
  data_url: string;
}

export interface ShareOutcome {
  result: ShareResult;
  path: string | null;
}
