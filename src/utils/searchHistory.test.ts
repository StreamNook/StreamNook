// SN-298: recent searches learn the 'tags' mode; a row with a mode this build
// does not know is skipped, never thrown on.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addRecentSearch, loadRecentSearches } from './searchHistory';

const KEY = 'streamnook.search.recent';
let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('recent searches', () => {
  it('keeps a tags row through a save and a load', () => {
    // Fails without 'tags' in isRecent: the row is dropped on load.
    addRecentSearch('discover', 'Speedrun', 'tags');
    addRecentSearch('discover', 'xqc', 'streamers');
    expect(loadRecentSearches('discover')).toEqual([
      { query: 'xqc', mode: 'streamers' },
      { query: 'Speedrun', mode: 'tags' },
    ]);
  });

  it('a tags row and a channel row with the same text are two rows', () => {
    addRecentSearch('discover', 'Speedrun', 'tags');
    addRecentSearch('discover', 'speedrun', 'streamers');
    expect(loadRecentSearches('discover')).toHaveLength(2);
  });

  it('skips a row with an unknown mode', () => {
    store.set(KEY, JSON.stringify({ discover: [{ query: 'a', mode: 'videos' }, { query: 'b', mode: 'tags' }] }));
    expect(loadRecentSearches('discover')).toEqual([{ query: 'b', mode: 'tags' }]);
  });
});
