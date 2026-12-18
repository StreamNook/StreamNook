import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { formatNow } from '../i18n/format';
import { albumLine, channelOf, heardAgo, heardClock, heardDay, heardInto, mediaMark } from './songWords';

const fmt = formatNow();

const NOW = new Date(2026, 9, 27, 12, 0, 0).getTime();

describe('Your songs words', () => {
  it('says how long ago in the shortest true words', () => {
    expect(heardAgo(NOW - 20_000, t, fmt, NOW)).toBe('just now');
    expect(heardAgo(NOW + 5_000, t, fmt, NOW)).toBe('just now');
    expect(heardAgo(NOW - 12 * 60_000, t, fmt, NOW)).toBe('12m ago');
    expect(heardAgo(NOW - 5 * 3_600_000, t, fmt, NOW)).toBe('5h ago');
    expect(heardAgo(NOW - 3 * 86_400_000, t, fmt, NOW)).toBe('3d ago');
    expect(heardAgo(NOW - 30 * 86_400_000, t, fmt, NOW)).toBe('Sep 27');
    expect(heardAgo(new Date(2025, 0, 3).getTime(), t, fmt, NOW)).toBe('Jan 3, 2025');
  });

  const live = { provider: 'twitch' as const, channel_login: 'xqc', channel_name: 'xQc', media: 'live' as const };

  it('names the channel, and marks what was not live', () => {
    expect(channelOf(live)).toBe('xQc');
    expect(channelOf({ ...live, channel_name: null })).toBe('xqc');
    expect(mediaMark(live, t)).toBe(null);
    expect(mediaMark({ ...live, media: 'video' }, t)).toBe('VOD');
    expect(mediaMark({ ...live, media: 'clip' }, t)).toBe('Clip');
  });

  it('says how far into the broadcast or video it was heard', () => {
    expect(heardInto(live, t)).toBe(null);
    expect(heardInto({ ...live, position_secs: 30 }, t)).toBe('at the start');
    expect(heardInto({ ...live, position_secs: 14 * 60 + 59 }, t)).toBe('14m in');
    expect(heardInto({ ...live, position_secs: 2 * 3600 + 14 * 60 }, t)).toBe('2h 14m in');
    expect(heardInto({ ...live, position_secs: 3 * 3600 + 20 }, t)).toBe('3h in');
    expect(heardInto({ ...live, media: 'video', position_secs: 3600 + 23 * 60 + 45 }, t)).toBe('at 1:23:45');
    expect(heardInto({ ...live, media: 'video', position_secs: 245 }, t)).toBe('at 4:05');
    expect(heardInto({ ...live, media: 'clip', position_secs: 12 }, t)).toBe(null);
    expect(heardInto({ ...live, position_secs: -1 }, t)).toBe(null);
  });

  it('names the day and the time of day', () => {
    expect(heardDay(new Date(2026, 9, 27, 0, 5).getTime(), t, fmt, NOW)).toBe('Today');
    expect(heardDay(new Date(2026, 9, 26, 23, 59).getTime(), t, fmt, NOW)).toBe('Yesterday');
    expect(heardDay(new Date(2026, 9, 21, 9).getTime(), t, fmt, NOW)).toBe('Oct 21');
    expect(heardDay(new Date(2025, 11, 31, 9).getTime(), t, fmt, NOW)).toBe('Dec 31, 2025');
    expect(heardClock(new Date(2026, 9, 27, 21, 14).getTime(), fmt)).toBe('9:14 PM');
  });

  it('gives another year as month and year where the slot is narrow', () => {
    const lastYear = new Date(2025, 9, 25, 9).getTime();
    expect(heardDay(lastYear, t, fmt, NOW, true)).toBe('Oct 2025');
    expect(heardAgo(lastYear, t, fmt, NOW, true)).toBe('Oct 2025');
    expect(heardDay(new Date(2026, 9, 21, 9).getTime(), t, fmt, NOW, true)).toBe('Oct 21');
    expect(heardDay(NOW, t, fmt, NOW, true)).toBe('Today');
  });

  it('leaves out an album that only repeats the title', () => {
    expect(albumLine('Solita - Single', 'Solita')).toBe(null);
    expect(albumLine('un x100to – Single', 'un x100to')).toBe(null);
    expect(albumLine('Telomeres - EP', 'telomeres')).toBe(null);
    expect(albumLine('NUEVAYoL', 'NUEVAYoL')).toBe(null);
    expect(albumLine('DeBÍ TiRAR MáS FOToS', 'NUEVAYoL')).toBe('DeBÍ TiRAR MáS FOToS');
    expect(albumLine('Single Ladies - Single', 'Halo')).toBe('Single Ladies - Single');
    expect(albumLine(null, 'x')).toBe(null);
  });
});
