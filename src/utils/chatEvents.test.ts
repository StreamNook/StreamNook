import { describe, expect, it } from 'vitest';
import { categoryOf, chatEventTemplateContext, eventKeyOf, isHiddenEvent } from './chatEvents';
import { renderEventTemplate } from '../components/overlay/overlayConfig';

describe('chat events', () => {
  it('reads the key the rule engine stamped on an evaluated row, never its own table', () => {
    // The table would say twitch:raid; the stamp says this row is no event.
    expect(eventKeyOf({ provider: 'twitch', metadata: { rules_evaluated: true, msg_type: 'raid' } })).toBeNull();
    expect(eventKeyOf({ provider: 'kick', metadata: { rules_evaluated: true, event_key: 'kick:follow' } })).toBe('kick:follow');
    expect(isHiddenEvent({ provider: 'twitch', metadata: { rules_evaluated: true, event_key: 'twitch:raid' } }, ['twitch:raid'])).toBe(true);
  });

  it('maps notice ids to categories', () => {
    expect(categoryOf('resub')).toBe('subscription');
    expect(categoryOf('submysterygift')).toBe('gift');
    expect(categoryOf('raid')).toBe('raid');
    expect(categoryOf('viewermilestone')).toBe('milestone');
    expect(categoryOf(undefined)).toBeNull();
    expect(categoryOf('nothing')).toBeNull();
  });

  it('keys an event by platform and category, and promotes a Twitch cheer', () => {
    expect(eventKeyOf({ provider: 'twitch', metadata: { msg_type: 'subgift' } })).toBe('twitch:gift');
    expect(eventKeyOf({ provider: 'kick', tags: { 'msg-id': 'kick_follow' } })).toBe('kick:follow');
    expect(eventKeyOf({ provider: 'twitch', metadata: { bits_amount: 100 } })).toBe('twitch:cheer');
    expect(eventKeyOf({ provider: 'twitch', metadata: {} })).toBeNull();
  });

  it('keys a channel points redemption row, never a reward redeemed with text', () => {
    const redeemed = { provider: 'twitch', tags: { 'custom-reward-id': 'r1', 'sn-reward-title': 'Hydrate' } };
    expect(eventKeyOf(redeemed)).toBe('twitch:redemption');
    expect(isHiddenEvent(redeemed, ['twitch:redemption'])).toBe(true);
    expect(eventKeyOf({ provider: 'twitch', tags: new Map([['sn-reward-title', 'Hydrate']]) })).toBe('twitch:redemption');
    expect(eventKeyOf({ provider: 'twitch', tags: { 'custom-reward-id': 'r1' } })).toBeNull();
    expect(eventKeyOf({ provider: 'kick', tags: { 'sn-reward-title': 'Hydrate' } })).toBeNull();
  });

  it('hides only what the list names', () => {
    const m = { provider: 'twitch', metadata: { msg_type: 'raid' } };
    expect(isHiddenEvent(m, ['twitch:raid'])).toBe(true);
    expect(isHiddenEvent(m, ['kick:raid'])).toBe(false);
    expect(isHiddenEvent(m, [])).toBe(false);
    expect(isHiddenEvent({ provider: 'twitch' }, ['twitch:raid'])).toBe(false);
  });

  it('builds a template context that fills the overlay template', () => {
    const tags = new Map([
      ['msg-param-cumulative-months', '14'],
      ['msg-param-sub-plan', '2000'],
    ]);
    const ctx = chatEventTemplateContext(tags, 'subscription', { username: 'brandon', displayName: 'Brandon' });
    expect(ctx.months).toBe(14);
    expect(ctx.years).toBe(1);
    expect(ctx.tier).toBe('Tier 2');
    expect(renderEventTemplate('{username} is on month {months} ({tier})', ctx)).toBe('Brandon is on month 14 (Tier 2)');
    // A token the event does not carry fails the whole template, so the
    // platform wording is used instead of a sentence with a hole in it.
    expect(renderEventTemplate('{username} gifted {count}', ctx)).toBeNull();
  });

  it('names an Emote Chest share a legendary event and offers its emotes to a template', () => {
    expect(categoryOf('emotelevelingchestshare')).toBe('legendary');
    expect(eventKeyOf({ provider: 'twitch', tags: { 'msg-id': 'emotelevelingchestshare' } })).toBe('twitch:legendary');
    const tags = new Map([
      ['msg-param-emote-id-0', 'emotesv2_32664d3b16e543d8a2c8fe2cb7011503'],
      ['msg-param-emote-token-0', 'LULDivine'],
      ['msg-param-emote-id-1', 'emotesv2_ee8bbd6cde674bb7add3a7cd1366419b'],
      ['msg-param-emote-token-1', 'LULEpic'],
    ]);
    const ctx = chatEventTemplateContext(tags, 'legendary', { username: 'opener', displayName: 'Opener' });
    expect(ctx.emotes).toBe('LULDivine LULEpic');
    expect(renderEventTemplate('{username} opened an Emote Chest: {emotes}', ctx)).toBe('Opener opened an Emote Chest: LULDivine LULEpic');
    expect(chatEventTemplateContext(tags, 'subscription', {}).emotes).toBeUndefined();
  });

  it('lists the pulls rarest first whatever order the tags come in, like the card', () => {
    const tags = new Map([
      ['msg-param-emote-id-0', 'emotesv2_95f5135618d04406a6314adf79735c64'],
      ['msg-param-emote-token-0', 'PogChampUncommon'],
      ['msg-param-emote-rarity-0', '2'],
      ['msg-param-emote-id-1', 'emotesv2_3aa2f02d0443434e9b0d1f37158ffb07'],
      ['msg-param-emote-token-1', 'PogChampDivine'],
      ['msg-param-emote-rarity-1', '5'],
      ['msg-param-emote-id-2', 'emotesv2_ee8bbd6cde674bb7add3a7cd1366419b'],
      ['msg-param-emote-token-2', 'LULEpic'],
      ['msg-param-emote-rarity-2', 'EPIC'],
    ]);
    expect(chatEventTemplateContext(tags, 'legendary', {}).emotes).toBe('PogChampDivine LULEpic PogChampUncommon');
  });
});
