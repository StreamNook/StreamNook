// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.mock('./commandPaletteSources', () => ({
  // The real rule, without the palette's stores and Tauri.
  dedupePaletteItems: <T extends { id: string; channel?: unknown; twitchUserId?: string }>(pool: T[]) => {
    const seen = new Set<string>();
    return pool.filter((i) => {
      const key = i.channel && i.twitchUserId ? `channel:${i.twitchUserId}` : i.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },
}));

import { titleBarSearchRows, TITLE_BAR_SEARCH_MAX } from './titleBarSearch';
import type { PaletteItem } from './commandPaletteSources';

const chan = (id: string, name: string, section: PaletteItem['section'], game = 'Just Chatting'): PaletteItem => ({
  id: `${section}.${id}`,
  section,
  title: name,
  subtitle: game,
  keywords: `${name.toLowerCase()} ${game.toLowerCase()}`,
  exactNames: [name.toLowerCase(), name],
  twitchUserId: id,
  channel: { login: name.toLowerCase(), live: true, viewers: 10, game, streamTitle: '', startedAt: '', verified: false },
  run: () => {},
});

describe('titleBarSearchRows', () => {
  it('lists nothing below two characters', () => {
    expect(titleBarSearchRows('s', [chan('1', 'summit1g', 'Followed Channels')], [])).toEqual([]);
  });

  it('puts matching live follows first, then Twitch results, one row per channel', () => {
    const follows = [chan('1', 'summit1g', 'Followed Channels'), chan('2', 'xQc', 'Followed Channels')];
    const searched = [chan('1', 'summit1g', 'Streamers'), chan('3', 'summitwatch', 'Streamers')];
    expect(titleBarSearchRows('summit', follows, searched).map((r) => r.id)).toEqual([
      'Followed Channels.1',
      'Streamers.3',
    ]);
  });

  it('does not list a follow only because of the game it plays', () => {
    const follows = [chan('1', 'xQc', 'Followed Channels', 'Super Mario 64')];
    expect(titleBarSearchRows('super', follows, [])).toEqual([]);
  });

  it('keeps at most three follows and six rows in all', () => {
    const follows = ['sa', 'sb', 'sc', 'sd'].map((n, i) => chan(`f${i}`, `s${n}`, 'Followed Channels'));
    const searched = Array.from({ length: 8 }, (_, i) => chan(`t${i}`, `ss${i}`, 'Streamers'));
    const rows = titleBarSearchRows('ss', follows, searched);
    expect(rows.filter((r) => r.section === 'Followed Channels')).toHaveLength(3);
    expect(rows).toHaveLength(TITLE_BAR_SEARCH_MAX);
  });
});
