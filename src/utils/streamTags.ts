// Stream tags (SN-298): the client rules for the watched stream's tag chips,
// the Tag page's picks, its list's one retry and the tag search box. Rust owns
// the tag rules themselves (services/stream_tags.rs: cleaning, lookalikes, the
// typed offer); what lives here is drawing and each screen's own state.
//
// Picks compare by lowercase only, which is Twitch's own tag equality and
// Rust's `pick_key` (`to_lowercase`); both are the Unicode default lowercase.
// Whitespace is Unicode White_Space exactly, which is Rust's
// `char::is_whitespace` (JS `\s` differs: it has U+FEFF and lacks U+0085).
import type { TwitchStream } from '../types';
import type { ProviderId } from '../types/providers';
import type { AppState } from '../stores/AppStore';
import { NO_TAGS, toggleTag, type TagView } from './tagFilter';

/** One Tag page ask. Root `streams` refuses `first` over 30 (Rust clamps to 30 as well). */
export const TAG_PAGE_SIZE = 30;
/** At most this many tags on one Tag page or Tag screen (Rust `MAX_PICKED_TAGS`). */
export const MAX_PAGE_TAGS = 5;
/** The Tag page loads no more past this many rows. */
export const TAG_LIST_CAP = 300;
/** Twitch's longest tag, in code points (Rust counts `chars()`). */
export const MAX_TAG_CHARS = 25;
/** A failed first page asks once more after this long, then shows the error row. */
export const TAG_RETRY_MS = 3000;
/** How long a hint ("Up to 5 tags", an Enter that found nothing) stays. */
export const TAG_HINT_MS = 2000;

/** `tagLineKey`'s separator, U+001F, built from its code so the source holds no raw control byte. */
export const TAG_SEP = String.fromCharCode(31);

/** Unicode White_Space, the set Rust's `char::is_whitespace` removes. */
const TAG_SPACE_CODES: readonly number[] = [
  0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0x85, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005,
  0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000,
];

/** Matches every Unicode White_Space character (global: use only with `replace`). */
export const TAG_SPACE_RE = new RegExp(`[${TAG_SPACE_CODES.map((c) => String.fromCodePoint(c)).join('')}]`, 'gu');

/** The text with every Unicode White_Space character removed: what Rust's `clean_tag` keeps. */
export function stripTagSpace(s: string): string {
  return s.replace(TAG_SPACE_RE, '');
}

/** The words every tag surface uses (desktop Tag page, phone Tag screen, search). */
export const TAG_COPY = {
  pageTitle: 'Streams tagged',
  screenTitle: 'Tags',
  addTag: 'Add a tag',
  searchTags: 'Search tags',
  onScreen: 'Tags on these streams',
  tooMany: 'Up to 5 tags',
  failTitle: "Couldn't load these streams",
  failBody: "Twitch didn't answer. Try again in a moment.",
  tryAgain: 'Try again',
  failMore: "Couldn't load more",
  emptyOne: 'Nobody is live with this tag right now.',
  emptyMany: 'Nobody is live with all of these tags. Remove one to see more.',
  end: 'No more streams with these tags',
  suggestFailed: "Couldn't reach Twitch for tag suggestions",
} as const;

/** What a tag box shows under its field for `TAG_HINT_MS` after an Enter that found nothing. */
export const ENTER_HINT = {
  invalid: 'Tags are letters and numbers, up to 25',
  failed: "Couldn't reach Twitch for tag suggestions",
} as const;

/** A chip's spoken name. */
export function tagChipLabel(tag: string): string {
  return `Show streams tagged ${tag}`;
}

/** The typed row's words in a suggestion list. */
export function typedRowLabel(tag: string): string {
  return `Show streams tagged "${tag}"`;
}

/** Same tags in the same order with the same text. Absent (null or undefined) equals only absent. */
export function sameTags(a: readonly string[] | null | undefined, b: readonly string[] | null | undefined): boolean {
  if (a == null || b == null) return a == null && b == null;
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((t, i) => t === b[i]);
}

/** One key per tag line, order and text kept (chip rows, the Tag page's list and its retry reset on it). */
export function tagLineKey(tags: readonly string[]): string {
  return tags.join(TAG_SEP);
}

/** A pick list as Rust will send it: White_Space removed, empties dropped,
 *  lowercase duplicates dropped (the first spelling stays). No cap: callers cap
 *  at `MAX_PAGE_TAGS` or refuse past it. */
export function normalizePageTags(tags: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of tags) {
    const tag = stripTagSpace(raw);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (out.some((t) => t.toLowerCase() === key)) continue;
    out.push(tag);
  }
  return out;
}

/** What decides whether live tag chips apply: the one definition desktop and phone share. */
export interface LiveTagsGate {
  provider: ProviderId;
  mediaType: AppState['currentMediaType'];
  /** An offline room is open (its VOD or chat is not the live broadcast). */
  offlineRoom: boolean;
}

/** Live Twitch only. Gates on the media type, never on `vodPlayback`: a live
 *  rewind keeps `currentMediaType: 'live'` (the same broadcast), while VODs,
 *  clips and offline rooms carry another media type. */
export function liveTagsApply(args: LiveTagsGate): boolean {
  return args.provider === 'twitch' && args.mediaType === 'live' && !args.offlineRoom;
}

/** The chips to draw: `null` (draw nothing) unless live tags apply; then the
 *  channel state's tags when known (even `[]`), else the stream row's. */
export function liveStreamTags(
  args: LiveTagsGate & {
    stateTags: readonly string[] | null | undefined;
    rowTags: readonly string[] | undefined;
  },
): readonly string[] | null {
  if (!liveTagsApply(args)) return null;
  if (Array.isArray(args.stateTags)) return args.stateTags;
  return args.rowTags ?? NO_TAGS;
}

/** The typed row drawn before Rust's answer for the text lands: White_Space
 *  removed; null when empty or longer than 25 code points. Drawing only:
 *  Enter still waits for Rust (`enterPick`). */
export function typedPreview(query: string): string | null {
  const tag = stripTagSpace(query);
  if (!tag || [...tag].length > MAX_TAG_CHARS) return null;
  return tag;
}

/** A card chip on the Tag page: toggle the tag, refusing a sixth. */
export function togglePageTag(selected: readonly string[], tag: string): { tags: string[]; refused: boolean } {
  const next = toggleTag(selected, tag);
  if (next.length > MAX_PAGE_TAGS) return { tags: [...selected], refused: true };
  return { tags: next, refused: false };
}

/** The most common tags across rows already loaded (no request), compared by
 *  lowercase, each counted once per stream; ties keep the first seen; the first
 *  spelling seen is the label. */
export function tagsOnScreen(streams: readonly TwitchStream[], limit: number): string[] {
  const seen = new Map<string, { label: string; count: number; first: number }>();
  let order = 0;
  for (const s of streams) {
    const inRow = new Set<string>();
    for (const raw of s.tags ?? []) {
      const label = raw.trim();
      if (!label) continue;
      const key = label.toLowerCase();
      if (inRow.has(key)) continue;
      inRow.add(key);
      const hit = seen.get(key);
      if (hit) {
        hit.count += 1;
      } else {
        seen.set(key, { label, count: 1, first: order });
        order += 1;
      }
    }
  }
  return [...seen.values()]
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .slice(0, Math.max(0, limit))
    .map((e) => e.label);
}

/** What Enter in a tag box does. */
export type EnterPick =
  | { kind: 'pick'; tag: string }
  | { kind: 'wait' }
  | { kind: 'none'; why: 'invalid' | 'failed' };

/** Only an answer `current` for exactly `query` decides (its first label, else
 *  Rust's typed offer); before it lands, Enter waits. Text that can never be a
 *  tag (blank, over 25 characters) is `invalid` at once; an answer with nothing
 *  to pick is `failed` when the read failed, else `invalid`. */
export function enterPick(view: TagView | null, query: string): EnterPick {
  if (typedPreview(query) === null) return { kind: 'none', why: 'invalid' };
  if (!view || !view.current) return { kind: 'wait' };
  const tag = view.labels[0] ?? view.typed;
  if (tag) return { kind: 'pick', tag };
  return { kind: 'none', why: view.failed ? 'failed' : 'invalid' };
}

/** A tag search answer as the hook keeps it: Rust's answer, the text it was for,
 *  whether its one retry is still pending, and whether it failed for good. */
export interface StreamTagAnswer {
  labels: string[];
  offer_typed: string | null;
  query: string;
  retrying: boolean;
  failed: boolean;
}

/** What a tag box draws. A blank box draws nothing (its owner shows recents or
 *  "Tags on these streams"). The answer for exactly this text is `current`
 *  unless its one retry is pending; an answer for older text stays drawn with
 *  the typed row from `typedPreview` (hidden when a drawn label is that tag). */
export function streamTagView(answer: StreamTagAnswer | null, query: string): TagView | null {
  if (!query.trim()) return null;
  if (answer && answer.query === query) {
    return { labels: answer.labels, typed: answer.offer_typed, current: !answer.retrying, failed: answer.failed };
  }
  const labels = answer?.labels ?? [];
  const preview = typedPreview(query);
  const listed = preview !== null && labels.some((l) => l.toLowerCase() === preview.toLowerCase());
  return { labels, typed: listed ? null : preview, current: false, failed: false };
}

/** The Tag page's one automatic retry per tag set. */
export interface TagPageRetry {
  key: string;
  retried: boolean;
}

export const NO_TAG_PAGE_RETRY: TagPageRetry = { key: '', retried: false };

/** A first page failed for `key` (a `tagLineKey`): retry once automatically
 *  (after `TAG_RETRY_MS`), never twice; a new key allows one again. A "Try
 *  again" press re-asks without re-arming, so its failure shows the error row. */
export function firstPageFailed(state: TagPageRetry, key: string): { state: TagPageRetry; retry: boolean } {
  const current = state.key === key ? state : { key, retried: false };
  if (current.retried) return { state: current, retry: false };
  return { state: { key, retried: true }, retry: true };
}
