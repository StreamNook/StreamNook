// @vitest-environment node
//
// A campaign whose rewards Twitch grants only to a linked game account says so
// on the Inventory tab from the start, with Connect, and a reward watched
// there is never counted as one to claim.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));
// The filter menu portals into document.body, which a server render has none of.
vi.mock('../ui/Dropdown', () => ({ Dropdown: () => null }));

import DropsInventoryTab from './DropsInventoryTab';
import { campaignNeedsLink, tierNeedsLink } from '../../stores/watchDropsStore';
import type { InventoryItem } from '../../types';

const item = (over: { linked?: boolean; link?: string; kind?: string; have: number }): InventoryItem =>
  ({
    campaign: {
      id: 'c1', name: 'Rust Drops', game_id: 'g1', game_name: 'Rust', description: '', image_url: '',
      start_at: '2026-01-01T00:00:00Z', end_at: '2099-01-01T00:00:00Z',
      is_account_connected: over.linked ?? false, allowed_channels: [], is_acl_based: false, account_link: over.link,
      time_based_drops: [{
        id: 't1', name: 'Hoodie', required_minutes_watched: 60, is_collectible: true,
        benefit_edges: [{ id: 'b1', name: 'Hoodie', image_url: '', distribution_type: over.kind }],
        progress: {
          campaign_id: 'c1', drop_id: 't1', current_minutes_watched: over.have, required_minutes_watched: 60,
          is_claimed: false, last_updated: '',
        },
      }],
    },
    status: 'Active', progress_percentage: 0, total_drops: 1, claimed_drops: 0, drops_in_progress: 1,
  }) as unknown as InventoryItem;

const render = (items: InventoryItem[]) =>
  renderToStaticMarkup(
    <DropsInventoryTab
      inventoryItems={items}
      completedDrops={[]}
      progress={[]}
      onClaimDrop={() => {}}
      autoClaim={false}
      onAutoClaimChange={() => {}}
      lockedDrops={{}}
    />,
  );

const LINK = 'https://game.example/link';
const ONE_TO_CLAIM = /1(<!-- -->)? to claim/;

describe('a campaign that needs a linked game account', () => {
  it('says so with Connect before any reward is earned', () => {
    const html = render([item({ link: LINK, have: 10 })]);
    expect(html).toContain('Link your Rust account to get these rewards');
    expect(html).toContain('Connect account');
  });

  it('never counts a watched reward as one to claim', () => {
    const html = render([item({ link: LINK, have: 60 })]);
    expect(html).not.toContain('to claim</span>');
    expect(html).not.toContain('Claim All');
    expect(html).toContain('Connect account');
    // Linked, the same reward is one to claim.
    expect(render([item({ linked: true, link: LINK, have: 60 })])).toMatch(ONE_TO_CLAIM);
  });

  it('leaves badge and emote campaigns, and ones with no page to link, as they were', () => {
    for (const kind of ['BADGE', 'EMOTE']) {
      const html = render([item({ link: LINK, kind, have: 60 })]);
      expect(html).not.toContain('Link your');
      expect(html).toMatch(ONE_TO_CLAIM);
    }
    expect(render([item({ have: 60 })])).not.toContain('Link your');
  });
});

describe('the link rule', () => {
  it('needs a link only for a game item on an unlinked campaign with a page to link it', () => {
    const c = (linked: boolean, link: string | undefined, kind?: string) => item({ linked, link, kind, have: 0 }).campaign;
    expect(campaignNeedsLink(c(false, LINK))).toBe(true);
    expect(campaignNeedsLink(c(false, LINK, 'DIRECT_ENTITLEMENT'))).toBe(true);
    expect(campaignNeedsLink(c(false, LINK, 'BADGE'))).toBe(false);
    expect(campaignNeedsLink(c(false, LINK, 'EMOTE'))).toBe(false);
    expect(campaignNeedsLink(c(false, undefined))).toBe(false);
    expect(campaignNeedsLink(c(true, LINK))).toBe(false);
    const campaign = c(false, LINK);
    expect(tierNeedsLink(campaign, campaign.time_based_drops[0])).toBe(true);
  });
});
