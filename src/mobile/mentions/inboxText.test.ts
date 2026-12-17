import { describe, expect, it } from 'vitest';
import type { MentionEntry } from '../../types';
import { CHIP_LABEL, emptyWords, foldedWords, inboxTime, whereWords } from './inboxText';
import { t } from '../../i18n';

const entry = (over: Partial<MentionEntry> = {}): MentionEntry => ({
  id: 'm',
  platform: 'twitch',
  room: 'xqc',
  channel_login: 'xqc',
  sender_id: '1',
  sender_login: 'viewer',
  sender_name: 'Viewer',
  text: '@you hi',
  kind: 'mention',
  at_ms: 0,
  read: false,
  removed: false,
  ...over,
});

describe('inbox words', () => {
  it('says a time the way the iPhone does', () => {
    const now = new Date(2026, 9, 19, 12, 0, 0).getTime();
    expect(inboxTime(now - 20_000, now, t)).toBe('now');
    expect(inboxTime(now - 5 * 60_000, now, t)).toBe('5m');
    expect(inboxTime(now - 3 * 3_600_000, now, t)).toBe('3h');
    expect(inboxTime(now - 2 * 86_400_000, now, t)).toBe('2d');
    expect(inboxTime(new Date(2026, 9, 3).getTime(), now, t)).toBe('Oct 3');
    expect(inboxTime(new Date(2025, 0, 9).getTime(), now, t)).toBe('Jan 9, 2025');
    // A clock a little ahead of the phone's still reads as now.
    expect(inboxTime(now + 5_000, now, t)).toBe('now');
  });

  it('counts a fold by what it holds', () => {
    expect(foldedWords(entry(), 6, t)).toBe('6 identical mentions');
    expect(foldedWords(entry({ kind: 'reply' }), 2, t)).toBe('2 identical replies');
    expect(foldedWords(entry({ kind: 'word' }), 3, t)).toBe('3 identical messages');
    expect(foldedWords(entry({ kind: 'gift' }), 2, t)).toBe('2 identical gifts');
  });

  it('says a gift is a sub gifted to you, and where', () => {
    const gift = entry({ kind: 'gift', room: 'maefae', channel_login: 'maefae', text: 'Gifter gifted a Tier 1 sub to Rainy!' });
    expect(whereWords(gift, t)).toEqual({ lead: 'gifted you a sub in', place: 'maefae' });
  });

  it('names where it was said, by the channel and not the room key', () => {
    expect(whereWords(entry(), t)).toEqual({ lead: 'in', place: 'xqc' });
    expect(whereWords(entry({ room: 'kick:slug', channel_login: 'Slug' }), t)).toEqual({ lead: 'in', place: 'Slug' });
    expect(whereWords(entry({ room: 'kick:slug', channel_login: '' }), t)).toEqual({ lead: 'in', place: 'slug' });
  });

  it('labels every chip and every empty list', () => {
    for (const id of ['all', 'mentions', 'highlights', 'whispers'] as const) {
      expect(CHIP_LABEL[id]).toBeTruthy();
      expect(emptyWords(id, false, t).text).toMatch(/\.$/);
    }
  });
});
