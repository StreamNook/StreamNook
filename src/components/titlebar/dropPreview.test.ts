// The drops hover card shows the reward itself: what a source leaves out (the
// Autopilot plugin sends no pictures) comes from the Drops page model, and
// what the source sent always wins.
import { describe, expect, it } from 'vitest';
import type { CurrentDropInfo, DropCampaign, DropsOverview } from '../../types';
import { currentTierIndex, endsIn, enrichDropPreview, minutesToGo, overviewHas, rewardKind } from './dropPreview';
import { t } from '../../i18n';

const campaign: DropCampaign = {
  id: 'c1', name: 'Fast53 Badge', game_id: 'g1', game_name: 'Fast53', description: '', image_url: 'camp.png',
  start_at: '', end_at: '2026-12-07T12:00:00Z', is_account_connected: true, allowed_channels: [], is_acl_based: true,
  time_based_drops: [
    { id: 'd1', name: 'Fast53', required_minutes_watched: 600, benefit_edges: [
      { id: 'b1', name: 'Fast53', image_url: 'badge.png', distribution_type: 'BADGE' },
    ] },
    { id: 'd2', name: 'Bonus', required_minutes_watched: 900, benefit_edges: [
      { id: 'b2', name: 'Skin', image_url: 'skin.png', distribution_type: 'DIRECT_ENTITLEMENT' },
    ], progress: { campaign_id: 'c1', drop_id: 'd2', current_minutes_watched: 0, required_minutes_watched: 900, is_claimed: false, last_updated: '' } },
    { id: 'event', name: 'Event', required_minutes_watched: 0, benefit_edges: [] },
  ],
};
const overview = {
  games: [{ id: 'g1', name: 'Fast53', box_art_url: 'box-{width}x{height}.jpg', active_campaigns: [campaign] }],
} as unknown as DropsOverview;

// What the plugin bridge builds: no picture, the campaign id as the drop id.
const fromPlugin: CurrentDropInfo = {
  campaign_id: 'c1', campaign_name: '', drop_id: 'c1', drop_name: 'Fast53', required_minutes: 600,
  current_minutes: 311, game_name: 'Fast53',
  tiers: [
    { id: 'd1', name: 'Fast53', image: '', required_minutes: 600, claimed: false },
    { id: 'd2', name: 'Bonus', image: '', required_minutes: 900, claimed: false },
  ],
};

describe('enrichDropPreview', () => {
  it('fills the badge picture, its kind, the box art, the end and the tier pictures', () => {
    const d = enrichDropPreview(fromPlugin, overview);
    expect(d).toMatchObject({
      drop_image: 'badge.png', reward_kind: 'badge', box_art: 'box-72x96.jpg', campaign_name: 'Fast53 Badge',
      ends_at: '2026-12-07T12:00:00Z',
    });
    expect(d.tiers?.map((t) => t.image)).toEqual(['badge.png', 'skin.png']);
  });

  it('keeps what the source sent', () => {
    const d = enrichDropPreview({ ...fromPlugin, drop_image: 'mine.png', box_art: 'mybox.jpg', ends_label: '1d left' }, overview);
    expect(d).toMatchObject({ drop_image: 'mine.png', box_art: 'mybox.jpg', ends_label: '1d left' });
  });

  it('builds the tiers from the model when the source sent none, watch-time ones only', () => {
    const d = enrichDropPreview({ ...fromPlugin, tiers: undefined }, overview);
    expect(d.tiers?.map((t) => t.id)).toEqual(['d1', 'd2']);
    expect(d.tiers?.[1]).toMatchObject({ name: 'Skin', image: 'skin.png', required_minutes: 900 });
  });

  it('leaves a campaign the model does not hold as it was', () => {
    expect(enrichDropPreview({ ...fromPlugin, campaign_id: 'nope' }, overview)).toEqual({ ...fromPlugin, campaign_id: 'nope' });
    expect(enrichDropPreview(fromPlugin, null)).toBe(fromPlugin);
    expect(overviewHas(overview, 'c1')).toBe(true);
    expect(overviewHas(overview, 'nope')).toBe(false);
  });

  it('draws no box art for a campaign with no category', () => {
    const noCat = { games: [{ ...overview.games[0], active_campaigns: [{ ...campaign, has_category: false }] }] } as unknown as DropsOverview;
    expect(enrichDropPreview(fromPlugin, noCat).box_art).toBeUndefined();
  });
});

describe('the card wording', () => {
  it('names the kind', () => {
    expect([rewardKind('BADGE'), rewardKind('EMOTE'), rewardKind('DIRECT_ENTITLEMENT'), rewardKind(undefined)])
      .toEqual(['badge', 'emote', 'item', undefined]);
  });

  it('lights the tier being earned by id, then name, then the next one not reached', () => {
    expect(currentTierIndex({ ...fromPlugin, drop_id: 'd2' })).toBe(1);
    expect(currentTierIndex(fromPlugin)).toBe(0);
    expect(currentTierIndex({ ...fromPlugin, drop_name: 'x', current_minutes: 700 })).toBe(1);
  });

  it('words the time to go and the end like Rust', () => {
    expect(minutesToGo(311, 600, t)).toBe('4h 49m to go');
    expect(minutesToGo(540, 600, t)).toBe('1h to go');
    expect(minutesToGo(590, 600, t)).toBe('10m to go');
    expect(minutesToGo(600, 600, t)).toBeUndefined();
    const now = Date.parse('2026-12-04T12:00:00Z');
    expect(endsIn('2026-12-07T12:00:00Z', now, t)).toBe('3d left');
    expect(endsIn('2026-12-05T10:00:00Z', now, t)).toBe('22h left');
    expect(endsIn('2026-12-04T12:20:00Z', now, t)).toBe('20m left');
    expect(endsIn('2026-12-04T11:00:00Z', now, t)).toBeUndefined();
    expect(endsIn('bad', now, t)).toBeUndefined();
  });
});
