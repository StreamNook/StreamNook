// The Recap story's wire shapes, mirrored from Rust (PLAN 7.0):
// src-tauri/src/services/twitch_recap_story.rs (the answer and its cards) and
// src-tauri/src/commands/recap.rs (sharing). Field names are snake_case on the
// wire; an `Option` arrives as null. Rust words every title and number text.
import type { PaintV4 } from '../services/paintStyle';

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

/** StreamNook's own most watched channel (Rust `StreamNookFavorite`). */
export interface StreamNookFavorite {
  name: string;
  login: string;
  /** "312 hours". */
  hours_text: string;
  /** Resolved directly by Rust so it still shows when the channel is outside Twitch's annual top five. */
  avatar_url?: string | null;
}

/** StreamNook's own part of the story (Rust `recap_streamnook::StreamNookRecap`):
 *  all-time counts, so only the newest year's story carries it. */
export interface StreamNookRecap {
  /** "1,204". */
  hours_text: string;
  /** "hours watched on StreamNook". */
  hours_label: string;
  /** One of the profile card's lines about these hours. */
  roast: string | null;
  /** "Member #1,234". */
  member_text: string | null;
  /** Streams, messages, points collected, accolades; zeros left out. */
  stats: RecapStat[];
  favorite: StreamNookFavorite | null;
  emotes: RecapEmote[];
  /** "312 different emotes, 4,210 uses". */
  emotes_text: string | null;
}

/** One tile of the meme wall (Rust `recap_memes::RecapMeme`). */
export interface RecapMeme {
  id: string;
  text: string;
  /** Moving when lit, its first frame when dim. */
  image_url: string;
  /** Its first frame as a PNG: the fallback. */
  still_url: string;
  /** "1,520 uses"; null when never sent. */
  count_text: string | null;
}

/** The meme page (Rust `recap_memes::RecapMemes`): chat's top 7TV emotes, the
 *  ones you sent lit, and a verdict. */
export interface RecapMemes {
  /** "7". */
  known_text: string;
  /** "of chat's top 30 emotes are in your vocabulary". */
  known_label: string;
  /** "Chronically online". */
  verdict: string;
  verdict_line: string;
  verdict_emote: RecapEmote | null;
  wall: RecapMeme[];
  go_to: RecapEmote | null;
  trending: RecapMeme[];
}

/** A badge to show (Rust `recap_collection::RecapBadge`). */
export interface RecapBadge {
  id: string;
  name: string;
  image_url: string;
}

/** The collection page (Rust `recap_collection::RecapCollection`): what came
 *  out in the year and is yours now. */
export interface RecapCollection {
  /** "17": Twitch badges and 7TV cosmetics new in the year, together. */
  haul_text: string;
  /** "new in your collection". */
  haul_label: string;
  /** The collector rank: "Hoarder". */
  rank: string;
  rank_line: string;
  /** The 7TV emote beside the title, by its story decor name ("EZ"). Older
   *  answers have none. */
  rank_emote?: string;
  twitch: {
    /** "12". */
    count_text: string;
    /** "new Twitch badges", after the count. */
    label: string;
    /** "48 of 612 collected". */
    total_text: string;
    badges: RecapBadge[];
    rarest: { badge: RecapBadge; line: string } | null;
  } | null;
  seventv: {
    count_text: string;
    /** "new on 7TV", after the count. */
    label: string;
    /** "3 paints, 2 badges". */
    split_text: string;
    /** "14 paints and 6 badges in all". */
    total_text: string;
    /** 7TV's own paint definitions, as chat draws them. */
    paints: PaintV4[];
    badges: RecapBadge[];
  } | null;
  accolades: RecapStat | null;
  /** Your place among the members who opened this year's Recap. */
  standing: {
    /** "#4" or "Top 3%". */
    place_text: string;
    /** "Top ten collector on StreamNook". */
    line: string;
    /** "Among StreamNook members who opened their 2025 Recap". */
    note: string;
  } | null;
  /** "14" "months supporting StreamNook". */
  supporter: RecapStat | null;
}

/** A page of the story before the share card: one of Twitch's cards, or one of
 *  StreamNook's (drawn from `story.streamnook` and `story.memes`). */
export type RecapPage =
  | RecapCard
  | { kind: 'hours_math' }
  | { kind: 'collection' }
  | { kind: 'streamnook_hours' }
  | { kind: 'streamnook_stats' }
  | { kind: 'streamnook_memes' };

/** The "in other words" page (Rust `recap_hours_math::HoursMath`). */
export interface RecapHoursMath {
  /** "862 hours is". */
  lead: string;
  /** One of the profile card's lines about these hours. */
  roast: string;
  /** Days, movies, seasons, flights or work weeks; each two or more. */
  lines: RecapStat[];
}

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
  /** StreamNook's part, after Twitch's cards; absent on past years' stories. */
  streamnook?: StreamNookRecap | null;
  /** The year's hours in other words, the page after the intro. */
  hours_math?: RecapHoursMath | null;
  /** The meme page, with StreamNook's part only. */
  memes?: RecapMemes | null;
  /** The badges and paints new in the year that are yours; any year. */
  collection?: RecapCollection | null;
  /** The emotes the story pokes fun with (PepeLaugh, PepePoint, KEKW,
   *  OMEGALUL, ICANT) and the haul card's rank emotes, by name. */
  decor?: RecapEmote[];
}

export type RecapStoryAnswer =
  | { state: 'ready'; story: RecapStory }
  | { state: 'not_ready' }
  | { state: 'signed_out' }
  | { state: 'account_mismatch' }
  | { state: 'failed' };

export type RecapAnswerState = RecapStoryAnswer['state'];

/** Which picture a share sends: Twitch's own image, or one StreamNook draws
 *  (`ours` is the Twitch Recap picture, `streamnook` StreamNook's own, `both`
 *  the two together). */
export type ShareImage = 'twitch' | 'ours' | 'streamnook' | 'both';
export type ShareAction = 'copy' | 'save' | 'share' | 'link';
export type ShareResult = 'copied' | 'saved' | 'shared' | 'link_copied';

/** `recap_share_preview`: our picture as Rust drew and keeps it. */
export interface RecapSharePreview {
  /** `data:image/png;base64,...`: the very PNG a share of ours sends. */
  data_url: string;
}

/** One year on the Recap shelf (Rust `twitch_recap::RecapShelfYear`), newest
 *  first: a year the story can open, any day of the year. */
export interface RecapShelfYear {
  year: number;
  /** Rust's words: "862 hours watched". */
  hours_text: string;
  /** The newest year, in its season (1 December to 15 January): the profile
   *  and the You tab lead with it. */
  fresh: boolean;
}

export interface ShareOutcome {
  result: ShareResult;
  path: string | null;
}
