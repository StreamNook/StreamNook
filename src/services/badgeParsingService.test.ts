import { test } from 'vitest';
import assert from 'node:assert/strict';

import {
  extractCategoryName,
  extractDropsEventName,
  parseBadgeForLinks,
} from './badgeParsingService.ts';

test('extracts event name cleanly from "watch N minutes on the channel during ..." copy', () => {
  const fromAction = extractDropsEventName(
    "Watch 30 minutes on the channel during D&D Dungeon Masters: Heroes of Baldur's Gate!"
  );
  assert.equal(fromAction?.type, 'drops');
  assert.equal(fromAction?.name, "D&D Dungeon Masters: Heroes of Baldur's Gate");

  const fromDesc = extractDropsEventName(
    "This badge was earned by watching 30 minutes on the /dnd channel during D&D Dungeon Masters: Heroes of Baldur's Gate!"
  );
  assert.equal(fromDesc?.type, 'drops');
  assert.equal(fromDesc?.name, "D&D Dungeon Masters: Heroes of Baldur's Gate");
});

test('extracts category from "to a <Game> creator" subscribe/gift copy', () => {
  const cat = extractCategoryName(
    "This badge was earned by subscribing or gifting a sub to a Dungeons & Dragons creator during the launch of D&D Dungeon Masters: Heroes of Baldur's Gate!"
  );
  assert.equal(cat?.type, 'category');
  assert.equal(cat?.name, 'Dungeons & Dragons');
});

test('does not treat generic category/channel watch copy as a drops event name', () => {
  assert.equal(
    extractDropsEventName('Watch 30 minutes of a streamer in the ARC Raiders category'),
    null
  );
  assert.equal(extractDropsEventName('Watch 30 minutes on any channel'), null);
});

test('still extracts classic watching and "watch N minutes of" event names', () => {
  const watching = extractDropsEventName('Earned by watching the 2025 Streamer Awards!');
  assert.equal(watching?.name, '2025 Streamer Awards');

  const ofEvent = extractDropsEventName('Watch 30 minutes of the Game Awards broadcast');
  assert.equal(ofEvent?.name, 'Game Awards');
});

test('parseBadgeForLinks keeps Dungeons & Dragons category for D&D Mimic without bogus drops link', () => {
  const links = parseBadgeForLinks(
    "This badge was earned by subscribing or gifting a sub to a Dungeons & Dragons creator during the launch of D&D Dungeon Masters: Heroes of Baldur's Gate!",
    undefined
  );
  assert.deepEqual(
    links.map((l) => ({ type: l.type, name: l.name })),
    [{ type: 'category', name: 'Dungeons & Dragons' }]
  );
});
