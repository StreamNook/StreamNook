import { test } from 'vitest';
import assert from 'node:assert/strict';

import {
  EXACT_MATCH_SCORE,
  PREFIX_MATCH_FLOOR,
  orderSections,
  scoreItem,
  stillMatchingChannels,
} from './paletteRank';
import type { PaletteItem, PaletteSection } from './commandPaletteSources';

const item = (over: Partial<PaletteItem>): PaletteItem => ({
  id: 'x',
  section: 'Quick Actions',
  title: 'x',
  run: () => {},
  ...over,
});

const BASE: PaletteSection[] = [
  'Quick Actions',
  'Settings',
  'Followed Channels',
  'Recent Chatters',
  'Streamers',
  'Snippets',
];

test('a channel typed by its exact name or login scores as an exact match', () => {
  const streamer = item({ section: 'Streamers', title: 'RobCDee', keywords: 'robcdee robcdee', exactNames: ['robcdee', 'RobCDee'] });
  assert.equal(scoreItem(streamer, 'robcdee'), EXACT_MATCH_SCORE);
  const named = item({ section: 'Streamers', title: 'ロブ', exactNames: ['robcdee', 'ロブ'] });
  assert.equal(scoreItem(named, 'robcdee'), EXACT_MATCH_SCORE);
  const home = item({ title: 'Go to Home', subtitle: 'Back to browse', keywords: 'home browse discover recommended categories' });
  const fuzzy = scoreItem(home, 'robcdee');
  assert.ok(fuzzy < EXACT_MATCH_SCORE);
  assert.ok(scoreItem(item({ title: 'robcdee_fan', exactNames: ['robcdee_fan'] }), 'robcdee') < EXACT_MATCH_SCORE);
});

test('the section holding the exact match renders first, channels before chatters', () => {
  const items = [
    { section: 'Quick Actions' as const, score: 90 },
    { section: 'Recent Chatters' as const, score: EXACT_MATCH_SCORE },
    { section: 'Streamers' as const, score: EXACT_MATCH_SCORE },
    { section: 'Settings' as const, score: 40 },
  ];
  const order = orderSections(BASE, items, ['Followed Channels', 'Streamers']);
  assert.deepEqual(order, ['Streamers', 'Recent Chatters', 'Quick Actions', 'Settings', 'Followed Channels', 'Snippets']);
});

test('without an exact match, and with no query, the base order stands when prefer is empty', () => {
  assert.deepEqual(orderSections(BASE, [{ section: 'Streamers', score: 700 }]), BASE);
  assert.deepEqual(orderSections(BASE, [{ section: 'Streamers' }]), BASE);
  assert.equal(scoreItem(item({ section: 'Snippets', title: 'Hype', alias: 'hyp' }), 'hy'), 1199);
  assert.deepEqual(orderSections(BASE, [{ section: 'Snippets', score: 1199 }]), BASE);
});

test('long titles clamp prefix scores at PREFIX_MATCH_FLOOR and exactNames support prefix scoring', () => {
  const longTitle = item({
    section: 'Streamers',
    title: 'summit_super_long_display_name_that_exceeds_sixty_characters_easily',
  });
  assert.equal(scoreItem(longTitle, 'sum'), PREFIX_MATCH_FLOOR);

  const nonLatinTitle = item({
    section: 'Streamers',
    title: 'サミット',
    exactNames: ['summit1g', 'サミット'],
  });
  const loginPrefixScore = scoreItem(nonLatinTitle, 'sum');
  assert.ok(loginPrefixScore >= PREFIX_MATCH_FLOOR && loginPrefixScore < EXACT_MATCH_SCORE);
});

test('partial channel prefix promotes channels when earlier sections do not prefix-match and is not poisoned by later sections', () => {
  const items = [
    { section: 'Quick Actions' as const, score: 200 },
    { section: 'Settings' as const, score: 300 },
    { section: 'Recent Chatters' as const, score: 695 },
    { section: 'Snippets' as const, score: 690 },
    { section: 'Followed Channels' as const, score: 695 },
    { section: 'Streamers' as const, score: 685 },
  ];
  const order = orderSections(BASE, items, ['Followed Channels', 'Streamers']);
  assert.deepEqual(order, [
    'Followed Channels',
    'Streamers',
    'Quick Actions',
    'Settings',
    'Recent Chatters',
    'Snippets',
  ]);
});

test('command prefix in an earlier section keeps base order over channel prefix', () => {
  const items = [
    { section: 'Quick Actions' as const, score: 690 },
    { section: 'Streamers' as const, score: 695 },
  ];
  const order = orderSections(BASE, items, ['Followed Channels', 'Streamers']);
  assert.deepEqual(order, BASE);
});

test('stillMatchingChannels clears below 2 chars and retains matching channels on backspace', () => {
  const rows = [
    item({
      id: 'streamer.1',
      section: 'Streamers',
      title: 'summit1g',
      exactNames: ['summit1g'],
      channel: {
        login: 'summit1g',
        provider: 'twitch',
        live: true,
        viewers: 5000,
        game: 'GTA',
        streamTitle: 'Live',
        startedAt: '',
        verified: true,
      },
    }),
    item({
      id: 'streamer.2',
      section: 'Streamers',
      title: 'shroud',
      exactNames: ['shroud'],
      channel: {
        login: 'shroud',
        provider: 'twitch',
        live: true,
        viewers: 3000,
        game: 'FPS',
        streamTitle: 'Live',
        startedAt: '',
        verified: true,
      },
    }),
  ];

  assert.deepEqual(stillMatchingChannels(rows, 's'), []);
  assert.deepEqual(
    stillMatchingChannels(rows, 'su').map((r) => r.id),
    ['streamer.1'],
  );
  assert.deepEqual(
    stillMatchingChannels(rows, 'sh').map((r) => r.id),
    ['streamer.2'],
  );
});
