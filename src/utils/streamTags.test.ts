// SN-298: the stream tag client rules. The lowercase and whitespace tables are
// the same rows as Rust's `pick_key_vectors` and `clean_tag_whitespace_vectors`
// (src-tauri/src/services/stream_tags.rs), written in the same `<hex>` form.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TwitchStream } from '../types';
import { hasTag } from './tagFilter';
import {
  ENTER_HINT,
  enterPick,
  firstPageFailed,
  liveStreamTags,
  liveTagsApply,
  NO_TAG_PAGE_RETRY,
  normalizePageTags,
  sameTags,
  streamTagView,
  stripTagSpace,
  TAG_PAGE_SIZE,
  TAG_SEP,
  tagLineKey,
  tagsOnScreen,
  togglePageTag,
  typedPreview,
  type StreamTagAnswer,
} from './streamTags';

/** Test text with `<hex>` standing for one code point (Rust's `u()` twin). */
function u(s: string): string {
  return s.replace(/<([0-9A-Fa-f]+)>/g, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)));
}

const row = (tags?: string[]) => ({ id: 'x', user_id: 'x', tags }) as unknown as TwitchStream;
/** A repo file by its path from the repo root, CRLF normalized. */
const source = (path: string) => readFileSync(resolve(__dirname, '..', '..', path), 'utf8').split('\r\n').join('\n');
/** A C0 control character other than tab, LF and CR. */
const isControl = (ch: string) => {
  const c = ch.charCodeAt(0);
  return c < 32 && c !== 9 && c !== 10 && c !== 13;
};

describe('live chip gate', () => {
  const live = { provider: 'twitch' as const, mediaType: 'live' as const, offlineRoom: false };

  it('applies to live Twitch only', () => {
    // Fails without the gate: Kick rows, VODs, clips and offline rooms leak the last live tags.
    expect(liveTagsApply(live)).toBe(true);
    expect(liveTagsApply({ ...live, provider: 'kick' })).toBe(false);
    expect(liveTagsApply({ ...live, mediaType: 'video' })).toBe(false);
    expect(liveTagsApply({ ...live, mediaType: 'clip' })).toBe(false);
    expect(liveTagsApply({ ...live, mediaType: 'offline_chat' })).toBe(false);
    expect(liveTagsApply({ ...live, mediaType: null })).toBe(false);
    expect(liveTagsApply({ ...live, offlineRoom: true })).toBe(false);
  });

  it('prefers known channel state, even known-none, over the row', () => {
    // Fails without the state-first rule: a streamer who clears every tag keeps the old ones.
    expect(liveStreamTags({ ...live, stateTags: null, rowTags: ['A'] })).toEqual(['A']);
    expect(liveStreamTags({ ...live, stateTags: undefined, rowTags: undefined })).toEqual([]);
    expect(liveStreamTags({ ...live, stateTags: [], rowTags: ['A'] })).toEqual([]);
    expect(liveStreamTags({ ...live, stateTags: ['B'], rowTags: ['A'] })).toEqual(['B']);
    expect(liveStreamTags({ ...live, provider: 'kick', stateTags: ['B'], rowTags: ['A'] })).toBeNull();
    expect(liveStreamTags({ ...live, mediaType: 'video', stateTags: ['B'], rowTags: ['A'] })).toBeNull();
  });

  it('takes no VOD flag: a live rewind keeps the chips', () => {
    // Fails without the media-type gate: a `!vodPlayback` input hid the chips on every live rewind.
    // @ts-expect-error the gate has no vodPlaying input
    liveTagsApply({ ...live, vodPlaying: true });
    expect(liveTagsApply({ provider: 'twitch', mediaType: 'live', offlineRoom: false })).toBe(true);
  });

  it('a live rewind leaves the media type live (Guard on AppStore)', () => {
    // Guard: passes today; fails if the rewind write starts changing the media type, which would hide the chips.
    const store = source('src/stores/AppStore.ts');
    const at = store.indexOf('liveRewind: result.vod ? { channel, videoId: result.vod.video_id } : null,');
    expect(at).toBeGreaterThan(-1);
    const start = store.lastIndexOf('set({', at);
    const end = store.indexOf('});', at);
    expect(store.slice(start, end)).not.toContain('currentMediaType');
  });
});

describe('tag text', () => {
  it('strips exactly Unicode White_Space, like Rust', () => {
    // Fails with JS `\s` or `trim`: U+0085 stays and U+FEFF goes, the reverse of Rust.
    for (const raw of ['a<85>b', 'a<3000>b', 'a<A0>b', 'a<9>b']) expect(stripTagSpace(u(raw))).toBe('ab');
    expect(stripTagSpace(u('a<FEFF>b'))).toBe(u('a<FEFF>b'));
    expect(stripTagSpace(' dark souls ')).toBe('darksouls');
  });

  it('lowercases like Rust, final sigma included', () => {
    // Fails with a non-Unicode lowercase on this side; the same rows run in Rust.
    const lower: [string, string][] = [
      ['<39F><394><39F><3A3>', '<3BF><3B4><3BF><3C2>'],
      ['<3A3><391>', '<3C3><3B1>'],
      ['<130>stanbul', 'i<307>stanbul'],
      ['<1C5>', '<1C6>'],
      ['Vtuber', 'vtuber'],
    ];
    for (const [text, key] of lower) expect(u(text).toLowerCase()).toBe(u(key));
    for (const [a, b] of [
      ['<130>stanbul', 'i<307>stanbul'],
      ['<1C5>', '<1C6>'],
      ['Vtuber', 'vtuber'],
      ['<39F><394><39F><3A3>', '<3BF><3B4><3BF><3C2>'],
    ]) {
      expect(hasTag([u(a)], u(b))).toBe(true);
    }
    expect(hasTag([u('<3BF><3B4><3BF><3C3>')], u('<39F><394><39F><3A3>'))).toBe(false);
    expect(hasTag([u('<FF36><FF54><FF55><FF42><FF45><FF52>')], 'vtuber')).toBe(false);
  });

  it('previews the typed row as Rust will clean it', () => {
    // Fails without typedPreview: the interim row offered text Rust refuses.
    expect(typedPreview('dark souls')).toBe('darksouls');
    expect(typedPreview(u('a<85>b'))).toBe('ab');
    expect(typedPreview('x'.repeat(26))).toBeNull();
    expect(typedPreview('   ')).toBeNull();
    expect(typedPreview('')).toBeNull();
    const japanese = u('<65E5>').repeat(25);
    expect(typedPreview(japanese)).toBe(japanese);
    expect(typedPreview(japanese + u('<65E5>'))).toBeNull();
  });

  it('normalizes a pick list the way Rust sends it', () => {
    // Fails without it: a replayed "dark souls" draws a chip for a tag Rust sends as "darksouls".
    expect(normalizePageTags([' dark souls ', 'darksouls', 'English', 'ENGLISH', '', '  '])).toEqual(['darksouls', 'English']);
    expect(normalizePageTags([u('<FF36><FF54><FF55><FF42><FF45><FF52>'), 'Vtuber'])).toHaveLength(2);
    expect(normalizePageTags(['a', 'b', 'c', 'd', 'e', 'f'])).toHaveLength(6);
  });
});

describe('tag lines', () => {
  it('compares by order and exact text; absent equals only absent', () => {
    // Fails without sameTags: a fresh array each minute collapses an expanded chip row.
    expect(sameTags(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameTags(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(sameTags(['a'], ['A'])).toBe(false);
    expect(sameTags(null, null)).toBe(true);
    expect(sameTags(undefined, null)).toBe(true);
    expect(sameTags(null, [])).toBe(false);
    expect(sameTags([], [])).toBe(true);
  });

  it('keys a line by order and text, with a separator built from its code', () => {
    // Fails without tagLineKey: ["ab", "c"] and ["a", "bc"] would reset to one key.
    expect(TAG_SEP).toBe(String.fromCharCode(31));
    expect(tagLineKey(['ab', 'c'])).not.toBe(tagLineKey(['a', 'bc']));
    expect(tagLineKey(['a', 'b'])).not.toBe(tagLineKey(['b', 'a']));
    expect(tagLineKey([])).toBe('');
    expect([...source('src/utils/streamTags.ts')].some(isControl)).toBe(false);
  });

  it('asks 30 a page', () => {
    // Fails with 40: Twitch refuses every root streams page over 30.
    expect(TAG_PAGE_SIZE).toBe(30);
  });
});

describe('page picks', () => {
  it('refuses a sixth tag and still removes one', () => {
    // Fails without the limit: a sixth tag was added.
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(togglePageTag(five, 'f')).toEqual({ tags: five, refused: true });
    expect(togglePageTag(five, 'C')).toEqual({ tags: ['a', 'b', 'd', 'e'], refused: false });
    expect(togglePageTag(['a'], 'b')).toEqual({ tags: ['a', 'b'], refused: false });
  });

  it('lists the tags on screen by count, then first seen', () => {
    // Fails without tagsOnScreen: the empty box had nothing to offer.
    const streams = [row(['English', 'Chill']), row(['english', 'Speedrun']), row(['Chill', 'chill']), row(undefined), row(['Speedrun', 'Art'])];
    expect(tagsOnScreen(streams, 10)).toEqual(['English', 'Chill', 'Speedrun', 'Art']);
    expect(tagsOnScreen(streams, 2)).toEqual(['English', 'Chill']);
    expect(tagsOnScreen([], 5)).toEqual([]);
  });
});

describe('Enter in a tag box', () => {
  const view = (over: Partial<{ labels: string[]; typed: string | null; current: boolean; failed: boolean }>) => ({
    labels: [],
    typed: null,
    current: true,
    failed: false,
    ...over,
  });

  it('waits for the answer to the text on screen', () => {
    // Fails without the guard: Enter picked from an answer for older text.
    expect(enterPick(null, 'spee')).toEqual({ kind: 'wait' });
    expect(enterPick(view({ labels: ['Speedrun'], current: false }), 'spee')).toEqual({ kind: 'wait' });
  });

  it('picks the first label, else the typed offer', () => {
    expect(enterPick(view({ labels: ['Speedrun', 'Speedrunner'], typed: 'spee' }), 'spee')).toEqual({ kind: 'pick', tag: 'Speedrun' });
    expect(enterPick(view({ typed: 'darksouls' }), 'dark souls')).toEqual({ kind: 'pick', tag: 'darksouls' });
    expect(enterPick(view({ typed: 'darksouls', failed: true }), 'dark souls')).toEqual({ kind: 'pick', tag: 'darksouls' });
  });

  it('says why when there is nothing to pick', () => {
    // Fails without `why`: Enter did nothing with no word on screen.
    expect(enterPick(view({}), 'x!')).toEqual({ kind: 'none', why: 'invalid' });
    expect(enterPick(view({ failed: true }), 'spee')).toEqual({ kind: 'none', why: 'failed' });
    expect(enterPick(null, 'x'.repeat(26))).toEqual({ kind: 'none', why: 'invalid' });
    expect(enterPick(null, '   ')).toEqual({ kind: 'none', why: 'invalid' });
    expect(ENTER_HINT.invalid).toBe('Tags are letters and numbers, up to 25');
    expect(ENTER_HINT.failed).toBe("Couldn't reach Twitch for tag suggestions");
  });
});

describe('what a tag box draws', () => {
  const answer = (query: string, over: Partial<StreamTagAnswer> = {}): StreamTagAnswer => ({
    labels: ['Speedrun'],
    offer_typed: null,
    query,
    retrying: false,
    failed: false,
    ...over,
  });

  it('draws nothing for a blank box', () => {
    expect(streamTagView(answer('spee'), '   ')).toBeNull();
    expect(streamTagView(null, '')).toBeNull();
  });

  it('marks only the answer for this exact text as current', () => {
    expect(streamTagView(answer('spee', { offer_typed: 'spee' }), 'spee')).toEqual({ labels: ['Speedrun'], typed: 'spee', current: true, failed: false });
    expect(streamTagView(answer('spe'), 'spee')).toEqual({ labels: ['Speedrun'], typed: 'spee', current: false, failed: false });
    expect(streamTagView(answer('spe'), 'speedrun')).toEqual({ labels: ['Speedrun'], typed: null, current: false, failed: false });
    expect(streamTagView(null, 'dark souls')).toEqual({ labels: [], typed: 'darksouls', current: false, failed: false });
  });

  it('is not current while its one retry is pending', () => {
    // Fails without it: Enter during the retry showed "letters and numbers" for a failed read.
    expect(streamTagView(answer('spee', { labels: [], retrying: true }), 'spee')?.current).toBe(false);
    expect(streamTagView(answer('spee', { labels: [], failed: true }), 'spee')).toEqual({ labels: [], typed: null, current: true, failed: true });
  });
});

describe('the Tag page retry', () => {
  it('retries a failed first page once per tag set', () => {
    // Fails without the step: a failing page either never retried or polled.
    let step = firstPageFailed(NO_TAG_PAGE_RETRY, 'a');
    expect(step.retry).toBe(true);
    step = firstPageFailed(step.state, 'a');
    expect(step.retry).toBe(false);
    expect(firstPageFailed(step.state, 'b').retry).toBe(true);
  });
});
