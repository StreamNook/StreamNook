import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  LEGENDARY_TIER_WORD_KEY,
  NAME_MARK,
  isLegendaryTier,
  rarestFirst,
  splitAroundMark,
  splitLegendaryName,
  twitchEmoteImageUrl,
  type LegendaryPull,
} from './legendaryName';

const LOCALES = ['en-US', 'fr', 'es', 'de', 'pt-BR', 'ja'];
const ftl = (locale: string) =>
  readFileSync(resolve(__dirname, `../../src-tauri/crates/sn-i18n/locales/${locale}.ftl`), 'utf8').replace(/\r\n/g, '\n');
const valueOf = (source: string, key: string): string | undefined => new RegExp(`^${key} = (.+)$`, 'm').exec(source)?.[1];
const pull = (token: string, tier: string, id = `id-${token}`): LegendaryPull => ({ id, token, tier: tier as LegendaryPull['tier'] });

describe('splitLegendaryName', () => {
  it('splits a token into its family and the rarity word it ends with', () => {
    expect(splitLegendaryName('PogChampDivine', { tier: 'divine', family: 'PogChamp' })).toEqual({ family: 'PogChamp', suffix: 'Divine' });
    expect(splitLegendaryName('PogChampUncommon', { tier: 'uncommon', family: 'PogChamp' })).toEqual({ family: 'PogChamp', suffix: 'Uncommon' });
    expect(splitLegendaryName('LULEpic', { tier: 'epic', family: 'LUL' })).toEqual({ family: 'LUL', suffix: 'Epic' });
    expect(splitLegendaryName('WhoaFaceRare', { tier: 'rare', family: 'WhoaFace' })).toEqual({ family: 'WhoaFace', suffix: 'Rare' });
  });

  it('leaves a name whole when it does not end with its own tier word', () => {
    expect(splitLegendaryName('PogChampDivine', { tier: 'epic', family: 'PogChamp' })).toBeNull();
    expect(splitLegendaryName('pogchampdivine', { tier: 'divine', family: 'pogchamp' })).toBeNull();
    expect(splitLegendaryName('Divine', { tier: 'divine', family: '' })).toBeNull();
    expect(splitLegendaryName('PogChampDivine', { tier: 'mythic' as never, family: 'PogChamp' })).toBeNull();
  });
});

describe('rarestFirst', () => {
  it('orders Divine, Epic, Rare, Uncommon and keeps equal tiers in the order they came', () => {
    const out = rarestFirst([pull('AUncommon', 'uncommon'), pull('BEpic', 'epic'), pull('CDivine', 'divine'), pull('DEpic', 'epic'), pull('ERare', 'rare')]);
    expect(out.map((p) => p.token)).toEqual(['CDivine', 'BEpic', 'DEpic', 'ERare', 'AUncommon']);
  });

  it('drops a pull with no id or an unknown tier, and reads nothing as empty', () => {
    expect(rarestFirst([pull('X', 'legendary'), pull('Y', 'epic', '')])).toEqual([]);
    expect(rarestFirst(undefined)).toEqual([]);
  });

});

describe('splitAroundMark', () => {
  it('splits a translated sentence around the name, in any word order', () => {
    expect(splitAroundMark(`${NAME_MARK} opened an Emote Chest`)).toEqual(['', ' opened an Emote Chest']);
    expect(splitAroundMark(`${NAME_MARK}がエモートチェストを開けました`)).toEqual(['', 'がエモートチェストを開けました']);
    expect(splitAroundMark(`Coffre ouvert par ${NAME_MARK}`)).toEqual(['Coffre ouvert par ', '']);
    expect(splitAroundMark('no mark here')).toBeNull();
  });
});

describe('twitchEmoteImageUrl', () => {
  it('asks Twitch for the size, the theme and a still frame by id', () => {
    expect(twitchEmoteImageUrl('emotesv2_3aa2f02d0443434e9b0d1f37158ffb07', { still: false, dark: true, tier: '2x' })).toBe(
      'https://static-cdn.jtvnw.net/emoticons/v2/emotesv2_3aa2f02d0443434e9b0d1f37158ffb07/default/dark/2.0',
    );
    expect(twitchEmoteImageUrl('25', { still: true, dark: false, tier: '4x' })).toBe('https://static-cdn.jtvnw.net/emoticons/v2/25/static/light/3.0');
    expect(twitchEmoteImageUrl('25', { still: false, dark: true, tier: '1x' })).toBe('https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0');
  });
});

describe('legendary words', () => {
  it('has the tier words and the share line in all six locales, English as Twitch says it', () => {
    const en = ftl('en-US');
    expect(valueOf(en, 'legendary-tier-uncommon')).toBe('Uncommon');
    expect(valueOf(en, 'legendary-tier-rare')).toBe('Rare');
    expect(valueOf(en, 'legendary-tier-epic')).toBe('Epic');
    expect(valueOf(en, 'legendary-tier-divine')).toBe('Divine');
    expect(valueOf(en, 'chat-legendary-share')?.replace(/\{\s*\$name\s*\}/, '{name}')).toBe('{name} opened an Emote Chest');
    for (const locale of LOCALES) {
      const source = ftl(locale);
      for (const key of [...Object.values(LEGENDARY_TIER_WORD_KEY), 'chat-legendary-share']) {
        expect(valueOf(source, key), `${locale} ${key}`).toBeTruthy();
      }
      expect(valueOf(source, 'chat-legendary-share'), locale).toMatch(/\{\s*\$name\s*\}/);
    }
    expect(isLegendaryTier('divine')).toBe(true);
    expect(isLegendaryTier('Divine')).toBe(false);
  });
});
