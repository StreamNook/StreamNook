import { test } from 'vitest';
import assert from 'node:assert/strict';

import {
  EXACT_ALIAS_SCORE,
  EXACT_MATCH_SCORE,
  PREFIX_MATCH_FLOOR,
  compareStreamerItems,
  orderSections,
  scoreItem,
  sectionMatchTier,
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

test('a followed channel the query starts sits above offline channels that merely share the typed name', () => {
  const channel = { login: 'pirate', provider: 'twitch' as const, viewers: 0, game: '', streamTitle: '', startedAt: '', verified: false };
  const followed = { section: 'Followed Channels' as const, score: 692 };
  const offline = { section: 'Streamers' as const, score: EXACT_MATCH_SCORE, channel: { ...channel, live: false } };
  const live = { ...offline, channel: { ...channel, live: true } };

  const overOffline = orderSections(BASE, [followed, offline], ['Followed Channels', 'Streamers']);
  assert.ok(overOffline.indexOf('Followed Channels') < overOffline.indexOf('Streamers'));

  const underLive = orderSections(BASE, [followed, live], ['Followed Channels', 'Streamers']);
  assert.ok(underLive.indexOf('Streamers') < underLive.indexOf('Followed Channels'));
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

test('subsequence fuzzy fallback ignores subtitle/keywords noise and caps gaps on title', () => {
  const drops = item({
    id: 'qa.openDrops',
    title: 'Open Drops center',
    subtitle: 'Active campaigns, claimed rewards, automation status',
    keywords: 'drops campaigns rewards automation inventory',
  });
  const changelog = item({
    id: 'qa.openWhatsNew',
    title: 'Changelog',
    subtitle: 'Release notes for every version, and updates',
    keywords: 'changelog whats new whatsnew updates update release notes version',
  });
  const theater = item({
    id: 'window.toggleFullscreen',
    title: 'Theater mode',
    subtitle: 'Fill the whole screen with the stream and its docked chat',
    keywords: 'fullscreen full screen borderless taskbar immersive window maximize theater',
  });

  assert.equal(scoreItem(drops, 'valorant'), -1);
  assert.equal(scoreItem(changelog, 'valorant'), -1);
  assert.equal(scoreItem(theater, 'valorant'), -1);
});

test('Browse VALORANT scores exact via exactNames and offline Streamers do not outrank exact Settings', () => {
  const browseValorant = item({
    id: 'category.browse.VALORANT',
    section: 'Categories',
    title: 'Browse VALORANT',
    keywords: 'category browse valorant',
    exactNames: ['VALORANT'],
  });
  assert.equal(scoreItem(browseValorant, 'valorant'), EXACT_MATCH_SCORE);

  const offlineChat = {
    section: 'Streamers' as const,
    score: EXACT_MATCH_SCORE,
    channel: {
      login: 'chat',
      provider: 'twitch' as const,
      live: false,
      viewers: 0,
      game: '',
      streamTitle: '',
      startedAt: '',
      verified: false,
    },
  };
  const liveChat = {
    ...offlineChat,
    channel: { ...offlineChat.channel, live: true, viewers: 400 },
  };
  const settingsChat = { section: 'Settings' as const, score: EXACT_MATCH_SCORE };

  const offlineOrder = orderSections(BASE, [settingsChat, offlineChat], ['Followed Channels', 'Streamers']);
  assert.equal(offlineOrder.indexOf('Settings') < offlineOrder.indexOf('Streamers'), true);

  const liveOrder = orderSections(BASE, [settingsChat, liveChat], ['Followed Channels', 'Streamers']);
  assert.equal(liveOrder[0], 'Streamers');
});

test('compareStreamerItems prioritizes live channels over offline squat accounts within the same match tier', () => {
  const offlineSquat = {
    score: 698,
    channel: {
      login: 'tarik1',
      provider: 'twitch' as const,
      live: false,
      viewers: 0,
      game: '',
      streamTitle: '',
      startedAt: '',
      verified: false,
    },
  };
  const liveSmall = {
    score: 690,
    channel: { ...offlineSquat.channel, login: 'tarik_small', live: true, viewers: 150 },
  };
  const liveBig = {
    score: 685,
    channel: { ...offlineSquat.channel, login: 'tarik_official_live', live: true, viewers: 18000 },
  };

  const sorted = [offlineSquat, liveSmall, liveBig].sort(compareStreamerItems);
  assert.deepEqual(
    sorted.map((c) => c.channel.login),
    ['tarik_official_live', 'tarik_small', 'tarik1'],
  );
});

test('short positive queries match expected Quick Actions via title subsequence and prefix', () => {
  const openMultiChat = item({
    id: 'qa.openMultiChat',
    title: 'Open MultiChat',
    subtitle: 'Pop out a multi-channel chat window',
    keywords: 'multichat chat popout',
  });
  const openDrops = item({
    id: 'qa.openDrops',
    title: 'Open Drops center',
    subtitle: 'Active campaigns, claimed rewards, automation status',
    keywords: 'drops campaigns rewards automation inventory',
  });

  assert.ok(scoreItem(openMultiChat, 'mc') > 0);
  assert.ok(scoreItem(openDrops, 'dr') > 0);
});

test('sectionMatchTier reserves tier 4 for exact title and exact alias matches only', () => {
  assert.equal(sectionMatchTier(EXACT_ALIAS_SCORE), 4);
  assert.equal(sectionMatchTier(EXACT_MATCH_SCORE), 4);
  assert.equal(sectionMatchTier(1196), 3);
  assert.equal(sectionMatchTier(PREFIX_MATCH_FLOOR), 3);
  assert.equal(sectionMatchTier(450), 2);
  assert.equal(sectionMatchTier(300), 1);
  assert.equal(sectionMatchTier(200), 1);
  assert.equal(sectionMatchTier(90), 0);
});
