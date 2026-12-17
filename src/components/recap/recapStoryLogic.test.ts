// @vitest-environment happy-dom
// The Recap story's pure rules: the key table (S3-M4), the click zones and
// swipe (D15), the chrome whitelist (D21, X4-M1, X4-m1), focus on close
// (X4-m5, S2-m3) and the shell's words.
import { afterEach, describe, expect, it } from 'vitest';
import {
  RECAP_SWIPE_PX,
  focusAfterClose,
  focusQuietly,
  recapKeyStep,
  recapStateCopy,
  recapSwipeStep,
  recapZoneStep,
  sentenceFrom,
  shareResultText,
  sharePicks,
  storyChromeInside,
  storyPages,
} from './recapStoryLogic';
import type { RecapCollection, RecapMemes, RecapStory, StreamNookRecap } from '../../types/recap';
import { t } from '../../i18n';

afterEach(() => {
  document.body.innerHTML = '';
});

describe("the story's pages", () => {
  const base = (extra: Partial<RecapStory> = {}): RecapStory => ({
    year: 2026,
    years: [2026],
    name: 'Viewer',
    login: 'viewer',
    avatar_url: null,
    cards: [
      { kind: 'intro', title: '', hours_text: '10', days_text: null },
      { kind: 'channels', title: '', channels: [] },
      { kind: 'thank_you', title: '', streamer_name: 'S', mp4_url: 'https://v.mp4', webm_url: null },
      { kind: 'years', title: '', bars: [] },
    ],
    share: { twitch_images: [], link: '', emote: 'none' },
    ...extra,
  });
  const collection: RecapCollection = {
    haul_text: '3',
    haul_label: 'new in your collection',
    rank: 'Collector',
    rank_line: '',
    twitch: null,
    seventv: null,
    accolades: null,
    standing: null,
    supporter: null,
  };
  const memes = (wall: number): RecapMemes => ({
    known_text: '1',
    known_label: "of chat's top 30 emotes are in your vocabulary",
    verdict: 'Tourist',
    verdict_line: '',
    verdict_emote: null,
    wall: Array.from({ length: wall }, (_, i) => ({
      id: `e${i}`,
      text: `E${i}`,
      image_url: 'https://cdn.7tv.app/emote/e/3x.png',
      still_url: 'https://cdn.7tv.app/emote/e/3x.png',
      count_text: null,
    })),
    go_to: null,
    trending: [],
  });
  const streamnook: StreamNookRecap = {
    hours_text: '1',
    hours_label: 'hours watched on StreamNook',
    roast: null,
    member_text: null,
    stats: [],
    favorite: null,
    emotes: [],
    emotes_text: null,
  };
  const kinds = (s: RecapStory) => storyPages(s).map((p) => p.kind);

  it('puts the haul before the thank-you and the years that close Twitch’s year', () => {
    expect(kinds(base({ collection }))).toEqual(['intro', 'channels', 'collection', 'thank_you', 'years']);
    expect(kinds(base({ collection, cards: [{ kind: 'intro', title: '', hours_text: '1', days_text: null }] }))).toEqual([
      'intro',
      'collection',
    ]);
  });

  it("adds StreamNook's pages after Twitch's, the meme page only with a wall", () => {
    expect(kinds(base({ streamnook, memes: memes(0) })).slice(-1)).toEqual(['streamnook_hours']);
    expect(kinds(base({ streamnook, memes: memes(30) })).slice(-2)).toEqual(['streamnook_hours', 'streamnook_memes']);
    // No meme page without StreamNook's part, which it rides with.
    expect(kinds(base({ memes: memes(30) }))).not.toContain('streamnook_memes');
  });

  it("offers StreamNook's picture and the two together only with StreamNook's part", () => {
    expect(sharePicks(base())).toEqual(['twitch']);
    expect(sharePicks(base({ streamnook }))).toEqual(['twitch', 'streamnook', 'both']);
  });
});

function page(html: string) {
  document.body.innerHTML = html;
  return (id: string) => document.getElementById(id) as HTMLElement;
}

describe('the key table', () => {
  const html = `
    <div id="card"><span id="text">words</span></div>
    <button id="chip">2025</button>
    <a id="link" href="#x">link</a>
    <video id="video"></video>
    <div data-recap-control><span id="inner">header</span></div>`;

  it.each([
    ['Escape', 'card', 'close'],
    ['Escape', 'chip', 'close'],
    ['Escape', 'video', 'close'],
    [' ', 'card', 'next'],
    [' ', 'text', 'next'],
    [' ', 'chip', null],
    [' ', 'link', null],
    [' ', 'video', null],
    [' ', 'inner', null],
    ['Spacebar', 'card', 'next'],
    ['Enter', 'card', 'next'],
    ['Enter', 'chip', null],
    ['ArrowRight', 'card', 'next'],
    ['ArrowRight', 'chip', 'next'],
    ['ArrowLeft', 'chip', 'back'],
    ['ArrowRight', 'inner', 'next'],
    ['ArrowRight', 'video', null],
    ['ArrowLeft', 'video', null],
    ['ArrowUp', 'card', null],
    ['Tab', 'card', null],
    ['m', 'card', null],
  ] as const)('%j on #%s gives %j', (key, id, step) => {
    const el = page(html);
    expect(recapKeyStep(key, el(id))).toBe(step);
  });

  it('a key with no element target (the window) still pages and closes', () => {
    expect(recapKeyStep(' ', null)).toBe('next');
    expect(recapKeyStep('ArrowLeft', window)).toBe('back');
    expect(recapKeyStep('Escape', null)).toBe('close');
  });
});

describe('click zones and swipe', () => {
  it('the left third goes back, the rest goes on', () => {
    expect(recapZoneStep(199, 100, 300)).toBe('back');
    expect(recapZoneStep(200, 100, 300)).toBe('next');
    expect(recapZoneStep(390, 100, 300)).toBe('next');
    expect(recapZoneStep(10, 0, 0)).toBe('next');
  });

  it('a sideways drag of at least the threshold pages; anything else does not', () => {
    expect(recapSwipeStep(-RECAP_SWIPE_PX, 0, false)).toBe('next');
    expect(recapSwipeStep(RECAP_SWIPE_PX + 20, 10, false)).toBe('back');
    expect(recapSwipeStep(-(RECAP_SWIPE_PX - 1), 0, false)).toBeNull();
    expect(recapSwipeStep(-80, 90, false)).toBeNull();
  });

  it('a drag that starts on a control is never a page swipe', () => {
    expect(recapSwipeStep(-200, 0, true)).toBeNull();
  });
});

describe('window chrome inside the story', () => {
  const html = `
    <div data-titlebar id="bar">
      <div data-titlebar-left><button id="compact">Compact View</button><button id="plugin">Plugin</button></div>
      <div class="pointer-events-none"><div id="sn-nav-slot"><button id="nav">Following</button></div></div>
      <div data-titlebar-right id="right"><button id="settings">Settings</button>
        <div class="titlebar-window-controls"><button id="minimize">Minimize</button></div></div>
    </div>
    <div data-window-edge id="edge"></div>
    <div data-clip-modal><div><button id="clipclose">Close</button></div></div>
    <button id="elsewhere">Elsewhere</button>`;

  it.each([
    ['bar', true],
    ['minimize', true],
    ['edge', true],
    ['clipclose', true],
    ['compact', false],
    ['plugin', false],
    ['nav', false],
    ['settings', false],
    ['right', false],
    ['elsewhere', false],
  ] as const)('#%s inside: %s', (id, inside) => {
    const el = page(html);
    expect(storyChromeInside(el(id))).toBe(inside);
  });
});

describe('focus on close', () => {
  const html = `<div id="root"><button id="inner">x</button></div><input id="search" /><button id="opener">o</button><div id="home"></div>`;

  it("returns to the opener when focus is the story's", () => {
    const el = page(html);
    for (const active of [el('inner'), el('root'), document.body, null]) {
      expect(focusAfterClose(active, el('root'), document.body, el('opener'), el('home'))).toBe(el('opener'));
    }
  });

  it('leaves focus where a press outside put it', () => {
    const el = page(html);
    expect(focusAfterClose(el('search'), el('root'), document.body, el('opener'), el('home'))).toBeNull();
  });

  it("falls back to Home's scroll container when the opener is gone", () => {
    const el = page(html);
    const opener = el('opener');
    opener.remove();
    expect(focusAfterClose(document.body, el('root'), document.body, opener, el('home'))).toBe(el('home'));
    expect(focusAfterClose(document.body, el('root'), document.body, null, el('home'))).toBe(el('home'));
  });

  it('focuses a scroll container with a borrowed tabindex that goes on blur', () => {
    const el = page(html);
    const home = el('home');
    focusQuietly(home);
    expect(document.activeElement).toBe(home);
    expect(home.getAttribute('tabindex')).toBe('-1');
    home.blur();
    expect(home.hasAttribute('tabindex')).toBe(false);
  });

  it('never gives a button a tabindex', () => {
    const el = page(html);
    focusQuietly(el('opener'));
    expect(document.activeElement).toBe(el('opener'));
    expect(el('opener').hasAttribute('tabindex')).toBe(false);
  });
});

describe("the shell's words", () => {
  it('names each share result', () => {
    expect(shareResultText('copied', t)).toBe('Copied');
    expect(shareResultText('saved', t)).toBe('Saved to Downloads');
    expect(shareResultText('shared', t)).toBe('Shared');
    expect(shareResultText('link_copied', t)).toBe('Link copied');
  });

  it("shows Rust's sentence, and a plain one for anything else", () => {
    expect(sentenceFrom('Could not copy the image.', t)).toBe('Could not copy the image.');
    expect(sentenceFrom(new Error('internal'), t)).toBe('That did not work. Try again.');
    expect(sentenceFrom('  ', t)).toBe('That did not work. Try again.');
  });

  it('words every state card plainly, with no em dash', () => {
    for (const state of ['not_ready', 'signed_out', 'account_mismatch', 'failed'] as const) {
      const copy = recapStateCopy(state, 2026, t);
      expect(`${copy.title} ${copy.body}`).not.toContain(String.fromCharCode(0x2014));
    }
    expect(recapStateCopy('not_ready', 2026, t).title).toContain('2026');
    expect(recapStateCopy('account_mismatch', 2026, t).action).toBe('sign_in');
    expect(recapStateCopy('signed_out', 2026, t).action).toBe('sign_in');
    expect(recapStateCopy('failed', 2026, t).action).toBe('retry');
    expect(recapStateCopy('not_ready', 2026, t).action).toBeNull();
  });
});
