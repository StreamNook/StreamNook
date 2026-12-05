// @vitest-environment happy-dom
// The desktop Recap story (B2a): the chrome whitelist (S3-M2, X4-M1, X4-m1),
// every close trigger (S2-M1, S2-M4, S3-m3, S3-m4, X4-m6, account), the key
// table (S3-M4), focus (X4-m5), stale year answers (S-M8), the thank-you
// video's hold (D14, D22), media refresh once, the top clip over the story,
// click zones and swipe (D15), and the share card (D17).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Ask = { cmd: string; args: Record<string, unknown>; resolve: (v: unknown) => void; reject: (e: unknown) => void };
type Handler = (e: { payload: unknown }) => void;
const h = vi.hoisted(() => ({
  asks: [] as Ask[],
  handlers: new Map<string, Set<Handler>>(),
  hidden: false,
  visibility: new Set<() => void>(),
}));

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  invoke: vi.fn((cmd: string, args?: Record<string, unknown>) =>
    cmd === 'recap_story' || cmd === 'recap_share' || cmd === 'recap_share_preview'
      ? new Promise((resolve, reject) => h.asks.push({ cmd, args: args ?? {}, resolve, reject }))
      : Promise.resolve(undefined),
  ),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('@tauri-apps/api/webviewWindow', async (importOriginal) => {
  const listen = (name: string, cb: Handler) => {
    const set = h.handlers.get(name) ?? new Set<Handler>();
    set.add(cb);
    h.handlers.set(name, set);
    return Promise.resolve(() => {
      set.delete(cb);
    });
  };
  const base: Record<string | symbol, unknown> = { label: 'main', listen };
  const win = new Proxy(base, {
    get: (target, prop) =>
      prop in target ? target[prop] : prop === 'then' ? undefined : () => Promise.resolve(undefined),
  });
  return { ...(await importOriginal<object>()), getCurrentWebviewWindow: () => win };
});
vi.mock('../../utils/windowVisibility', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  isWindowHidden: () => h.hidden,
  onWindowVisibility: (cb: () => void) => {
    h.visibility.add(cb);
    return () => {
      h.visibility.delete(cb);
    };
  },
}));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import { useAppStore } from '../../stores/AppStore';
import { useBadgeSpotlightStore } from '../../stores/badgeSpotlightStore';
import type { BadgeRef } from '../../utils/badgeSpotlight';
import type { TwitchUser } from '../../types';
import type { RecapStory as Story, RecapStoryAnswer } from '../../types/recap';
import RecapStory from './RecapStory';

// ---- Fixtures ----------------------------------------------------------------

const user = (id: string): TwitchUser => ({ access_token: 't', username: id, user_id: id });
const aBadge: BadgeRef = { provider: 'twitch', id: 'clover/1', title: 'Clover', art: [] };

function story(year: number, extra: Partial<Story> = {}): Story {
  return {
    year,
    years: [2026, 2025, 2024],
    name: 'Viewer',
    login: 'viewer',
    avatar_url: null,
    cards: [
      { kind: 'intro', title: `Your ${year} on Twitch`, hours_text: '1,234 hours watched', days_text: null },
      {
        kind: 'community',
        title: 'Your community',
        stats: [{ key: 'chatted', value_text: '12', label: 'channels chatted in' }],
        top_clip: {
          url: 'https://clips.twitch.tv/BigPlay',
          title: 'Big play',
          thumb_url: 'https://clips-media/thumb.jpg',
          views_text: '1,000 views',
        },
      },
      {
        kind: 'thank_you',
        title: 'Superfan status unlocked',
        streamer_name: 'Streamer',
        mp4_url: 'https://video/thanks.mp4',
        webm_url: 'https://video/thanks.webm',
      },
    ],
    share: { twitch_images: [], link: 'https://www.twitch.tv/annual-recap', emote: 'available' },
    ...extra,
  };
}
const ready = (year: number, extra: Partial<Story> = {}): RecapStoryAnswer => ({ state: 'ready', story: story(year, extra) });

// The page around the story: the title bar's pieces, the resize edge, a
// ClipModal root, and Home's scroll container with the search box and the
// card's Open button.
const CHROME = `
  <div data-titlebar id="bar">
    <div data-titlebar-left><button id="compact">Compact View</button><button id="plugin">Plugin</button></div>
    <div class="pointer-events-none"><div id="sn-nav-slot"><button id="nav">Following</button></div></div>
    <div data-titlebar-right><button id="settings">Settings</button>
      <div class="titlebar-window-controls"><button id="minimize">Minimize</button></div></div>
  </div>
  <div data-window-edge id="edge"></div>
  <div data-clip-modal id="clipmodal"><button id="clipclose">Close clip</button></div>
  <div data-home-scroll id="homescroll"><input id="search" /><button id="opener">Open Recap</button></div>
  <div id="app"></div>`;

// ---- Harness -----------------------------------------------------------------

let root: Root;
let props = { homeVisible: true, changelogOpen: false };
const loginToTwitch = vi.fn(async () => {});

function Mount(p: { homeVisible: boolean; changelogOpen: boolean }) {
  const open = useAppStore((s) => s.recapStory);
  return open ? <RecapStory year={open.year} homeVisible={p.homeVisible} changelogOpen={p.changelogOpen} /> : null;
}

function draw(next: Partial<typeof props> = {}) {
  props = { ...props, ...next };
  act(() => root.render(<Mount {...props} />));
}

beforeEach(() => {
  h.asks = [];
  h.handlers.clear();
  h.hidden = false;
  loginToTwitch.mockClear();
  document.body.innerHTML = CHROME;
  root = createRoot(document.getElementById('app')!);
  props = { homeVisible: true, changelogOpen: false };
  useAppStore.setState({
    recapStory: null,
    recapAudioHeld: false,
    clipModal: null,
    vodModal: null,
    isCommandPaletteOpen: false,
    deviceCodeInfo: null,
    isAuthenticated: true,
    currentUser: user('u1'),
    isSettingsOpen: false,
    showBadgesOverlay: false,
    showWhispersOverlay: false,
    showEmoteSetsOverlay: false,
    showDropsOverlay: false,
    showLiveStreamsOverlay: false,
    showMarketplaceOverlay: false,
    showDashboardOverlay: false,
    profileViewerUserId: null,
    songsPanel: null,
    myClipsOpen: false,
    emoteSpotlight: null,
    profileModalUser: null,
    isTheaterMode: false,
    loginToTwitch,
  });
  useBadgeSpotlightStore.setState({ badge: null, fromBadges: false });
  draw();
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const storyAsks = () => h.asks.filter((a) => a.cmd === 'recap_story');
const shareAsks = () => h.asks.filter((a) => a.cmd === 'recap_share');
/** What `recap_share_preview` answers: Rust's PNG as a data URL. */
const OUR_PNG = 'data:image/png;base64,iVBORw0KGgo=';
const previewAsks = () => h.asks.filter((a) => a.cmd === 'recap_share_preview');
const shown = () => card().querySelector('[data-recap-share-preview]');
const isOpen = () => useAppStore.getState().recapStory !== null;
const held = () => useAppStore.getState().recapAudioHeld;
const storyEl = () => document.querySelector<HTMLElement>('[data-recap-story]');
const card = () => document.querySelector<HTMLElement>('[data-recap-card]')!;
const kind = () => document.querySelector('[data-recap-card]')?.getAttribute('data-recap-card') ?? null;
const byId = (id: string) => document.getElementById(id)!;
const button = (name: string) =>
  [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name)!;

async function settle(i: number, value: RecapStoryAnswer) {
  await act(async () => {
    storyAsks()[i].resolve(value);
  });
}

async function open(year = 2026, answer: RecapStoryAnswer | null = ready(year)) {
  byId('opener').focus();
  act(() => useAppStore.getState().openRecapStory(year));
  if (answer) await settle(storyAsks().length - 1, answer);
}

function key(target: EventTarget, k: string, init: KeyboardEventInit = {}) {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  act(() => {
    target.dispatchEvent(e);
  });
  return e;
}

async function press(el: Element, during?: () => void) {
  await act(async () => {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
    during?.();
    await new Promise((r) => setTimeout(r, 5));
  });
}

function fire(name: string, payload: unknown) {
  act(() => {
    for (const cb of [...(h.handlers.get(name) ?? [])]) cb({ payload });
  });
}

function click(el: Element, init: MouseEventInit = {}) {
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  });
}

const next = () => key(card(), 'ArrowRight');

// ---- Whitelist ---------------------------------------------------------------

describe('a press outside closes the story; window chrome does not (D21)', () => {
  it.each([
    ['a nav-strip button', 'nav', false],
    ['Compact View', 'compact', false],
    ['a plugin button', 'plugin', false],
    ['Settings', 'settings', false],
    ['the bare title bar', 'bar', true],
    ['Minimize', 'minimize', true],
    ['a Linux resize edge', 'edge', true],
    ['inside ClipModal', 'clipclose', true],
  ])('%s: stays open %s', async (_, id, stays) => {
    await open();
    await press(byId(id));
    expect(isOpen()).toBe(stays);
  });

  it('a press on the story itself keeps it', async () => {
    await open();
    await press(card());
    expect(isOpen()).toBe(true);
  });

  it('a click on the backdrop closes it', async () => {
    await open();
    const backdrop = document.querySelector('[data-recap-backdrop]')!;
    await press(backdrop);
    expect(isOpen()).toBe(true);
    click(backdrop);
    expect(isOpen()).toBe(false);
  });
});

// ---- Close triggers ----------------------------------------------------------

describe('the story closes itself', () => {
  it.each([
    ['Settings opens', () => useAppStore.setState({ isSettingsOpen: true })],
    ['the Drops overlay opens', () => useAppStore.setState({ showDropsOverlay: true })],
    ['the command palette opens', () => useAppStore.setState({ isCommandPaletteOpen: true })],
    ['the badge spotlight (its own store) opens', () => useBadgeSpotlightStore.setState({ badge: aBadge })],
    [
      'the device sign-in code shows',
      () => useAppStore.setState({ deviceCodeInfo: { userCode: 'ABCD', verificationUri: 'https://twitch.tv/activate' } }),
    ],
    ['the Twitch account changes', () => useAppStore.setState({ currentUser: user('u2') })],
    ['Twitch signs out', () => useAppStore.setState({ isAuthenticated: false, currentUser: null })],
  ])('when %s', async (_, change) => {
    await open();
    act(() => change());
    expect(isOpen()).toBe(false);
  });

  it("when Twitch's own overlay opens (twitch-overlay-open)", async () => {
    await open();
    fire('twitch-overlay-open', { url: 'https://www.twitch.tv/subs/streamer' });
    expect(isOpen()).toBe(false);
  });

  it('when Home stops being visible', async () => {
    await open();
    draw({ homeVisible: false });
    expect(isOpen()).toBe(false);
  });

  it('when the changelog opens', async () => {
    await open();
    draw({ changelogOpen: true });
    expect(isOpen()).toBe(false);
  });

  it('never for the clip modal, which opens over it', async () => {
    await open();
    act(() => useAppStore.setState({ clipModal: { url: 'https://clips.twitch.tv/BigPlay', info: {} } }));
    expect(isOpen()).toBe(true);
  });
});

// ---- Keys --------------------------------------------------------------------

describe('the key table (S3-M4)', () => {
  it('a clicked chip keeps Right: it advances', async () => {
    await open();
    const chip = button('2026');
    act(() => {
      chip.click();
      chip.focus();
    });
    const e = key(chip, 'ArrowRight');
    expect(e.defaultPrevented).toBe(true);
    expect(kind()).toBe('community');
    expect(storyAsks()).toHaveLength(1);
  });

  it('a clicked Share button keeps Esc: it closes', async () => {
    await open();
    next();
    next();
    next();
    expect(kind()).toBe('share');
    const copy = button('Copy image');
    act(() => {
      copy.click();
      copy.focus();
    });
    key(copy, 'Escape');
    expect(isOpen()).toBe(false);
  });

  it("Space on the video is the video's: not taken, no page", async () => {
    await open();
    next();
    next();
    const video = document.querySelector('video')!;
    const e = key(video, ' ');
    expect(e.defaultPrevented).toBe(false);
    expect(kind()).toBe('thank_you');
    const arrow = key(video, 'ArrowRight');
    expect(arrow.defaultPrevented).toBe(false);
    expect(kind()).toBe('thank_you');
  });

  it('Enter on a button acts once and does not page', async () => {
    await open();
    next();
    const clip = button('Play your top clip: Big play');
    const e = key(clip, 'Enter');
    expect(e.defaultPrevented).toBe(false);
    expect(kind()).toBe('community');
  });

  it('Space on card space pages forward, Left goes back', async () => {
    await open();
    const e = key(card(), ' ');
    expect(e.defaultPrevented).toBe(true);
    expect(kind()).toBe('community');
    key(card(), 'ArrowLeft');
    expect(kind()).toBe('intro');
  });

  it('arrows never reach a window listener behind the story', async () => {
    await open();
    const behind = vi.fn();
    window.addEventListener('keydown', behind);
    next();
    window.removeEventListener('keydown', behind);
    expect(behind).not.toHaveBeenCalled();
  });

  it('a modifier chord is left alone', async () => {
    await open();
    const e = key(card(), 'ArrowRight', { ctrlKey: true });
    expect(e.defaultPrevented).toBe(false);
    expect(kind()).toBe('intro');
  });

  it("Esc with the clip open is the clip's: the story stays", async () => {
    await open();
    act(() => useAppStore.setState({ clipModal: { url: 'https://clips.twitch.tv/BigPlay', info: {} } }));
    const e = key(document.body, 'Escape');
    expect(e.defaultPrevented).toBe(false);
    expect(isOpen()).toBe(true);
  });
});

// ---- Focus -------------------------------------------------------------------

describe('focus (X4-m5, S2-m3)', () => {
  it('moves into the story when it opens', async () => {
    await open();
    expect(document.activeElement).toBe(storyEl());
  });

  it('a press on the search box closes the story and keeps focus there', async () => {
    await open();
    const search = byId('search');
    await press(search, () => search.focus());
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(search);
  });

  it('Esc returns focus to the opener', async () => {
    await open();
    key(storyEl()!, 'Escape');
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(byId('opener'));
  });

  it("with the opener gone, focus goes to Home's scroll container", async () => {
    await open();
    byId('opener').remove();
    key(storyEl()!, 'Escape');
    expect(document.activeElement).toBe(byId('homescroll'));
    expect(byId('homescroll').getAttribute('tabindex')).toBe('-1');
  });
});

// ---- Years -------------------------------------------------------------------

describe('year chips', () => {
  it('a late answer for a year no longer asked is dropped (S-M8)', async () => {
    await open();
    act(() => button('2025').click());
    act(() => button('2024').click());
    expect(storyAsks().map((a) => a.args.year)).toEqual([2026, 2025, 2024]);
    await settle(2, ready(2024));
    expect(card().textContent).toContain('Your 2024 on Twitch');
    await settle(1, ready(2025));
    expect(card().textContent).toContain('Your 2024 on Twitch');
    expect(document.body.textContent).not.toContain('Your 2025 on Twitch');
  });

  it('a new year starts at its first card', async () => {
    await open();
    next();
    act(() => button('2025').click());
    await settle(1, ready(2025));
    expect(kind()).toBe('intro');
  });
});

// ---- The thank-you video -----------------------------------------------------

describe('the thank-you video (D14, D22)', () => {
  it('has explicit controls, never autoplays, webm then mp4', async () => {
    await open();
    next();
    next();
    const video = document.querySelector('video')!;
    expect(video.controls).toBe(true);
    expect(video.autoplay).toBe(false);
    expect([...video.querySelectorAll('source')].map((s) => s.getAttribute('type'))).toEqual(['video/webm', 'video/mp4']);
  });

  it('holds the media while playing and releases on pause, card change and close', async () => {
    await open();
    next();
    next();
    const video = () => document.querySelector('video')!;
    act(() => {
      video().dispatchEvent(new Event('play'));
    });
    expect(held()).toBe(true);
    act(() => {
      video().dispatchEvent(new Event('pause'));
    });
    expect(held()).toBe(false);
    act(() => {
      video().dispatchEvent(new Event('play'));
    });
    next();
    expect(kind()).toBe('share');
    expect(held()).toBe(false);
    key(card(), 'ArrowLeft');
    act(() => {
      video().dispatchEvent(new Event('play'));
    });
    expect(held()).toBe(true);
    act(() => button('Close Recap').click());
    expect(isOpen()).toBe(false);
    expect(held()).toBe(false);
  });

  it('pauses when the window hides', async () => {
    await open();
    next();
    const before = new Set(h.visibility);
    next();
    const video = document.querySelector('video')!;
    const pause = vi.spyOn(video, 'pause').mockImplementation(() => {});
    h.hidden = true;
    act(() => {
      for (const cb of [...h.visibility]) if (!before.has(cb)) cb();
    });
    expect(pause).toHaveBeenCalled();
  });
});

// ---- Media, the top clip, zones and swipe ------------------------------------

describe('media and the top clip', () => {
  it('a broken thumbnail or video asks Rust for fresh links once per year', async () => {
    await open();
    next();
    act(() => {
      card().querySelector('button img')!.dispatchEvent(new Event('error'));
    });
    next();
    act(() => {
      document.querySelector('source[type="video/mp4"]')!.dispatchEvent(new Event('error'));
    });
    const refreshes = storyAsks().filter((a) => a.args.refresh === true);
    expect(refreshes.map((a) => a.args.year)).toEqual([2026]);
  });

  it('the top clip opens ClipModal over the story', async () => {
    await open();
    next();
    act(() => button('Play your top clip: Big play').click());
    expect(useAppStore.getState().clipModal?.url).toBe('https://clips.twitch.tv/BigPlay');
    expect(isOpen()).toBe(true);
    expect(kind()).toBe('community');
  });
});

describe('click zones and swipe (D15)', () => {
  const zoneBox = () => {
    const zone = document.querySelector<HTMLElement>('[data-recap-zone]')!;
    vi.spyOn(zone, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 300,
      bottom: 500,
      width: 300,
      height: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);
  };

  it('a click on the right two thirds goes on, on the left third goes back', async () => {
    await open();
    zoneBox();
    click(card().querySelector('h2')!, { clientX: 250 });
    expect(kind()).toBe('community');
    click(card().querySelector('h2')!, { clientX: 50 });
    expect(kind()).toBe('intro');
  });

  it('a click on a control does not page', async () => {
    await open();
    next();
    zoneBox();
    act(() => button('Play your top clip: Big play').click());
    expect(kind()).toBe('community');
  });

  it('a swipe pages once, and its click does not page again', async () => {
    await open();
    zoneBox();
    const zone = document.querySelector('[data-recap-zone]')!;
    act(() => {
      zone.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 200, clientY: 100 }));
      zone.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, clientX: 120, clientY: 104 }));
    });
    expect(kind()).toBe('community');
    // The click that ends the drag lands on the right two thirds: without the
    // swipe guard it would page again.
    click(zone, { clientX: 120 });
    expect(kind()).toBe('community');
  });

  it('a press that starts on a control and ends on card space does not page', async () => {
    await open();
    next();
    zoneBox();
    const clip = button('Play your top clip: Big play');
    act(() => {
      clip.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 250, clientY: 300 }));
    });
    // The browser fires the click on the common ancestor, the zone.
    click(document.querySelector('[data-recap-zone]')!, { clientX: 250 });
    expect(kind()).toBe('community');
    // The next plain click on card space pages as usual.
    click(card().querySelector('h2')!, { clientX: 250 });
    expect(kind()).toBe('thank_you');
  });
  // Catches: the earlier draft's onZoneClick read only e.target, so this click turned the page.

  it('a swipe that starts on a control is not a page swipe', async () => {
    await open();
    next();
    zoneBox();
    const clip = button('Play your top clip: Big play');
    act(() => {
      clip.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 200, clientY: 100 }));
      clip.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, clientX: 100, clientY: 100 }));
    });
    expect(kind()).toBe('community');
  });
});

// ---- Share -------------------------------------------------------------------

describe('the share card (D17)', () => {
  it('offers Copy image, Save image and Copy link on desktop', async () => {
    await open();
    next();
    next();
    next();
    expect([...document.querySelectorAll('[data-share-action]')].map((b) => b.getAttribute('data-share-action'))).toEqual([
      'copy',
      'save',
      'link',
    ]);
  });

  it('shows the result on the pressed button for 1.5 s', async () => {
    await open();
    next();
    next();
    next();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    act(() => button('Copy image').click());
    expect(shareAsks()[0].args).toEqual({ year: 2026, image: 'ours', action: 'copy' });
    await act(async () => {
      shareAsks()[0].resolve({ result: 'copied', path: null });
    });
    const copy = document.querySelector('[data-share-action="copy"]')!;
    expect(copy.textContent).toBe('Copied');
    act(() => {
      vi.advanceTimersByTime(1499);
    });
    expect(copy.textContent).toBe('Copied');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(document.querySelector('[data-share-action="copy"]')!.textContent).toBe('Copy image');
  });

  it("shows Rust's sentence in place when sharing fails", async () => {
    await open();
    next();
    next();
    next();
    act(() => button('Save image').click());
    await act(async () => {
      shareAsks()[0].reject('Could not save the image.');
    });
    expect(document.querySelector('[data-share-action="save"]')!.textContent).toBe('Could not save the image.');
  });

  it("shares Twitch's own image when the story has one, and shows it", async () => {
    const twitch_images = [{ card_id: 'summary', locale: 'en-US', url: 'https://static-cdn/recap-summary.png' }];
    await open(2026, ready(2026, { share: { twitch_images, link: 'https://www.twitch.tv/annual-recap', emote: 'available' } }));
    next();
    next();
    next();
    expect(card().querySelector('img')?.getAttribute('src')).toBe('https://static-cdn/recap-summary.png');
    act(() => button('Save image').click());
    expect(shareAsks()[0].args).toEqual({ year: 2026, image: 'twitch', action: 'save' });
  });

  it("shares our picture once Twitch's image failed to load here, as the summary on screen says", async () => {
    const twitch_images = [{ card_id: 'summary', locale: 'en-US', url: 'https://static-cdn/recap-summary.png' }];
    await open(2026, ready(2026, { share: { twitch_images, link: 'https://www.twitch.tv/annual-recap', emote: 'available' } }));
    next();
    next();
    next();
    const img = card().querySelector('img')!;
    act(() => {
      img.dispatchEvent(new Event('error'));
    });
    expect(card().querySelector('img[src="https://static-cdn/recap-summary.png"]')).toBeNull();
    expect(previewAsks().map((a) => a.args)).toEqual([{ year: 2026, image: 'ours' }]);
    await act(async () => {
      previewAsks()[0].resolve({ data_url: OUR_PNG });
    });
    expect(shown()?.getAttribute('src')).toBe(OUR_PNG);
    act(() => button('Save image').click());
    expect(shareAsks()[0].args).toEqual({ year: 2026, image: 'ours', action: 'save' });
  });
  // Catches: our picture replaced a failed Twitch image while the share still sent `image: 'twitch'`.

  it("with no Twitch image, shows the picture Rust drew, the one a share sends", async () => {
    await open();
    next();
    next();
    next();
    expect(previewAsks().map((a) => a.args)).toEqual([{ year: 2026, image: 'ours' }]);
    expect(shown()?.getAttribute('data-recap-share-preview')).toBe('drawing');
    // Without StreamNook's part there is one picture, so no choice.
    expect(document.querySelector('[data-share-pick]')).toBeNull();
    expect(card().querySelector('img')).toBeNull();
    await act(async () => {
      previewAsks()[0].resolve({ data_url: OUR_PNG });
    });
    const img = shown()!;
    expect(img.tagName).toBe('IMG');
    expect(img.getAttribute('data-recap-share-preview')).toBe('ours');
    expect(img.getAttribute('src')).toBe(OUR_PNG);
    act(() => button('Copy image').click());
    expect(shareAsks()[0].args).toEqual({ year: 2026, image: 'ours', action: 'copy' });
  });
  // Catches: a preview drawn in the webview (a different layout) instead of Rust's render.

  it("with StreamNook's part, offers three pictures and previews and shares the one picked", async () => {
    const twitch_images = [{ card_id: 'summary', locale: 'en-US', url: 'https://static-cdn/recap-summary.png' }];
    const streamnook = {
      hours_text: '1,204',
      hours_label: 'hours watched on StreamNook',
      roast: null,
      member_text: 'Member #12',
      stats: [],
      favorite: null,
      emotes: [],
      emotes_text: null,
    };
    await open(
      2026,
      ready(2026, { streamnook, share: { twitch_images, link: 'https://www.twitch.tv/annual-recap', emote: 'available' } }),
    );
    for (let i = 0; i < 8 && kind() !== 'share'; i++) next();
    expect(kind()).toBe('share');
    const picks = () => [...document.querySelectorAll('[data-share-pick]')];
    expect(picks().map((p) => p.getAttribute('data-share-pick'))).toEqual(['twitch', 'streamnook', 'both']);
    expect(picks().map((p) => p.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
    // Twitch's Recap first, Twitch's own image; the other two are drawn at once
    // for their choices, each asked for once.
    expect(shown()?.getAttribute('src')).toBe('https://static-cdn/recap-summary.png');
    expect(previewAsks().map((a) => a.args)).toEqual([
      { year: 2026, image: 'streamnook' },
      { year: 2026, image: 'both' },
    ]);
    const SN_PNG = 'data:image/png;base64,U04=';
    await act(async () => {
      previewAsks()[0].resolve({ data_url: SN_PNG });
    });
    // Each choice shows its own picture small.
    const thumb = (i: number) => picks()[i].querySelector('[data-share-thumb]');
    expect(thumb(0)?.getAttribute('src')).toBe('https://static-cdn/recap-summary.png');
    expect(thumb(1)?.getAttribute('src')).toBe(SN_PNG);
    expect(thumb(2)).toBeNull();

    act(() => (picks()[1] as HTMLElement).click());
    expect(picks()[1].getAttribute('aria-checked')).toBe('true');
    expect(shown()?.getAttribute('data-recap-share-preview')).toBe('streamnook');
    expect(shown()?.getAttribute('src')).toBe(SN_PNG);
    act(() => button('Save image').click());
    expect(shareAsks()[0].args).toEqual({ year: 2026, image: 'streamnook', action: 'save' });

    act(() => (picks()[2] as HTMLElement).click());
    // The last picture never stands in for the one now picked.
    expect(shown()?.getAttribute('data-recap-share-preview')).toBe('drawing');
    act(() => button('Copy image').click());
    expect(shareAsks().at(-1)?.args).toEqual({ year: 2026, image: 'both', action: 'copy' });

    act(() => (picks()[0] as HTMLElement).click());
    expect(shown()?.getAttribute('src')).toBe('https://static-cdn/recap-summary.png');
    expect(previewAsks()).toHaveLength(2);
  });
  // Catches: a share that sends one picture while the card shows another.

  it("shows Rust's sentence when our picture could not be drawn", async () => {
    await open();
    next();
    next();
    next();
    await act(async () => {
      previewAsks()[0].reject('Could not draw your Recap image. Try again.');
    });
    expect(shown()?.getAttribute('data-recap-share-preview')).toBe('failed');
    expect(shown()?.textContent).toBe('Could not draw your Recap image. Try again.');
  });

  it('a refreshed story asks for its own picture and never shows the last one', async () => {
    const twitch_images = [{ card_id: 'summary', locale: 'en-US', url: 'https://static-cdn/recap-summary.png' }];
    await open(2026, ready(2026, { share: { twitch_images, link: 'https://www.twitch.tv/annual-recap', emote: 'available' } }));
    next();
    next();
    next();
    act(() => {
      card().querySelector('img')!.dispatchEvent(new Event('error'));
    });
    await act(async () => {
      previewAsks()[0].resolve({ data_url: OUR_PNG });
    });
    // The failed image asked Rust for fresh links: the new story has none.
    expect(storyAsks().at(-1)?.args).toEqual({ year: 2026, refresh: true });
    await settle(storyAsks().length - 1, ready(2026));
    expect(previewAsks()).toHaveLength(2);
    expect(shown()?.getAttribute('data-recap-share-preview')).toBe('drawing');
  });

  it('shows the emote line once granted: from the event for this year only, or from the answer', async () => {
    await open();
    next();
    next();
    next();
    expect(card().textContent).not.toContain('Recap emote unlocked');
    fire('recap-emote-granted', { year: 2025 });
    expect(card().textContent).not.toContain('Recap emote unlocked');
    fire('recap-emote-granted', { year: 2026 });
    expect(card().textContent).toContain('Recap emote unlocked');
  });

  it('shows the emote line at once when the answer says Granted', async () => {
    await open(2026, ready(2026, { share: { twitch_images: [], link: 'https://www.twitch.tv/annual-recap', emote: 'granted' } }));
    next();
    next();
    next();
    expect(card().textContent).toContain('Recap emote unlocked');
  });
});

// ---- State cards -------------------------------------------------------------

describe('answers that are not a story', () => {
  it('another account: "Sign in again" closes the story first, then signs in (S3-m2)', async () => {
    let openAtLogin: boolean | null = null;
    loginToTwitch.mockImplementation(async () => {
      openAtLogin = isOpen();
    });
    await open(2026, { state: 'account_mismatch' });
    expect(card().textContent).toContain('This Twitch session belongs to another account');
    act(() => button('Sign in again').click());
    expect(isOpen()).toBe(false);
    expect(loginToTwitch).toHaveBeenCalledTimes(1);
    expect(openAtLogin).toBe(false);
  });

  it('failed: "Try again" asks again', async () => {
    await open(2026, { state: 'failed' });
    act(() => button('Try again').click());
    expect(storyAsks().map((a) => [a.args.year, a.args.refresh])).toEqual([
      [2026, false],
      [2026, false],
    ]);
    await settle(1, ready(2026));
    expect(kind()).toBe('intro');
  });

  it('not ready: a state card with no button, and no paging', async () => {
    await open(2026, { state: 'not_ready' });
    expect(card().textContent).toContain('still in the oven');
    expect(card().querySelector('button')).toBeNull();
    next();
    expect(kind()).toBe('not_ready');
  });
});

// ---- The haul and the meme wall -------------------------------------------

describe('the haul and the meme wall', () => {
  const streamnook = {
    hours_text: '1,204',
    hours_label: 'hours watched on StreamNook',
    roast: null,
    member_text: null,
    stats: [],
    favorite: null,
    emotes: [],
    emotes_text: null,
  };
  const collection = {
    haul_text: '17',
    haul_label: 'new in your collection',
    rank: 'Completionist',
    rank_line: 'At this point the badges collect you.',
    twitch: {
      count_text: '12',
      label: 'new Twitch badges',
      total_text: '48 of 612 collected',
      badges: [{ id: 'b1', name: 'Hype Train 2026', image_url: 'https://static-cdn/b1.png' }],
      rarest: null,
    },
    seventv: null,
    accolades: null,
    standing: { place_text: '#4', line: 'Top ten collector on StreamNook', note: 'Among StreamNook members who opened their 2026 Recap' },
    supporter: { key: 'supporter', value_text: '14', label: 'months supporting StreamNook' },
  };
  const meme = (id: string, sent: boolean) => ({
    id,
    text: id.toUpperCase(),
    image_url: `https://cdn.7tv.app/emote/${id}/3x.webp`,
    still_url: `https://cdn.7tv.app/emote/${id}/3x_static.png`,
    count_text: sent ? '9 uses' : null,
  });
  const memes = {
    known_text: '1',
    known_label: "of chat's top 30 emotes are in your vocabulary",
    verdict: 'Tourist',
    verdict_line: 'Lurking with intent.',
    verdict_emote: null,
    wall: [meme('kekw', true), meme('xdd', false)],
    go_to: null,
    trending: [],
  };
  const goTo = (page: string) => {
    for (let i = 0; i < 12 && kind() !== page; i++) next();
    expect(kind()).toBe(page);
  };

  it('shows the standing, the badges and the months supporting StreamNook, and leaves the rank line to a haul with no standing', async () => {
    await open(2026, ready(2026, { collection, streamnook, memes }));
    goTo('collection');
    expect(card().querySelector('[data-recap-standing]')?.textContent).toContain('#4');
    expect(card().querySelector('[data-recap-standing]')?.textContent).toContain('Top ten collector on StreamNook');
    expect(card().querySelector('img[alt="Hype Train 2026"]')).not.toBeNull();
    expect(card().textContent).toContain('months supporting StreamNook');
    expect(card().textContent).not.toContain('At this point the badges collect you.');
  });

  it('a wall emote that will not load tries its still frame, and only then shows its name', async () => {
    await open(2026, ready(2026, { collection, streamnook, memes }));
    goTo('streamnook_memes');
    const tile = () => card().querySelector('[data-recap-meme="lit"]')!;
    expect(tile().querySelector('img')?.getAttribute('src')).toBe('https://cdn.7tv.app/emote/kekw/3x.webp');
    act(() => {
      tile().querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(tile().querySelector('img')?.getAttribute('src')).toBe('https://cdn.7tv.app/emote/kekw/3x_static.png');
    act(() => {
      tile().querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(tile().querySelector('img')).toBeNull();
    expect(tile().textContent).toBe('KEKW');
    expect(card().querySelector('[data-recap-meme="dim"]')).not.toBeNull();
  });
  // Catches: a wall of names where pictures should be (the animated file is heavy and can fail).

  it('allows tall cards to scroll instead of clipping, resets scroll on page change, and never truncates haul section titles', async () => {
    const richCollection = {
      ...collection,
      standing: null,
      seventv: {
        count_text: '66',
        label: 'new on 7TV',
        split_text: '62 paints, 4 badges',
        total_text: '120 paints and 12 badges in all',
        paints: [
          { id: 'p1', name: 'Salty Popcorn', data: { layers: [], shadows: [] } },
          { id: 'p2', name: 'Red Topaz', data: { layers: [], shadows: [] } },
        ],
        badges: [{ id: 'sb1', name: '7TV Anniversary', image_url: 'https://cdn.7tv.app/badge/sb1.png' }],
      },
    };
    await open(2026, ready(2026, { collection: richCollection, streamnook, memes }));
    goTo('collection');

    const zone = document.querySelector<HTMLElement>('[data-recap-zone]')!;
    expect(zone.className).toContain('overflow-y-auto');
    expect(zone.className).toContain('overscroll-contain');
    expect(card().className).toContain('min-h-full');

    const labels = [...card().querySelectorAll('p')].map((p) => ({ text: p.textContent ?? '', cls: p.className }));
    const twitchHeader = labels.find((l) => l.text.includes('new Twitch badges'));
    const seventvHeader = labels.find((l) => l.text.includes('new on 7TV'));
    expect(twitchHeader).toBeDefined();
    expect(twitchHeader?.cls).not.toContain('truncate');
    expect(seventvHeader).toBeDefined();
    expect(seventvHeader?.cls).not.toContain('truncate');

    zone.scrollTop = 120;
    next();
    expect(zone.scrollTop).toBe(0);
  });

  it('StreamNook stats card shows All time chip, uses favorite.avatar_url outside Twitch top 5, and scales 7-char stat values without truncating', async () => {
    const richStreamnook = {
      ...streamnook,
      stats: [
        { key: 'streams', value_text: '5,409', label: 'streams watched' },
        { key: 'points', value_text: '451,280', label: 'channel points collected for you' },
      ],
      favorite: {
        name: 'TheBurntPeanut',
        login: 'theburntpeanut',
        hours_text: '224 hours',
        avatar_url: 'https://static-cdn.jtvnw.net/peanut.png',
      },
    };
    await open(2025, ready(2025, { streamnook: richStreamnook }));
    goTo('streamnook_stats');

    expect(card().textContent).toContain('All time');
    expect(card().textContent).toContain('Most watched on StreamNook');
    expect(card().querySelector('img[src="https://static-cdn.jtvnw.net/peanut.png"]')).not.toBeNull();

    const pointsTile = card().querySelector('[data-streamnook-stat="points"]')!;
    const pointsNum = pointsTile.querySelector('span')!;
    expect(pointsNum.textContent).toContain('451,280');
    expect(pointsNum.className).not.toContain('truncate');
    expect(pointsNum.className).toContain('6.6cqw');

    goTo('share');
    expect(card().querySelector('[data-share-pick="twitch"]')?.textContent).toContain('2025');
    expect(card().querySelector('[data-share-pick="streamnook"]')?.textContent).toContain('All time');
    expect(card().querySelector('[data-share-pick="both"]')?.textContent).toContain('Side by side');
  });
});
