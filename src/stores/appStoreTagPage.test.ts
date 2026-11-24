// SN-298: the Tag page is a Home tab ('tag') with a return record, a back step
// that leaves a forward step, and the same choreography as a category (full
// screen first, another platform switches to Twitch). Node environment: the
// store alone.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invokeMock = vi.hoisted(() => vi.fn(async (_cmd: string, _args?: unknown): Promise<unknown> => undefined));
vi.mock('@tauri-apps/api/core', () => ({ invoke: (cmd: string, args?: unknown) => invokeMock(cmd, args) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(),
}));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));
const leave = vi.hoisted(() => vi.fn());
vi.mock('../utils/windowFullscreen', async (original) => ({
  ...(await original<typeof import('../utils/windowFullscreen')>()),
  exitPlayerFullscreen: leave,
}));
const activity = vi.hoisted(() => vi.fn());
vi.mock('../services/logService', async (original) => ({
  ...(await original<typeof import('../services/logService')>()),
  trackActivity: activity,
}));

import { tagReturnTarget, useAppStore } from './AppStore';
import type { TwitchCategory } from '../types';

const get = () => useAppStore.getState();
const initialState = useAppStore.getState();
const art: TwitchCategory = { id: '509660', name: 'Art', box_art_url: '' };
const chess: TwitchCategory = { id: '743', name: 'Chess', box_art_url: '' };

beforeEach(() => {
  useAppStore.setState(initialState, true);
  useAppStore.setState({
    isHomeActive: true,
    isAuthenticated: true,
    activePlatform: 'all',
    homeActiveTab: 'recommended',
    isPlayerFullscreen: false,
  });
  leave.mockClear();
  invokeMock.mockClear();
});

describe('opening the Tag page', () => {
  it('from Discover lands on the tag tab with the tags and where it came from', () => {
    // Fails without openTagPage: there is no tab, field or return to land on.
    useAppStore.setState({ isHomeActive: false });
    get().openTagPage(['Speedrun']);
    expect(get()).toMatchObject({
      homeActiveTab: 'tag',
      homeTagPage: ['Speedrun'],
      homeTagReturn: { tab: 'recommended', category: null },
      isHomeActive: true,
    });
  });

  it('removes White_Space, drops case duplicates and keeps the first 5', () => {
    // Fails without normalizePageTags: a replayed "dark souls" drew a chip Rust sends as "darksouls".
    get().openTagPage([' dark souls ', 'darksouls']);
    expect(get().homeTagPage).toEqual(['darksouls']);
    get().openTagPage(['A', 'a', 'B', 'C', 'D', 'E', 'F']);
    expect(get().homeTagPage).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('does nothing for no tags', () => {
    get().openTagPage([]);
    get().openTagPage(['   ']);
    expect(get().homeActiveTab).toBe('recommended');
    expect(get().homeTagPage).toEqual([]);
  });

  it('leaves the player full screen first', () => {
    // Fails without the choreography: the page opened under the full screen player.
    useAppStore.setState({ isPlayerFullscreen: true });
    get().openTagPage(['Speedrun']);
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('switches another platform to Twitch and keeps All', () => {
    // Fails without the switch: Kick's view showed a Twitch-only page.
    useAppStore.setState({ activePlatform: 'kick' });
    get().openTagPage(['Speedrun']);
    expect(get().activePlatform).toBe('twitch');
    useAppStore.setState({ activePlatform: 'all' });
    get().openTagPage(['Chill']);
    expect(get().activePlatform).toBe('all');
  });

  it('keeps where it came from when opened again on the page', () => {
    get().openTagPage(['Speedrun']);
    get().openTagPage(['Chill']);
    expect(get().homeTagReturn).toEqual({ tab: 'recommended', category: null });
    expect(get().homeTagPage).toEqual(['Chill']);
  });

  it('ends every forward step', () => {
    useAppStore.setState({
      homeLastExitedCategory: art,
      homeLastExitedProviderCategory: { provider: 'kick', id: '1', name: 'Art' } as never,
      homeLastExitedTag: { tags: ['Old'], from: { tab: 'recommended', category: null } },
    });
    get().openTagPage(['Speedrun']);
    expect(get()).toMatchObject({
      homeLastExitedCategory: null,
      homeLastExitedProviderCategory: null,
      homeLastExitedTag: null,
    });
  });
});

describe('back and forward', () => {
  it('back returns where it came from and leaves a forward step; forward re-enters', () => {
    // Fails without the tag steps: Back did nothing on the Tag page and Forward could not return.
    get().openTagPage(['Speedrun']);
    get().navigateBack();
    expect(get()).toMatchObject({
      homeActiveTab: 'recommended',
      homeTagPage: [],
      homeTagReturn: null,
      homeLastExitedTag: { tags: ['Speedrun'], from: { tab: 'recommended', category: null } },
    });
    get().navigateForward();
    expect(get()).toMatchObject({
      homeActiveTab: 'tag',
      homeTagPage: ['Speedrun'],
      homeTagReturn: { tab: 'recommended', category: null },
      homeLastExitedTag: null,
    });
  });

  it('a category return restores the category, and forward needs that same category', () => {
    useAppStore.setState({ homeActiveTab: 'category', homeSelectedCategory: art });
    get().openTagPage(['Chill']);
    expect(get().homeTagReturn).toEqual({ tab: 'category', category: art });
    get().navigateBack();
    expect(get()).toMatchObject({ homeActiveTab: 'category', homeSelectedCategory: art });
    useAppStore.setState({ homeSelectedCategory: chess });
    get().navigateForward();
    expect(get().homeActiveTab).toBe('category');
    useAppStore.setState({ homeSelectedCategory: art });
    get().navigateForward();
    expect(get().homeActiveTab).toBe('tag');
  });

  it('setTagPageTags: [] steps back, a sixth is refused, and off the page it refuses', () => {
    // Fails without the rules: a sixth tag was written, or removing the last chip left an empty page.
    get().openTagPage(['A']);
    expect(get().setTagPageTags(['A', 'B', 'C', 'D', 'E', 'F'])).toBe(false);
    expect(get().homeTagPage).toEqual(['A']);
    expect(get().setTagPageTags(['A', ' b c '])).toBe(true);
    expect(get().homeTagPage).toEqual(['A', 'bc']);
    expect(get().setTagPageTags([])).toBe(true);
    expect(get()).toMatchObject({
      homeActiveTab: 'recommended',
      homeTagPage: [],
      homeLastExitedTag: { tags: ['A', 'bc'], from: { tab: 'recommended', category: null } },
    });
    expect(get().setTagPageTags(['X'])).toBe(false);
    expect(get().homeTagPage).toEqual([]);
  });

  it('setHomeActiveTab("tag") with no tags is ignored', () => {
    get().setHomeActiveTab('tag');
    expect(get().homeActiveTab).toBe('recommended');
  });
});

describe('the return rule', () => {
  it('a missing return or a category return with no category lands on Following or Discover', () => {
    // Fails without tagReturnTarget: leaving landed on an empty category tab.
    expect(tagReturnTarget(null, true)).toEqual({ tab: 'following', category: null });
    expect(tagReturnTarget(null, false)).toEqual({ tab: 'recommended', category: null });
    expect(tagReturnTarget({ tab: 'category', category: null }, true)).toEqual({ tab: 'following', category: null });
    expect(tagReturnTarget({ tab: 'tag', category: null }, false)).toEqual({ tab: 'recommended', category: null });
    expect(tagReturnTarget({ tab: 'browse', category: art }, true)).toEqual({ tab: 'browse', category: null });
    expect(tagReturnTarget({ tab: 'category', category: art }, true)).toEqual({ tab: 'category', category: art });
  });

  it('leaving for Kick on the Tag page lands on its return, never on an empty category', () => {
    // Fails without the leave: Kick's view kept a Twitch-only page, or landed on an empty category tab.
    useAppStore.setState({ homeActiveTab: 'tag', homeTagPage: ['A'], homeTagReturn: null, isAuthenticated: false });
    get().setActivePlatform('kick');
    expect(get()).toMatchObject({ homeActiveTab: 'recommended', homeTagPage: [], homeTagReturn: null });
    useAppStore.setState({
      activePlatform: 'all',
      homeActiveTab: 'tag',
      homeTagPage: ['A'],
      homeTagReturn: { tab: 'category', category: null },
      isAuthenticated: true,
    });
    get().setActivePlatform('kick');
    expect(get().homeActiveTab).toBe('following');
    // A Twitch category is the old platform's: its Categories tab instead.
    useAppStore.setState({
      activePlatform: 'all',
      homeActiveTab: 'tag',
      homeTagPage: ['A'],
      homeTagReturn: { tab: 'category', category: art },
    });
    get().setActivePlatform('kick');
    expect(get()).toMatchObject({ homeActiveTab: 'browse', homeSelectedCategory: null });
  });

  it('a search launched from the Tag page returns to the return tab after leaving for Kick', () => {
    // Fails without the conversion: the search returned to a Twitch-only page on Kick.
    useAppStore.setState({
      homeActiveTab: 'search',
      searchReturnTab: 'tag',
      homeTagPage: ['A'],
      homeTagReturn: { tab: 'following', category: null },
    });
    get().setActivePlatform('kick');
    expect(get()).toMatchObject({ homeActiveTab: 'search', searchReturnTab: 'following', homeTagPage: [] });
  });

  it('switching between All and Twitch keeps the page and drops the forward step', () => {
    useAppStore.setState({
      homeActiveTab: 'tag',
      homeTagPage: ['A'],
      homeTagReturn: { tab: 'following', category: null },
      homeLastExitedTag: { tags: ['Old'], from: { tab: 'following', category: null } },
    });
    get().setActivePlatform('twitch');
    expect(get()).toMatchObject({ homeActiveTab: 'tag', homeTagPage: ['A'], homeLastExitedTag: null });
  });
});

describe('a new destination forgets the tag forward step', () => {
  const record = () =>
    useAppStore.setState({
      homeActiveTab: 'recommended',
      homeLastExitedTag: { tags: ['A'], from: { tab: 'recommended', category: null } },
    });

  it('forgetTagForward, openStreamCategory and setHomeSelectedCategory clear it; a plain tab set does not', () => {
    // Fails without the clears: a forward step to an old Tag page survived a deliberate new destination.
    record();
    get().forgetTagForward();
    expect(get().homeLastExitedTag).toBeNull();
    record();
    get().openStreamCategory({ kind: 'twitch', category: chess });
    expect(get().homeLastExitedTag).toBeNull();
    record();
    get().setHomeSelectedCategory(chess);
    expect(get().homeLastExitedTag).toBeNull();
    record();
    get().setHomeActiveTab('following');
    expect(get().homeLastExitedTag).not.toBeNull();
  });

  it('a category opened from the Tag page drops the page', () => {
    get().openTagPage(['Speedrun']);
    get().openStreamCategory({ kind: 'twitch', category: chess });
    expect(get()).toMatchObject({
      homeActiveTab: 'category',
      homeSelectedCategory: chess,
      homeTagPage: [],
      homeTagReturn: null,
    });
  });
});

describe('offline room rows drop the live tags (source pin)', () => {
  it('both offline-room currentStream writes clear tags', () => {
    // Fails without `tags: undefined`: a VOD in the offline room kept the live stream's tags in its row.
    const src = readFileSync(resolve(__dirname, 'AppStore.ts'), 'utf8');
    expect(src).toContain(
      'currentStream: cs ? { ...cs, title: vod.title, game_name: vod.category || cs.game_name, started_at: vod.created_at, tags: undefined } : cs,',
    );
    expect(src).toContain(
      "currentStream: cs ? { ...cs, title: room?.last_title || '', game_name: room?.last_category || '', started_at: '', tags: undefined } : cs,",
    );
  });
});
