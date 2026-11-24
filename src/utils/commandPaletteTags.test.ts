// @vitest-environment node
// SN-298: the command palette's Tags section. Rust (search_stream_tags, limit
// 3) names the tags; each becomes a "Streams tagged" row that opens the Tag
// page, and Rust's typed offer is the one row when it names none.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), openTagPage: vi.fn() }));

// Always a promise: logService's flush timer can call invoke after the mocks are reset.
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => mocks.invoke(...a) ?? Promise.resolve(undefined) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../stores/AppStore', () => ({
  useAppStore: {
    getState: () => ({
      openTagPage: mocks.openTagPage,
      currentStream: null,
      currentMediaType: null,
      followedStreams: [],
      currentUser: null,
      settings: {},
    }),
  },
  clipSourceOf: vi.fn(),
}));
vi.mock('../stores/multiNookStore', () => ({ usemultiNookStore: { getState: () => ({}) } }));
vi.mock('../stores/chatDockStore', () => ({
  chatKey: vi.fn(),
  dockView: vi.fn(),
  setDockPanelOpen: vi.fn(),
  showDockedChat: vi.fn(),
  useChatDockStore: { getState: () => ({}) },
}));
vi.mock('../keybindings/chatModController', () => ({ getChatModController: () => null }));
vi.mock('../keybindings/chatSearchController', () => ({ getChatSearchController: () => null }));
vi.mock('../keybindings/paneFocusController', () => ({ getPaneFocusController: () => null }));
vi.mock('./windowFullscreen', () => ({ exitPlayerFullscreen: vi.fn() }));
vi.mock('./platform', () => ({ IS_MAC: false, IS_MOBILE: false }));

import { scoreItem, searchStreamTags } from './commandPaletteSources';

const COMMAND = ['search', 'stream', 'tags'].join('_');
const answer = (labels: string[], offer: string | null = null, retry: number | null = null) => ({
  labels,
  offer_typed: offer,
  retry_after_ms: retry,
});
const palette = () =>
  readFileSync(resolve(__dirname, '..', 'components', 'CommandPalette.tsx'), 'utf8').split('\r\n').join('\n');

beforeEach(() => {
  mocks.invoke.mockReset();
  // Every other call (logService forwards warnings through invoke) gets a promise, never undefined.
  mocks.invoke.mockResolvedValue(undefined);
  mocks.openTagPage.mockReset();
});

describe('searchStreamTags', () => {
  it('maps each tag Rust names to a Tags row that opens the Tag page', async () => {
    // Fails without searchStreamTags: the palette has no Tags section.
    mocks.invoke.mockResolvedValue(answer(['Speedrun', 'Speedrunner'], 'speedr'));
    const items = await searchStreamTags('  speedr ');
    expect(mocks.invoke).toHaveBeenCalledWith(COMMAND, { query: 'speedr', limit: 3 });
    expect(items.map((i) => [i.id, i.section, i.title, i.subtitle])).toEqual([
      ['tag.open.Speedrun', 'Tags', 'Streams tagged Speedrun', 'Open the Tag page'],
      ['tag.open.Speedrunner', 'Tags', 'Streams tagged Speedrunner', 'Open the Tag page'],
    ]);
    expect(items[0].keywords).toBe('tag tags speedrun speedr');
    void items[1].run();
    expect(mocks.openTagPage).toHaveBeenCalledWith(['Speedrunner']);
  });

  it("offers Rust's typed offer when no tag is named, failed read included", async () => {
    // Fails without the offer row: "dark souls" found nothing to open.
    mocks.invoke.mockResolvedValue(answer([], 'darksouls', 1500));
    const items = await searchStreamTags('dark souls');
    expect(items.map((i) => [i.id, i.title])).toEqual([['tag.open.darksouls', 'Streams tagged darksouls']]);
    void items[0].run();
    expect(mocks.openTagPage).toHaveBeenCalledWith(['darksouls']);
  });

  it('shows at most three rows and never the offer beside named tags', async () => {
    mocks.invoke.mockResolvedValue(answer(['a1', 'a2', 'a3', 'a4'], 'a'));
    expect((await searchStreamTags('a1')).map((i) => i.id)).toEqual(['tag.open.a1', 'tag.open.a2', 'tag.open.a3']);
  });

  it('asks nothing under two characters, and a broken call is no rows', async () => {
    expect(await searchStreamTags(' s ')).toEqual([]);
    expect(mocks.invoke).not.toHaveBeenCalled();
    mocks.invoke.mockResolvedValue(answer([], null));
    expect(await searchStreamTags('x!')).toEqual([]);
    mocks.invoke.mockRejectedValue(new Error('ipc'));
    expect(await searchStreamTags('speedr')).toEqual([]);
  });

  it('a row always scores for the text it answered', async () => {
    // Fails without the asked text in the keywords: a tag Twitch matched with an accent scored -1 and vanished.
    mocks.invoke.mockResolvedValue(answer(['Espa' + String.fromCodePoint(0xf1) + 'ol']));
    const [row] = await searchStreamTags('espanol');
    expect(scoreItem(row, 'espanol')).toBeGreaterThanOrEqual(0);
  });
});

describe('the palette draws the Tags section', () => {
  it('orders Tags right after Categories', () => {
    // Fails without the SECTION_ORDER entry: Tags rows are grouped but never drawn.
    const src = palette();
    const start = src.indexOf('const SECTION_ORDER: PaletteSection[] = [');
    const block = src.slice(start, src.indexOf('];', start));
    expect(block).toContain("  'Categories',\n  'Tags',\n");
  });

  it('runs a third debounced search with the same issued-query guard', () => {
    // Fails without the effect: searchStreamTags exists but nothing calls it.
    const src = palette();
    expect(src).toContain('const TAG_DEBOUNCE_MS = 350;');
    const from = src.indexOf('// Debounced Twitch tag search');
    const effect = src.slice(from, src.indexOf('}, [query, isOpen]);', from));
    expect(effect).toContain('if (query.trim().length < 2) return;');
    expect(effect).toContain('void searchStreamTags(issued).then((items) => {');
    expect(effect).toContain("if (queryRef.current.trim() === issued) setTagResults({ forQuery: issued, items });");
    expect(effect).toContain('}, TAG_DEBOUNCE_MS);');
    expect(src).toContain('      ...categoryResults,\n      ...tagResults,\n    ];');
  });
});
