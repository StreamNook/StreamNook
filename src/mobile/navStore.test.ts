// What takes Back before the full player shrinks (SN-30): the list the watch
// layer's Back claim reads must match what handleBack really does first.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} };
  g.CustomEvent ??= class {
    constructor(
      public type: string,
      public init?: unknown,
    ) {}
  };
});
vi.mock('../stores/AppStore', () => ({
  useAppStore: { getState: () => ({ streamUrl: 'https://example.test/live.m3u8', isLoading: false }) },
}));
vi.mock('./phonePrefs', () => ({ startTab: () => 'following' }));

import { backTakenBeforePlayer, useMobileNavStore } from './navStore';

const base = {
  sheetStack: [] as string[],
  songsOpen: false,
  songsFocus: null,
  mentionsOpen: false,
  myClipsOpen: false,
  settingsView: null as string | null,
  cosmeticsOpen: false,
  browseCategory: null,
  playerMode: 'full' as const,
};

describe('Back before the player', () => {
  it.each([
    { sheetStack: ['quality'] },
    { songsOpen: true },
    { mentionsOpen: true },
    { myClipsOpen: true },
    { settingsView: 'player' },
    { cosmeticsOpen: true },
  ])('%o takes Back before the player shrinks', (open) => {
    useMobileNavStore.setState({ ...base, ...open });
    expect(backTakenBeforePlayer(useMobileNavStore.getState())).toBe(true);
    expect(useMobileNavStore.getState().handleBack()).toBe(true);
    expect(useMobileNavStore.getState().playerMode).toBe('full');
  });

  it('with nothing open, Back shrinks the full player', () => {
    useMobileNavStore.setState({ ...base });
    expect(backTakenBeforePlayer(useMobileNavStore.getState())).toBe(false);
    expect(useMobileNavStore.getState().handleBack()).toBe(true);
    expect(useMobileNavStore.getState().playerMode).toBe('mini');
  });
});

describe('Back on Chats', () => {
  it('leaves Chats before a category page left open under it (SN-37)', () => {
    useMobileNavStore.setState({
      ...base,
      playerMode: 'mini',
      activeTab: 'chats',
      chatsReturnTab: 'browse',
      browseCategory: { id: '509658', name: 'Just Chatting' } as never,
    });
    expect(useMobileNavStore.getState().handleBack()).toBe(true);
    expect(useMobileNavStore.getState().activeTab).toBe('browse');
    expect(useMobileNavStore.getState().browseCategory).not.toBeNull();
  });
});

describe('the Tag screen (SN-298)', () => {
  const nav = () => useMobileNavStore.getState();
  const category = { id: '509658', name: 'Just Chatting', box_art_url: '' };

  it('opens over Browse with the player shrunk, spaces removed and case duplicates dropped', () => {
    // Fails without openTagScreen: a chip had nowhere to go, and a replayed "dark souls" named no tag Rust sends.
    useMobileNavStore.setState({ ...base, activeTab: 'following', browseTags: null });
    nav().openTagScreen([' dark souls ', 'DarkSouls', 'English']);
    expect(nav().browseTags).toEqual(['darksouls', 'English']);
    expect(nav().activeTab).toBe('browse');
    expect(nav().playerMode).toBe('mini');
  });

  it('takes at most five, and does nothing for no tags', () => {
    useMobileNavStore.setState({ ...base, browseTags: null });
    nav().openTagScreen(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
    expect(nav().browseTags).toEqual(['a', 'b', 'c', 'd', 'e']);
    useMobileNavStore.setState({ ...base, browseTags: null });
    nav().openTagScreen(['  ', '']);
    expect(nav().browseTags).toBeNull();
    expect(nav().playerMode).toBe('full');
  });

  it('Back leaves Chats, then the Tag screen, then the category', () => {
    // Fails without the handleBack step: Back fell through to leaving Browse.
    useMobileNavStore.setState({
      ...base,
      playerMode: 'mini',
      activeTab: 'chats',
      chatsReturnTab: 'browse',
      browseTags: ['English'],
      browseCategory: category,
    });
    expect(nav().handleBack()).toBe(true);
    expect(nav().activeTab).toBe('browse');
    expect(nav().browseTags).toEqual(['English']);
    expect(nav().handleBack()).toBe(true);
    expect(nav().browseTags).toBeNull();
    expect(nav().browseCategory).toBe(category);
    expect(nav().handleBack()).toBe(true);
    expect(nav().browseCategory).toBeNull();
  });

  it('does not take Back before the full player', () => {
    // Fails if it joins backTakenBeforePlayer: Back would close the Tag screen under a full player.
    useMobileNavStore.setState({ ...base, browseTags: ['English'] });
    expect(backTakenBeforePlayer(nav())).toBe(false);
    expect(nav().handleBack()).toBe(true);
    expect(nav().playerMode).toBe('mini');
    expect(nav().browseTags).toEqual(['English']);
  });

  it('setBrowseTags: [] closes the screen, a sixth tag is refused and writes nothing', () => {
    useMobileNavStore.setState({ ...base, browseTags: ['a'] });
    expect(nav().setBrowseTags(['a', ' b '])).toBe(true);
    expect(nav().browseTags).toEqual(['a', 'b']);
    expect(nav().setBrowseTags(['a', 'b', 'c', 'd', 'e', 'f'])).toBe(false);
    expect(nav().browseTags).toEqual(['a', 'b']);
    expect(nav().setBrowseTags([])).toBe(true);
    expect(nav().browseTags).toBeNull();
  });

  it('a category opened from the Tag screen closes it', () => {
    // Fails without the clear: navStore wrote only browseCategory, so the category opened under the Tag screen.
    useMobileNavStore.setState({ ...base, browseTags: ['English'], browseCategory: null });
    nav().openBrowseCategory(category);
    expect(nav().browseTags).toBeNull();
    expect(nav().browseCategory).toBe(category);
  });
});
