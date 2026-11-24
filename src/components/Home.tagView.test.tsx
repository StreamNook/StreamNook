// @vitest-environment happy-dom
// SN-298: Home's side of the Tag page and the search Tags mode. The Tag view
// renders on the 'tag' tab and survives the automatic tab choice; the
// orphaned-search guard never returns to an empty Tag page; the tab strip and a
// category pill forget the Tag forward step; the search dropdown opens on focus
// with a Channels / Categories / Tags pill row whose presses keep the bar open;
// Enter runs the shown mode by one resolved branch, Tags first; a Tags pick, a
// suggestion, "Tags on these streams" and a replayed 'tags' recent open the Tag
// page and write no search state.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionGlobalConfig } from 'framer-motion';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { TwitchCategory, TwitchStream } from '../types';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Node's own localStorage stub lacks most of the Storage API here.
const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: (i: number) => [...memory.keys()][i] ?? null,
  get length() {
    return memory.size;
  },
});

// Calls are recorded; the slow ones (category pages, the Tag page, every
// search) never settle unless a test answers them, so nothing lands late.
const rust = vi.hoisted(() => {
  const calls: Array<{ cmd: string; args: Record<string, unknown> | undefined }> = [];
  const HELD = new Set([
    'get_streams_by_game',
    'get_streams_by_game_name',
    'get_streams_by_game_with_tags',
    'get_category_info',
    'get_clips_by_game',
    'get_videos_by_game',
    'get_top_games_paginated',
    'category_share_link',
    'category_tag_suggestions',
    'get_streams_by_tags',
    'provider_directory',
    'provider_categories',
    'provider_search',
    'search_platforms',
    'search_channels',
    'search_categories',
  ]);
  const answers = new Map<string, () => Promise<unknown>>();
  const invoke = (cmd: string, args?: Record<string, unknown>) => {
    calls.push({ cmd, args });
    const answer = answers.get(cmd);
    if (answer) return answer();
    if (HELD.has(cmd)) return new Promise(() => {});
    return Promise.resolve(null);
  };
  return { calls, answers, invoke };
});

vi.mock('@tauri-apps/api/core', () => ({
  invoke: rust.invoke,
  convertFileSrc: (path: string) => path,
  Channel: class {
    onmessage: (message: unknown) => void = () => {};
  },
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import Home from './Home';
import { useAppStore } from '../stores/AppStore';
import { loadRecentSearches } from '../utils/searchHistory';
import { ENTER_HINT } from '../utils/streamTags';

const initialState = useAppStore.getState();
const ALPHA: TwitchCategory = { id: '1', name: 'Alpha', box_art_url: '' };

const stream = (id: string, login: string, tags?: string[]): TwitchStream => ({
  id,
  user_id: `u${id}`,
  user_name: login,
  user_login: login,
  title: `${login} title`,
  viewer_count: 10,
  game_id: '1',
  game_name: 'Alpha',
  thumbnail_url: '',
  started_at: '2026-01-01T00:00:00Z',
  tags,
});

let root: Root | null = null;
let host: HTMLElement;

const mount = async () => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(<Home />);
  });
};
const setStore = async (patch: Record<string, unknown>) => {
  await act(async () => {
    useAppStore.setState(patch as never);
  });
};
const callsOf = (cmd: string) => rust.calls.filter((c) => c.cmd === cmd);
const sleep = (ms: number) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
const click = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to click');
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
};
const mouseDown = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  await act(async () => {
    el.dispatchEvent(ev);
  });
  return ev;
};
const tabButton = (name: string) =>
  Array.from(host.querySelectorAll('button')).find(
    (b) => b.getAttribute('aria-label') === name || b.textContent?.trim() === name,
  );
const buttonNamed = (name: string) =>
  Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === name);
const searchInput = () => host.querySelector('input.text-center') as HTMLInputElement;
const dropdown = () => document.body.querySelector('[data-search-pills]')?.parentElement ?? null;
const pill = (label: string) =>
  Array.from(document.body.querySelectorAll('[data-search-pills] button')).find((b) => b.textContent === label);
const pillLabels = () => Array.from(document.body.querySelectorAll('[data-search-pills] button')).map((b) => b.textContent);
const dropdownButton = (text: string) =>
  Array.from(dropdown()?.querySelectorAll('button') ?? []).find((b) => b.textContent?.includes(text));
const openSearch = async () => {
  await click(host.querySelector('svg.lucide-search')?.closest('button'));
  await act(async () => {
    searchInput().focus();
    searchInput().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  });
  await sleep(0);
};
const type = async (value: string) => {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(searchInput(), value);
    searchInput().dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const enter = async () => {
  await act(async () => {
    searchInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  });
};
const tagAnswer = (labels: string[], offer: string | null = null) =>
  rust.answers.set('search_stream_tags', () => Promise.resolve({ labels, offer_typed: offer, retry_after_ms: null }));

const openTag = vi.fn();
const forget = vi.fn();

beforeEach(() => {
  rust.calls.length = 0;
  rust.answers.clear();
  openTag.mockReset();
  forget.mockReset();
  localStorage.clear();
  useAppStore.setState(initialState, true);
  useAppStore.setState({ activePlatform: 'twitch', isHomeActive: true, autoSelectHomeTab: vi.fn() } as never);
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root!.unmount();
    });
    root = null;
  }
  host?.remove();
});

describe('the Tag view in Home', () => {
  it('renders the Tag page on the tag tab and keeps it through auth and follow changes', async () => {
    // Fails without the auto-select skip: an auth or follows change jumps to Following.
    const auto = vi.fn();
    await setStore({
      homeActiveTab: 'tag',
      homeTagPage: ['English'],
      homeTagReturn: { tab: 'recommended', category: null },
      isAuthenticated: false,
      autoSelectHomeTab: auto,
    });
    await mount();
    expect(host.textContent).toContain('Streams tagged');
    expect(callsOf('get_streams_by_tags')[0]?.args).toEqual({ tags: ['English'], cursor: null, limit: 30 });
    // No tab in the strip is highlighted on the Tag page.
    expect(host.querySelectorAll('.glaze-selected')).toHaveLength(0);
    await setStore({ isAuthenticated: true, followedStreams: [stream('1', 'alpha')] });
    expect(useAppStore.getState().homeActiveTab).toBe('tag');
    expect(auto).not.toHaveBeenCalled();
  });

  it('an orphaned search launched from an emptied Tag page falls back to Following', async () => {
    // Fails without the guard: it returned to a Tag page with no tags.
    await setStore({ homeActiveTab: 'search', searchReturnTab: 'tag', homeTagPage: [], isAuthenticated: true });
    await mount();
    expect(useAppStore.getState().homeActiveTab).toBe('following');
  });

  it('a tab-strip click and a category pill forget the Tag forward step', async () => {
    // Fails without forgetTagForward in the handlers: Forward led back to an old Tag page.
    await setStore({ homeActiveTab: 'recommended', recommendedStreams: [stream('1', 'alpha')], forgetTagForward: forget });
    await mount();
    await click(tabButton('Discover'));
    expect(forget).toHaveBeenCalledTimes(1);
    await click(buttonNamed('Alpha'));
    expect(forget).toHaveBeenCalledTimes(2);
  });
});

describe('Home source (Guard pins)', () => {
  const home = readFileSync(resolve(__dirname, 'Home.tsx'), 'utf8').replace(/\r\n/g, '\n');

  it('passes the Tag page return tab to categoryTagsFor', () => {
    // Fails without it: the clear effect wiped a category's picks on the way to the Tag page.
    expect(home).toContain('tagReturnTab: homeTagReturn?.tab ?? null,');
  });

  it("runs the 'tags' branch before any search state is written, and that path writes none", () => {
    const start = home.indexOf('const handleSearch = async (');
    const tags = home.indexOf("if (mode === 'tags') {", start);
    const firstWrite = home.indexOf('setHistoryOpen(false);', start);
    expect(start).toBeGreaterThan(-1);
    expect(tags).toBeGreaterThan(start);
    expect(tags).toBeLessThan(firstWrite);
    const openStart = home.indexOf('const openTagFromSearch = (raw: string) => {');
    const open = home.slice(openStart, home.indexOf('\n    };', openStart));
    expect(openStart).toBeGreaterThan(-1);
    for (const write of ['setSearchMode(', 'setSearchReturnTab(', 'setActiveTab(']) expect(open).not.toContain(write);
    expect(home).not.toContain('forceStreamers');
    expect(home).not.toContain('forceCategories');
  });

  it('a pill press writes only the picked mode', () => {
    const at = home.indexOf('onMouseDown={(e) => { e.preventDefault(); setSearchPick(p.mode); }}');
    expect(at).toBeGreaterThan(-1);
    expect(home.slice(at, home.indexOf('}}', at) + 2)).not.toContain('setSearchMode(');
  });
});

describe('the search pill row', () => {
  it('opens on focus with no recents, and its presses keep the bar open', async () => {
    // Fails without it: the dropdown rendered nothing until there were recents, and a click lost to onBlur closed the bar.
    await setStore({ homeActiveTab: 'recommended' });
    await mount();
    await openSearch();
    expect(pillLabels()).toEqual(['Channels', 'Categories', 'Tags']);
    expect(pill('Channels')?.getAttribute('aria-pressed')).toBe('true');
    for (const label of ['Categories', 'Tags', 'Channels']) {
      const ev = await mouseDown(pill(label));
      expect(ev.defaultPrevented).toBe(true);
      expect(dropdown()).not.toBeNull();
      expect(pill(label)?.getAttribute('aria-pressed')).toBe('true');
    }
  });

  it('has no Tags pill on another platform, where Enter searches that platform', async () => {
    await setStore({ homeActiveTab: 'recommended', activePlatform: 'kick' });
    await mount();
    await openSearch();
    expect(pillLabels()).toEqual(['Channels', 'Categories']);
    await type('xqc');
    await enter();
    expect(callsOf('provider_search')[0]?.args).toEqual({ provider: 'kick', query: 'xqc' });
  });
});

describe('Enter runs one resolved mode', () => {
  it('Channels on Following searches every platform the bar searches, not one category (Guard)', async () => {
    await setStore({ homeActiveTab: 'following', isAuthenticated: true });
    await mount();
    await openSearch();
    await type('xqc');
    await enter();
    expect(callsOf('search_platforms')).toHaveLength(1);
    expect(callsOf('search_channels')).toHaveLength(0);
  });

  it('a channel search inside a category filters to it', async () => {
    await setStore({ homeActiveTab: 'recommended', homeSelectedCategory: ALPHA });
    await mount();
    await openSearch();
    await type('xqc');
    await enter();
    expect(useAppStore.getState().homeActiveTab).toBe('search');
    await enter();
    expect(callsOf('search_channels')).toHaveLength(1);
  });

  it('Categories picked, then Enter, searches categories', async () => {
    await setStore({ homeActiveTab: 'following', isAuthenticated: true });
    await mount();
    await openSearch();
    await mouseDown(pill('Categories'));
    await type('just');
    await enter();
    expect(callsOf('search_categories')).toHaveLength(1);
    expect(callsOf('search_platforms')).toHaveLength(0);
  });

  it('with no pick, Browse searches categories', async () => {
    await setStore({ homeActiveTab: 'browse' });
    await mount();
    await openSearch();
    await type('just');
    await enter();
    expect(callsOf('search_categories')).toHaveLength(1);
  });
});

describe('the search Tags mode', () => {
  it('Enter on the answer for this text opens the Tag page with its first label and records a tags recent', async () => {
    // Fails without Tags mode: Tags text went to the channel search.
    tagAnswer(['Speedrun', 'Speedrunner'], 'spee');
    await setStore({ homeActiveTab: 'recommended', openTagPage: openTag });
    await mount();
    await openSearch();
    await mouseDown(pill('Tags'));
    expect(searchInput().placeholder).toBe('Search tags');
    await type('spee');
    await sleep(300);
    await enter();
    expect(openTag).toHaveBeenCalledWith(['Speedrun']);
    expect(loadRecentSearches('discover')[0]).toEqual({ query: 'Speedrun', mode: 'tags' });
    expect(callsOf('search_platforms')).toHaveLength(0);
    expect(dropdown()).toBeNull();
  });

  it('Enter before the answer waits, then opens on it', async () => {
    // Fails without the wait: an early Enter picked nothing, or picked from older text.
    let release!: (v: unknown) => void;
    rust.answers.set('search_stream_tags', () => new Promise((r) => (release = r)));
    await setStore({ homeActiveTab: 'recommended', openTagPage: openTag });
    await mount();
    await openSearch();
    await mouseDown(pill('Tags'));
    await type('spee');
    await enter();
    expect(openTag).not.toHaveBeenCalled();
    await sleep(300);
    await act(async () => release({ labels: ['Speedrun'], offer_typed: null, retry_after_ms: null }));
    expect(openTag).toHaveBeenCalledWith(['Speedrun']);
  });

  it('an Enter with nothing to pick says why in the pill row', async () => {
    tagAnswer([]);
    await setStore({ homeActiveTab: 'recommended', openTagPage: openTag });
    await mount();
    await openSearch();
    await mouseDown(pill('Tags'));
    await type('x!');
    await sleep(300);
    await enter();
    expect(openTag).not.toHaveBeenCalled();
    expect(document.body.querySelector('[data-search-pills]')?.textContent).toContain(ENTER_HINT.invalid);
  });

  it("a suggestion row's mouse down opens the Tag page", async () => {
    tagAnswer(['Speedrun', 'Speedrunner']);
    await setStore({ homeActiveTab: 'recommended', openTagPage: openTag });
    await mount();
    await openSearch();
    await mouseDown(pill('Tags'));
    await type('spee');
    await sleep(300);
    const ev = await mouseDown(dropdownButton('Speedrunner'));
    expect(ev.defaultPrevented).toBe(true);
    expect(openTag).toHaveBeenCalledWith(['Speedrunner']);
  });

  it('an empty Tags box offers the tags on the rows already loaded', async () => {
    await setStore({
      homeActiveTab: 'recommended',
      recommendedStreams: [stream('1', 'alpha', ['English', 'Chill']), stream('2', 'beta', ['English'])],
      openTagPage: openTag,
    });
    await mount();
    await openSearch();
    await mouseDown(pill('Tags'));
    expect(dropdown()?.textContent).toContain('Tags on these streams');
    await mouseDown(dropdownButton('English'));
    expect(openTag).toHaveBeenCalledWith(['English']);
    expect(callsOf('search_stream_tags')).toHaveLength(0);
  });

  it('a replayed tags recent opens the Tag page with its spaces removed and writes no search state', async () => {
    // Fails if the 'tags' branch runs after setSearchReturnTab: a search that never ran gets a return.
    localStorage.setItem('streamnook.search.recent', JSON.stringify({ discover: [{ query: 'dark souls', mode: 'tags' }] }));
    const setReturn = vi.fn();
    await setStore({ homeActiveTab: 'recommended', openTagPage: openTag, setSearchReturnTab: setReturn });
    await mount();
    await openSearch();
    const recent = dropdownButton('dark souls');
    expect(recent?.textContent).toContain('Tag');
    await mouseDown(recent);
    expect(openTag).toHaveBeenCalledWith(['darksouls']);
    expect(setReturn).not.toHaveBeenCalled();
    for (const cmd of ['search_platforms', 'search_channels', 'search_categories', 'provider_search']) {
      expect(callsOf(cmd)).toHaveLength(0);
    }
    expect(loadRecentSearches('discover')[0]).toEqual({ query: 'darksouls', mode: 'tags' });
  });
});
