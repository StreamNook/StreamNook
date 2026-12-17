import { describe, expect, it } from 'vitest';
import {
  chestTotal,
  endsAtWords,
  entryShowsChest,
  legendaryIslandEntry,
  readBonus,
  readChestResults,
  readChestsWaiting,
  readCollection,
  readLegendaryStatus,
  readOpenChanged,
} from './legendaryChests';
import wire from './legendaryWire.json';

const STATUS = {
  eligible: true,
  owns: true,
  chests: { free: 1, paid: 2, ftue: 0 },
  unacked: true,
  results_waiting: false,
  opening: false,
  can_show_entry: true,
  entry_label: 'Emote Collection, 8 of 20 · 3 Emote Chests',
};

describe('legendaryChests readers', () => {
  it('reads a status, and refuses the null Slice A sent', () => {
    const status = readLegendaryStatus(STATUS);
    expect(status).toEqual(STATUS);
    expect(chestTotal(status!.chests)).toBe(3);
    expect(entryShowsChest(status!)).toBe(true);
    expect(entryShowsChest({ ...status!, chests: { free: 0, paid: 0, ftue: 0 } })).toBe(false);
    expect(entryShowsChest({ ...status!, chests: { free: 0, paid: 0, ftue: 0 }, results_waiting: true })).toBe(true);
    expect(readLegendaryStatus(null)).toBeNull();
    expect(readLegendaryStatus({ eligible: true })).toBeNull();
  });

  it('reads a collection, drops emotes with an unknown tier and keeps a null season null', () => {
    const view = readCollection({
      status: STATUS,
      season: null,
      earlier: [
        { id: 'a', token: 'PogChampDivine', tier: 'divine', family: 'PogChamp', owned: true, animated: false },
        { id: 'b', token: 'FooMythic', tier: 'mythic', family: 'Foo', owned: true, animated: false },
      ],
      results: null,
      empty_line: null,
    });
    expect(view?.season).toBeNull();
    expect(view?.earlier.map((e) => e.id)).toEqual(['a']);
    expect(view?.results).toBeNull();
    expect(readCollection({ status: null })).toBeNull();
  });

  it('reads the shared wire exactly as Rust writes it', () => {
    expect(readChestResults(wire.results)).toEqual(wire.results);
    expect(readOpenChanged(wire.openChanged)).toEqual(wire.openChanged);
    expect(readLegendaryStatus(wire.legendaryStatus)).toEqual(wire.legendaryStatus);
    expect(readCollection(wire.legendaryCollection)).toEqual(wire.legendaryCollection);
  });

  it('reads the bonus numbers, and no goal means no meter', () => {
    expect(readBonus({ duplicates: 4, duplicates_per_bonus: 10 })).toEqual({ duplicates: 4, duplicates_per_bonus: 10 });
    expect(readBonus({ duplicates: 12, duplicates_per_bonus: 10 })).toEqual({ duplicates: 10, duplicates_per_bonus: 10 });
    expect(readBonus({ duplicates: 3, duplicates_per_bonus: 0 })).toBeNull();
    expect(readBonus(null)).toBeNull();
    expect(readBonus({ have: 4, goal: 10 })).toBeNull();
  });

  it('reads the open nudge', () => {
    expect(readOpenChanged({ opening: false, results_waiting: true, error: null })).toEqual({
      opening: false,
      results_waiting: true,
      error: null,
    });
    expect(readOpenChanged({ opening: false, results_waiting: false, error: 'Nothing was opened. Try again.' })?.error).toBe(
      'Nothing was opened. Try again.',
    );
  });

  it('maps the chest notice to an Island entry carrying the Legendary action', () => {
    const notice = readChestsWaiting({ line: 'You got 2 Emote Chests', action: { type: 'legendary', channel: 'xqc' } });
    expect(notice).toEqual({ line: 'You got 2 Emote Chests', action: { type: 'legendary', channel: 'xqc' } });
    expect(legendaryIslandEntry(notice!, 1000)).toEqual({
      id: 'legendary-1000',
      type: 'legendary',
      timestamp: 1000,
      read: false,
      data: { line: 'You got 2 Emote Chests', channel: 'xqc' },
    });
    expect(readChestsWaiting({ line: 'x', action: { type: 'legendary', channel: null } })?.action.channel).toBeNull();
    expect(readChestsWaiting({ line: 'x', action: { type: 'watch', channel: 'xqc' } })).toBeNull();
    expect(readChestsWaiting({ line: '', action: { type: 'legendary', channel: null } })).toBeNull();
  });

  it('words the end date in the reader language, and nothing for a bad date', () => {
    expect(endsAtWords('2026-12-28T18:00:00Z', 'en-US')).toContain('2026');
    expect(endsAtWords('not a date', 'en-US')).toBeNull();
    expect(endsAtWords(null, 'en-US')).toBeNull();
  });
});
