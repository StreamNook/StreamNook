// @vitest-environment happy-dom
// Twitch Recap on Android (twitch-events B3): the Following card above the
// loading, empty and list states, signed in only; its close saved at once
// with a "Recap hidden. Undo" row that a null push does not clear and an
// account change does; a stale snapshot after a null push keeps it hidden; the
// story as a full-screen cover that closes when the app moves under it; Back
// closing a clip over the story first; presses that start on a control never
// turning a page; a late answer for a year already left dropped; the duck
// while the thank-you video plays; the phone's share actions with results in
// place. New modules; the store half of the stale-snapshot rule is B2a's
// recapStory.test.ts.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Rust: each command answers from the table (an answer may return a promise
// or throw Rust's sentence); every call is kept.
const rust = vi.hoisted(() => ({
  answers: new Map<string, (args: Record<string, unknown> | undefined) => unknown>(),
  calls: [] as Array<{ cmd: string; args: Record<string, unknown> | undefined }>,
}));
const events = vi.hoisted(() => ({ handlers: new Map<string, (event: { payload: unknown }) => void>() }));
const duck = vi.hoisted(() => ({ taken: 0, released: 0 }));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (cmd: string, args?: Record<string, unknown>) => {
    rust.calls.push({ cmd, args });
    const answer = rust.answers.get(cmd);
    return answer ? answer(args) : null;
  },
  convertFileSrc: (p: string) => p,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: async (name: string, handler: (event: { payload: unknown }) => void) => {
    events.handlers.set(name, handler);
    return () => {
      if (events.handlers.get(name) === handler) events.handlers.delete(name);
    };
  },
  emit: async () => {},
}));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: true,
  IS_ANDROID: true,
}));
vi.mock('../player/liveVideo', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  duckLiveAudio: () => {
    duck.taken += 1;
    let done = false;
    return () => {
      if (done) return;
      done = true;
      duck.released += 1;
    };
  },
}));

import { useAppStore } from '../../stores/AppStore';
import { SHARE_RESULT_MS } from '../../components/recap/RecapShareCard';
import type { RecapStory } from '../../types/recap';
import { useMobileNavStore } from '../navStore';
import { MobileClipSheet } from '../watch/MobileClipSheet';
import { RecapFollowingCard } from './RecapFollowingCard';

const src = (p: string) => readFileSync(resolve(__dirname, '..', '..', '..', p), 'utf8');

const VIEWER = { user_id: '111', login: 'viewer', username: 'viewer', display_name: 'Viewer' };
const CARD = { year: 2026, hours_text: '812 hours watched' };
const STORY: RecapStory = {
  year: 2026,
  years: [2026, 2025],
  name: 'Viewer',
  login: 'viewer',
  avatar_url: null,
  cards: [
    {
      kind: 'community',
      title: 'Your community',
      stats: [{ key: 'subs_gifted', value_text: '12', label: 'subs gifted' }],
      top_clip: { url: 'https://clips.twitch.tv/Slug', title: 'Big play', thumb_url: null, views_text: '1,234 views' },
    },
    {
      kind: 'years',
      title: 'Your years on Twitch',
      bars: [
        { year: 2025, hours_text: '700 hours', fraction: 0.86 },
        { year: 2026, hours_text: '812 hours', fraction: 1 },
      ],
    },
    {
      kind: 'thank_you',
      title: 'Superfan status unlocked',
      streamer_name: 'Streamer',
      mp4_url: 'https://example.test/thanks.mp4',
      webm_url: 'https://example.test/thanks.webm',
    },
  ],
  share: { twitch_images: [], link: 'https://www.twitch.tv/annual-recap', emote: 'available' },
};
// Every dated section absent, so a snapshot applies only its recap fields.
const EMPTY_SNAPSHOT = {
  followed_live: [],
  followed_live_at: null,
  offline_follows: [],
  last_broadcasts: {},
  offline_at: null,
  recommended: [],
  recommended_cursor: null,
  recommended_at: null,
  hype_trains: [],
  hype_at: null,
  watch_streaks: {},
  streaks_at: null,
  drops_campaigns: [],
  drops_active_game_names: [],
  drops_at: null,
  continue_watching: [],
  continue_watching_at: null,
  unified_discover: [],
  unified_discover_at: null,
};

const appInitial = useAppStore.getState();
const navInitial = useMobileNavStore.getState();
let host: HTMLElement;
let root: Root;

beforeEach(() => {
  rust.calls.length = 0;
  rust.answers.clear();
  rust.answers.set('recap_story', () => ({ state: 'ready', story: STORY }));
  rust.answers.set('set_recap_home_card_dismissed', () => null);
  rust.answers.set('resolve_clip_media', () => ({ url: 'https://example.test/clip.mp4', quality: 'best', available: [] }));
  events.handlers.clear();
  duck.taken = 0;
  duck.released = 0;
  useAppStore.setState({ isAuthenticated: true, currentUser: VIEWER as never });
  useMobileNavStore.setState({ activeTab: 'following', sheetStack: [], mentionsOpen: false });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useAppStore.setState(appInitial, true);
  useMobileNavStore.setState(navInitial, true);
});

const q = (selector: string) => document.body.querySelector(selector) as HTMLElement | null;
const page = () => q('[data-recap-story] [data-recap-card]')?.getAttribute('data-recap-card') ?? null;
const clipButton = () => q('[data-recap-story] button[aria-label^="Play your top clip"]');
const chip = (year: number) =>
  Array.from(document.body.querySelectorAll<HTMLElement>('[aria-label="Recap year"] button')).find(
    (b) => b.textContent === String(year),
  ) ?? null;
const storyText = () => q('[data-recap-story]')?.textContent ?? '';
const dismissCalls = () => rust.calls.filter((c) => c.cmd === 'set_recap_home_card_dismissed').map((c) => c.args);
const flush = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

async function render(shown = true) {
  await act(async () => {
    root.render(
      <>
        <RecapFollowingCard shown={shown} />
        <MobileClipSheet />
      </>,
    );
  });
}
// The wire shapes (B1a): a `home-snapshot` push and a `get_home_snapshot` answer.
async function push(rev: number, card: typeof CARD | null) {
  await act(async () => {
    useAppStore.getState().applyHomeUpdate({ section: 'recap', rev, card } as never);
  });
}
async function snapshot(rev: number, card: typeof CARD | null) {
  await act(async () => {
    useAppStore.getState().applyHomeSnapshot({ ...EMPTY_SNAPSHOT, recap: card, recap_rev: rev } as never);
  });
}
async function tap(el: HTMLElement | null) {
  await act(async () => {
    el!.click();
  });
  await flush();
}
async function pointer(target: Element, type: 'pointerdown' | 'pointerup', x: number) {
  await act(async () => {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: 400, pointerId: 1 }));
  });
}
async function openStory() {
  await tap(q('[data-recap-open]'));
}

describe('the Recap card on Following', () => {
  it('Following mounts it above the loading, empty and list switch, for Twitch and All', () => {
    const following = src('src/mobile/screens/FollowingScreen.tsx');
    const card = following.indexOf("<RecapFollowingCard shown={activeFilter !== 'kick'} />");
    expect(card).toBeGreaterThan(0);
    expect(card).toBeLessThan(following.indexOf('{firstLoad ? ('));
  });

  it('shows the pushed card only signed in, and only when shown', async () => {
    await render();
    await push(1, CARD);
    expect(q('[data-recap-open]')?.textContent).toContain('Your 2026 Recap');
    expect(q('[data-recap-open]')?.textContent).toContain('812 hours watched');
    await act(async () => {
      useAppStore.setState({ isAuthenticated: false });
    });
    expect(q('[data-recap-open]')).toBeNull();
    await act(async () => {
      useAppStore.setState({ isAuthenticated: true });
    });
    await render(false);
    expect(q('[data-recap-open]')).toBeNull();
  });

  // T3-1, on the phone.
  it('a stale snapshot after a null push keeps the card hidden', async () => {
    await render();
    await push(1, CARD);
    expect(q('[data-recap-open]')).not.toBeNull();
    await push(2, null);
    expect(q('[data-recap-open]')).toBeNull();
    await snapshot(1, CARD);
    expect(q('[data-recap-open]')).toBeNull();
  });

  // X4-m10 (Android), V5-M2.
  it('the close saves the dismissal at once and leaves "Recap hidden. Undo", which the null push keeps', async () => {
    await render();
    await push(1, CARD);
    await tap(q('[data-recap-hide]'));
    expect(dismissCalls()).toEqual([{ year: 2026, dismissed: true }]);
    expect(q('[data-recap-open]')).toBeNull();
    expect(q('[data-recap-hidden-row]')?.textContent).toContain('Recap hidden.');
    expect(q('[data-recap-hidden-row]')?.textContent).toContain('Undo');
    await push(2, null);
    expect(q('[data-recap-hidden-row]')).not.toBeNull();
    await tap(q('[data-recap-undo]'));
    expect(dismissCalls()).toEqual([
      { year: 2026, dismissed: true },
      { year: 2026, dismissed: false },
    ]);
    await push(3, CARD);
    expect(q('[data-recap-hidden-row]')).toBeNull();
    expect(q('[data-recap-open]')).not.toBeNull();
  });

  it("a refused save puts the card back with Rust's sentence", async () => {
    rust.answers.set('set_recap_home_card_dismissed', () => {
      throw 'Sign in to Twitch first.';
    });
    await render();
    await push(1, CARD);
    await tap(q('[data-recap-hide]'));
    expect(q('[data-recap-hidden-row]')).toBeNull();
    expect(q('[data-recap-open]')?.textContent).toContain('Sign in to Twitch first.');
  });

  // V6-m5.
  it('an account change clears the Undo row', async () => {
    await render();
    await push(1, CARD);
    await tap(q('[data-recap-hide]'));
    expect(q('[data-recap-hidden-row]')).not.toBeNull();
    await act(async () => {
      useAppStore.setState({ currentUser: { ...VIEWER, user_id: '222' } as never });
    });
    expect(q('[data-recap-hidden-row]')).toBeNull();
  });
});

describe('the Recap story on the phone', () => {
  // X4-m8.
  it('opens as a full-screen cover sheet on the sheet stack, at the card year', async () => {
    await render();
    await push(1, CARD);
    await openStory();
    expect(q('[data-sheet-cover] [data-recap-story]')).not.toBeNull();
    expect(useMobileNavStore.getState().sheetStack).toHaveLength(1);
    expect(rust.calls.find((c) => c.cmd === 'recap_story')?.args).toEqual({ year: 2026, refresh: false });
    expect(page()).toBe('community');
  });

  it('the story is the cover sheet mounted beside the card, never inside a pressable', () => {
    const file = src('src/mobile/recap/RecapFollowingCard.tsx');
    expect(file).toContain('<MobileSheet open={story !== null} cover onClose={closeStory}>');
    const card = file.indexOf('data-recap-open=""');
    const sheet = file.indexOf('<MobileSheet open=');
    expect(card).toBeGreaterThan(0);
    // The sheet comes after the card's closing tags, as its sibling.
    expect(file.slice(card, sheet)).toContain('</button>');
  });

  // X4-m9, plus the link door and the account door.
  const moves: Array<[string, () => void]> = [
    ['another tab', () => useMobileNavStore.getState().setTab('browse')],
    ['the inbox opening (a mention or whisper tap)', () => useMobileNavStore.getState().setMentionsOpen(true)],
    ['a link or a tapped channel (dismissEverySheet)', () => useMobileNavStore.getState().closeLinkSheet()],
    ['an account change', () => useAppStore.setState({ currentUser: { ...VIEWER, user_id: '222' } as never })],
  ];
  it.each(moves)('closes on %s', async (_what, move) => {
    await render();
    await push(1, CARD);
    await openStory();
    expect(q('[data-recap-story]')).not.toBeNull();
    await act(async () => move());
    await flush();
    expect(q('[data-recap-story]')).toBeNull();
    expect(useMobileNavStore.getState().sheetStack).toEqual([]);
  });

  // S2-M3, the phone row. The host redraws while the clip is up: an unstable
  // onClose would re-register the story above the clip.
  it('Back closes a clip opened from the story first, then the story', async () => {
    await render();
    await push(1, CARD);
    await openStory();
    await tap(clipButton());
    expect(useAppStore.getState().clipModal?.url).toBe('https://clips.twitch.tv/Slug');
    expect(useMobileNavStore.getState().sheetStack).toHaveLength(2);
    await push(2, { ...CARD, hours_text: '813 hours watched' });
    await act(async () => {
      useMobileNavStore.getState().handleBack();
    });
    await flush();
    expect(useAppStore.getState().clipModal).toBeNull();
    expect(q('[data-recap-story]')).not.toBeNull();
    await act(async () => {
      useMobileNavStore.getState().handleBack();
    });
    await flush();
    expect(q('[data-recap-story]')).toBeNull();
  });

  // S-M5. The click that may follow a drag lands on the common parent (card
  // space) and must not page either.
  it('a swipe that starts on a control is not a page turn; one on card space is', async () => {
    await render();
    await push(1, CARD);
    await openStory();
    const stage = q('[data-recap-stage]')!;
    await pointer(clipButton()!, 'pointerdown', 300);
    await pointer(stage, 'pointerup', 100);
    await tap(stage);
    expect(page()).toBe('community');
    expect(useAppStore.getState().clipModal).toBeNull();
    await pointer(stage, 'pointerdown', 300);
    await pointer(stage, 'pointerup', 100);
    expect(page()).toBe('years');
  });

  // V5-m4.
  it('a tap beside the 9:16 column closes the story; a tap in it does not', async () => {
    await render();
    await push(1, CARD);
    await openStory();
    await tap(q('[data-recap-column]'));
    expect(q('[data-recap-story]')).not.toBeNull();
    await tap(q('[data-recap-story]'));
    expect(q('[data-recap-story]')).toBeNull();
  });

  // S-M8.
  it('drops a late answer for a year the viewer already left', async () => {
    let late: (answer: unknown) => void = () => {};
    rust.answers.set('recap_story', (args) =>
      args?.year === 2025
        ? new Promise((r) => {
            late = r;
          })
        : { state: 'ready', story: STORY },
    );
    await render();
    await push(1, CARD);
    await openStory();
    await tap(chip(2025));
    expect(page()).toBe('loading');
    await tap(chip(2026));
    expect(page()).toBe('community');
    await act(async () => {
      late({
        state: 'ready',
        story: {
          ...STORY,
          year: 2025,
          cards: [{ kind: 'intro', title: 'Your 2025 on Twitch', hours_text: '700 hours', days_text: null }],
        },
      });
    });
    await flush();
    expect(page()).toBe('community');
    expect(chip(2026)?.getAttribute('aria-pressed')).toBe('true');
  });

  // D14 (Android), S2-m7.
  it('ducks the live audio while the thank-you video plays, and lets go on pause and on close', async () => {
    rust.answers.set('recap_story', () => ({ state: 'ready', story: { ...STORY, cards: [STORY.cards[2]] } }));
    await render();
    await push(1, CARD);
    await openStory();
    expect(page()).toBe('thank_you');
    const video = q('[data-recap-story] video') as HTMLVideoElement;
    expect(video.controls).toBe(true);
    expect(video.autoplay).toBe(false);
    await act(async () => {
      await video.play();
    });
    expect({ ...duck }).toEqual({ taken: 1, released: 0 });
    await act(async () => {
      video.pause();
    });
    expect({ ...duck }).toEqual({ taken: 1, released: 1 });
    await act(async () => {
      await video.play();
    });
    await tap(q('[data-recap-close]'));
    expect(q('[data-recap-story]')).toBeNull();
    expect({ ...duck }).toEqual({ taken: 2, released: 2 });
  });

  // R-M7.
  it('asks Rust once for fresh media links when the video fails', async () => {
    rust.answers.set('recap_story', () => ({ state: 'ready', story: { ...STORY, cards: [STORY.cards[2]] } }));
    await render();
    await push(1, CARD);
    await openStory();
    const refreshes = () => rust.calls.filter((c) => c.cmd === 'recap_story' && c.args?.refresh === true).length;
    await act(async () => {
      q('[data-recap-story] source[type="video/mp4"]')!.dispatchEvent(new Event('error'));
    });
    await flush();
    expect(refreshes()).toBe(1);
    await act(async () => {
      q('[data-recap-story] source[type="video/mp4"]')!.dispatchEvent(new Event('error'));
    });
    await flush();
    expect(refreshes()).toBe(1);
  });

  // D17, with Android's Save falling back to the share sheet.
  it("offers Share, Save image and Copy link; a result stays on its button for 1.5 s, a refusal shows Rust's sentence", async () => {
    rust.answers.set('recap_story', () => ({ state: 'ready', story: { ...STORY, cards: [] } }));
    rust.answers.set('recap_share', (args) => {
      if (args?.action === 'save') return { result: 'shared', path: null };
      throw "Could not get Twitch's Recap image. Try again.";
    });
    rust.answers.set('recap_share_preview', () => ({ data_url: 'data:image/png;base64,iVBORw0KGgo=' }));
    await render();
    await push(1, CARD);
    await openStory();
    expect(page()).toBe('share');
    // The preview is the PNG Rust drew, the one Save and Share send.
    expect(rust.calls.filter((c) => c.cmd === 'recap_share_preview').map((c) => c.args)).toEqual([{ year: 2026, image: 'ours' }]);
    expect(q('[data-recap-share-preview]')?.getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgo=');
    const actions = Array.from(document.body.querySelectorAll('[data-share-action]')).map((b) =>
      b.getAttribute('data-share-action'),
    );
    expect(actions).toEqual(['share', 'save', 'link']);
    const save = q('[data-share-action="save"]')!;
    await tap(save);
    expect(rust.calls.find((c) => c.cmd === 'recap_share')?.args).toEqual({ year: 2026, image: 'ours', action: 'save' });
    expect(save.textContent).toBe('Shared');
    const link = q('[data-share-action="link"]')!;
    await tap(link);
    expect(link.textContent).toBe("Could not get Twitch's Recap image. Try again.");
    await act(async () => {
      await new Promise((r) => setTimeout(r, SHARE_RESULT_MS + 100));
    });
    expect(save.textContent).toBe('Save image');
    expect(link.textContent).toBe('Copy link');
  });

  it('the emote line says unlocked only once Twitch granted it for this year', async () => {
    rust.answers.set('recap_story', () => ({ state: 'ready', story: { ...STORY, cards: [] } }));
    await render();
    await push(1, CARD);
    await openStory();
    expect(storyText()).not.toContain('Recap emote unlocked');
    await act(async () => {
      events.handlers.get('recap-emote-granted')!({ payload: { year: 2025 } });
    });
    expect(storyText()).not.toContain('Recap emote unlocked');
    await act(async () => {
      events.handlers.get('recap-emote-granted')!({ payload: { year: 2026 } });
    });
    expect(storyText()).toContain('Recap emote unlocked');
  });
});
