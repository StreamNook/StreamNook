// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { EmoteMatchRow } from '../../services/emoteMatch';
import EmoteSearchList from './EmoteSearchList';

const LEGENDARY: EmoteMatchRow = {
  id: 'emotesv2_95f5135618d04406a6314adf79735c64',
  name: 'PogChampUncommon',
  url: 'https://static-cdn.jtvnw.net/emoticons/v2/emotesv2_95f5135618d04406a6314adf79735c64/default/dark/1.0',
  provider: 'twitch',
  sourceLabel: 'Twitch Global',
  sourceDetail: 'Global',
  matchAt: 0,
  matchLen: 3,
  legendary: { tier: 'uncommon', family: 'PogChamp' },
};

const PLAIN: EmoteMatchRow = {
  id: '25',
  name: 'Kappa',
  url: 'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0',
  provider: 'twitch',
  sourceLabel: 'Twitch Global',
  sourceDetail: 'Global',
};

const render = (rows: EmoteMatchRow[]) =>
  renderToStaticMarkup(
    <EmoteSearchList
      id="emote-list"
      rows={rows}
      total={rows.length}
      ready
      query="Pog"
      selectedIndex={0}
      onSelectedIndexChange={() => {}}
      onSelect={() => {}}
    />,
  );

describe('EmoteSearchList Legendary rows', () => {
  it("shows a Legendary emote's rarity in its tier color where other rows say where they come from", () => {
    const html = render([LEGENDARY, PLAIN]);
    expect(html).toContain('<span class="sn-legendary-ink shrink-0" data-tier="uncommon">Uncommon</span>');
    expect(html).toContain('<span class="sn-legendary-ink min-w-0 truncate" data-tier="uncommon">Uncommon</span>');
    expect(html.match(/>Global</g)).toHaveLength(1);
  });

  it('lets the source chip give way before the name people type', () => {
    const html = render([LEGENDARY]);
    expect(html).toContain('<span class="shrink-0 max-w-[calc(100%-76px)] truncate text-[13px]');
    expect(html).toMatch(/class="ml-auto min-w-\[24px\] shrink-\[100\] overflow-hidden /);
    expect(html).not.toContain('flex-1 min-w-0 truncate text-[13px]');
  });

  it('cuts a long name inside the family part, never the rarity word', () => {
    const html = render([LEGENDARY]);
    expect(html).toContain('<span class="min-w-0 truncate">');
    expect(html).toMatch(/<span class="min-w-0 truncate">.*Champ<\/span><span class="sn-legendary-ink shrink-0"/);
  });

  it('keeps the typed letters picked out inside the family name', () => {
    expect(render([LEGENDARY])).toContain('<span class="text-textPrimary font-semibold">Pog</span>Champ');
  });
});
