import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invoke(...args),
  convertFileSrc: (p: string) => `asset://${p}`,
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: () => Promise.resolve(() => {}) }));

import { canCredit, creditLines, emoteLargeUrl, emoteProviderLabel, fetchEmoteCredit, type EmoteCredit } from './emoteCredit';
import { matchEmotes } from './emoteMatch';
import wire from './emoteCardWire.json';
import { t } from '../i18n';

describe('creditLines', () => {
  it("prints Rust's hover lines as they come, in whatever language they are in", () => {
    expect(
      creditLines('twitch', {
        provider: 'twitch',
        ownerName: 'pokimane',
        artistName: 'Seabii',
        kindLabel: 'Sub-Emote',
        hoverLine: 'Gezeichnet von Seabii',
        hoverDetail: 'pokimane · Sub-Emote',
      }, t),
    ).toEqual(['Gezeichnet von Seabii', 'pokimane · Sub-Emote']);
  });

  it('maps the wire answer to the same lines Rust worded', () => {
    expect(creditLines('bttv', wire.bttv.mapped as EmoteCredit, t)).toEqual(['by NightDev', 'Channel emote · BetterTTV']);
  });

  it('never adds English of its own around a translated kind', () => {
    expect(creditLines('twitch', { provider: 'twitch', kindLabel: 'Emote global' }, t)).toEqual(['Twitch', 'Emote global']);
  });

  it('falls back to the provider while nothing is known', () => {
    expect(creditLines('bttv', null, t)).toEqual(['BetterTTV', '']);
    expect(creditLines('kick', null, t)).toEqual(['Kick', '']);
    expect(emoteProviderLabel('nope', t)).toBe('Emote');
  });
});

describe('fetchEmoteCredit', () => {
  beforeEach(() => invoke.mockReset());

  it('asks Rust and maps the answer', async () => {
    invoke.mockResolvedValueOnce({ provider: 'twitch', owner_name: 'pokimane', artist_name: 'Seabii', kind_label: 'Sub emote' });
    const c = await fetchEmoteCredit({ provider: 'twitch', id: 'emotesv2_x', name: 'pokiYap', channel: 'pokimane', channelId: '44445592' });
    expect(invoke).toHaveBeenCalledWith('emote_credit', {
      provider: 'twitch',
      id: 'emotesv2_x',
      name: 'pokiYap',
      channel: 'pokimane',
      channelId: '44445592',
      detail: null,
    });
    expect(c).toEqual({ provider: 'twitch', ownerName: 'pokimane', artistName: 'Seabii', originalName: undefined, kindLabel: 'Sub emote' });
  });

  it('maps the click card Rust sends, words included, asking with the shared argument names', async () => {
    invoke.mockResolvedValueOnce(wire.bttv.wire);
    const a = wire.args;
    const c = await fetchEmoteCredit({ provider: a.provider, id: a.id, name: a.name, channel: a.channel, channelId: a.channelId, detail: a.detail });
    expect(invoke).toHaveBeenCalledWith('emote_credit', a);
    expect(c).toEqual(wire.bttv.mapped);
    invoke.mockResolvedValueOnce(wire.bttvNobody.wire);
    const nobody = await fetchEmoteCredit({ provider: 'bttv', id: a.id, detail: true });
    expect(nobody?.emptyLine).toBe("BetterTTV doesn't list who made this one.");
  });

  it('never asks for a provider it cannot credit', async () => {
    expect(canCredit('kick')).toBe(false);
    expect(await fetchEmoteCredit({ provider: 'kick', id: '1' })).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('a failed lookup is no credit, not an error', async () => {
    invoke.mockRejectedValueOnce(new Error('denied'));
    expect(await fetchEmoteCredit({ provider: '7tv', id: '01G3WEGZN0000ET2J0MQP5YJ0G' })).toBeNull();
  });
});

describe('matchEmotes picker mode', () => {
  beforeEach(() => invoke.mockReset());

  it('passes the picker flag and returns per-provider counts and row details', async () => {
    invoke.mockResolvedValueOnce({
      rows: [
        {
          id: 'a',
          name: 'PogU',
          url: 'u',
          provider: '7tv',
          source_label: '7TV',
          source_detail: '',
          owner_name: 'Alpha',
          width: 64,
          favorite: true,
          locked: false,
        },
      ],
      total: 3,
      ready: true,
      counts: { '7tv': 2, bttv: 1 },
    });
    const res = await matchEmotes({ provider: 'twitch', channel: 'xqc', channelId: '71092938' }, 'pog', 'search', {
      limit: 200,
      picker: true,
    });
    expect(invoke).toHaveBeenCalledWith('match_emote_tokens', expect.objectContaining({ picker: true, limit: 200, query: 'pog' }));
    expect(res.counts).toEqual({ '7tv': 2, bttv: 1 });
    expect(res.rows[0]).toMatchObject({ ownerName: 'Alpha', width: 64, favorite: true });
  });
});

describe('emote card detail', () => {
  beforeEach(() => invoke.mockReset());

  it('asks for detail and maps creators with their links and the emote page', async () => {
    invoke.mockResolvedValueOnce({
      provider: '7tv',
      owner_name: 'petepogu',
      kind_label: 'Channel emote',
      creators: [
        {
          role: 'uploader',
          name: 'petepogu',
          avatar_url: 'https://cdn.7tv.app/a.avif',
          link: { kind: 'web', url: 'https://7tv.app/users/01FFFKKA2R0007P57XYW0BHEQV', site: '7TV' },
        },
      ],
      page_url: 'https://7tv.app/emotes/01G3WEGZN0000ET2J0MQP5YJ0G',
    });
    const c = await fetchEmoteCredit({ provider: '7tv', id: '01G3WEGZN0000ET2J0MQP5YJ0G', name: 'Special', detail: true });
    expect(invoke).toHaveBeenCalledWith('emote_credit', expect.objectContaining({ detail: true }));
    expect(c?.creators?.[0]).toEqual({
      role: 'uploader',
      name: 'petepogu',
      avatarUrl: 'https://cdn.7tv.app/a.avif',
      link: { kind: 'web', url: 'https://7tv.app/users/01FFFKKA2R0007P57XYW0BHEQV', site: '7TV' },
    });
    expect(c?.pageUrl).toBe('https://7tv.app/emotes/01G3WEGZN0000ET2J0MQP5YJ0G');
  });

  it('a hover never asks for detail', async () => {
    invoke.mockResolvedValueOnce({ provider: 'ffz' });
    await fetchEmoteCredit({ provider: 'ffz', id: '246878' });
    expect(invoke).toHaveBeenCalledWith('emote_credit', expect.objectContaining({ detail: null }));
  });

  it('labels each chip by role and picks the largest image per provider', () => {
    expect(emoteLargeUrl('twitch', 'x', 'https://static-cdn.jtvnw.net/emoticons/v2/x/default/dark/1.0')).toBe(
      'https://static-cdn.jtvnw.net/emoticons/v2/x/default/dark/3.0',
    );
    expect(emoteLargeUrl('ffz', '246878', 'https://cdn.frankerfacez.com/emote/246878/1')).toBe('https://cdn.frankerfacez.com/emote/246878/4');
    expect(emoteLargeUrl('bttv', 'abc', 'u')).toBe('https://cdn.betterttv.net/emote/abc/3x');
    expect(emoteLargeUrl('7tv', 'id', 'u')).toBe('https://cdn.7tv.app/emote/id/4x.webp');
  });
});
