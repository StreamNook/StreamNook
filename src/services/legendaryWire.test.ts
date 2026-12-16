import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invoke(...args),
  convertFileSrc: (p: string) => `asset://${p}`,
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: () => Promise.resolve(() => {}) }));

import wire from './legendaryWire.json';
import { enhanceRustEmotes } from './emoteService';
import { fetchEmoteCredit } from './emoteCredit';
import { matchEmotes, rowsToTabCandidates } from './emoteMatch';
import { isLegendaryTier, rarestFirst, splitLegendaryName, type LegendaryMark, type LegendaryPull } from '../utils/legendaryName';

const SUFFIX: Record<string, string> = { uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', divine: 'Divine' };
const cell = wire.pickerCell as unknown as { id: string; name: string; legendary: LegendaryMark };
const credit = wire.credit as unknown as { legendary: LegendaryMark; kind_label: string };
const pulls = wire.pulls as unknown as LegendaryPull[];
const matchRow = wire.matchRow as unknown as { legendary: LegendaryMark };

describe('legendaryWire.json', () => {
  beforeEach(() => invoke.mockReset());

  it('a picker cell keeps its mark through the page decoder, and its name splits by it', () => {
    const [decoded] = enhanceRustEmotes([wire.pickerCell]);
    expect(decoded.legendary).toEqual(cell.legendary);
    expect(isLegendaryTier(cell.legendary.tier)).toBe(true);
    expect(splitLegendaryName(decoded.name, decoded.legendary!)).toEqual({
      family: cell.legendary.family,
      suffix: SUFFIX[cell.legendary.tier],
    });
  });

  it('the credit maps its mark and kind, and credits no creator or owner', async () => {
    invoke.mockResolvedValueOnce(wire.credit);
    const c = await fetchEmoteCredit({ provider: 'twitch', id: cell.id, name: cell.name, detail: true });
    expect(c?.legendary).toEqual(credit.legendary);
    expect(c?.kindLabel).toBe(credit.kind_label);
    expect(c?.creators ?? []).toEqual([]);
    expect(c?.ownerName).toBeUndefined();
    expect(c?.emptyLine).toBeUndefined();
  });

  it('the share pulls arrive rarest first, each with an id and a known tier', () => {
    expect(pulls.length).toBeGreaterThan(0);
    for (const p of pulls) {
      expect(p.id).not.toBe('');
      expect(isLegendaryTier(p.tier)).toBe(true);
    }
    expect(rarestFirst(pulls)).toEqual(pulls);
  });

  it('an autocomplete row carries the mark to the Tab candidate', async () => {
    invoke.mockResolvedValueOnce({ rows: [wire.matchRow], total: 1, ready: true, counts: { twitch: 1 } });
    const result = await matchEmotes({ provider: 'twitch', channel: 'chan', channelId: '42' }, 'Pog', 'fill');
    expect(result.rows[0].legendary).toEqual(matchRow.legendary);
    expect(rowsToTabCandidates(result.rows)[0].emote?.legendary).toEqual(matchRow.legendary);
  });
});
