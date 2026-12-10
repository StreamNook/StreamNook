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

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import DropsInventoryTab, { CampaignSection } from './DropsInventoryTab';
import { collectClaimableDrops } from './inventoryClaimable';
import type { InventoryItem } from '../../types';

/** A campaign as Rust sends it: `needs` is the link stamp `drops_service::stamp_link_needs` sets. */
const item = (over: { linked?: boolean; link?: string; kind?: string; have: number; needs?: boolean }): InventoryItem =>
  ({
    campaign: {
      id: 'c1', name: 'Rust Drops', game_id: 'g1', game_name: 'Rust', description: '', image_url: '',
      start_at: '2026-01-01T00:00:00Z', end_at: '2099-01-01T00:00:00Z',
      is_account_connected: over.linked ?? false, allowed_channels: [], is_acl_based: false, account_link: over.link,
      needs_link: !!over.needs, link_prompt: over.needs ? 'Link your Rust account to get these rewards' : null,
      time_based_drops: [{
        id: 't1', name: 'Hoodie', required_minutes_watched: 60, is_collectible: true, needs_link: !!over.needs,
        benefit_edges: [{ id: 'b1', name: 'Hoodie', image_url: '', distribution_type: over.kind }],
        progress: {
          campaign_id: 'c1', drop_id: 't1', current_minutes_watched: over.have, required_minutes_watched: 60,
          is_claimed: false, last_updated: '',
        },
      }],
    },
    status: 'Active', progress_percentage: 0, total_drops: 1, claimed_drops: 0, drops_in_progress: 1,
  }) as unknown as InventoryItem;

const render = (items: InventoryItem[], lockedDrops: Record<string, string> = {}) =>
  renderToStaticMarkup(
    <DropsInventoryTab
      inventoryItems={items}
      completedDrops={[]}
      progress={[]}
      onClaimDrop={() => {}}
      autoClaim={false}
      onAutoClaimChange={() => {}}
      lockedDrops={lockedDrops}
    />,
  );

const LINK = 'https://game.example/link';
const ONE_TO_CLAIM = /1(<!-- -->)? to claim/;

describe('a campaign that needs a linked game account', () => {
  it('says so with Connect before any reward is earned', () => {
    const html = render([item({ link: LINK, have: 10, needs: true })]);
    expect(html).toContain('Link your Rust account to get these rewards');
    expect(html).toContain('Connect account');
  });

  it('never counts a watched reward as one to claim', () => {
    const html = render([item({ link: LINK, have: 60, needs: true })]);
    expect(html).not.toMatch(ONE_TO_CLAIM);
    expect(html).not.toContain('Claim All');
    expect(html).toContain('>0</div><div class="text-xs text-textSecondary">Ready to Claim</div>');
    expect(html).toContain('Connect account');
    // Linked, the same reward is one to claim.
    expect(render([item({ linked: true, link: LINK, have: 60 })])).toMatch(ONE_TO_CLAIM);
  });

  it('shows a quiet link-to-claim pill beside Connect account for a 100%-watched needs_link drop while keeping Ready to Claim at 0', () => {
    const watchedUnlinked = item({ link: LINK, have: 60, needs: true });
    const html = render([watchedUnlinked]);
    expect(html).toMatch(/1(<!-- -->)? link to claim/);
    expect(html).toContain('Connect account');
    expect(html).toContain('>0</div><div class="text-xs text-textSecondary">Ready to Claim</div>');
    expect(html).not.toContain('Claim All');
    expect(html).not.toMatch(ONE_TO_CLAIM);

    const lockedHtml = render([watchedUnlinked], { t1: 'Needs earlier badge first' });
    expect(lockedHtml).not.toMatch(/link to claim/);
  });

  it('leaves badge and emote campaigns, and ones with no page to link, as they were', () => {
    for (const kind of ['BADGE', 'EMOTE']) {
      const html = render([item({ link: LINK, kind, have: 60 })]);
      expect(html).not.toContain('Link your');
      expect(html).toMatch(ONE_TO_CLAIM);
    }
    expect(render([item({ have: 60 })])).not.toContain('Link your');
  });

  it('lets earned badges claim in a mixed unlinked campaign while keeping the game item link-gated', () => {
    const mixed = {
      campaign: {
        id: 'c-mixed', name: 'Rust Mixed Drops', game_id: 'g1', game_name: 'Rust', description: '', image_url: '',
        start_at: '2026-01-01T00:00:00Z', end_at: '2099-01-01T00:00:00Z',
        is_account_connected: false, allowed_channels: [], is_acl_based: false, account_link: LINK,
        needs_link: true, link_prompt: 'Link your Rust account to get these rewards',
        time_based_drops: [
          {
            id: 'badge-1', name: 'Event Badge', required_minutes_watched: 60, is_collectible: true, needs_link: false,
            benefit_edges: [{ id: 'b-badge', name: 'Event Badge', image_url: '', distribution_type: 'BADGE' }],
            progress: {
              campaign_id: 'c-mixed', drop_id: 'badge-1', current_minutes_watched: 60, required_minutes_watched: 60,
              is_claimed: false, last_updated: '',
            },
          },
          {
            id: 'item-1', name: 'Hoodie', required_minutes_watched: 60, is_collectible: true, needs_link: true,
            benefit_edges: [{ id: 'b-item', name: 'Hoodie', image_url: '', distribution_type: 'DIRECT_ENTITLEMENT' }],
            progress: {
              campaign_id: 'c-mixed', drop_id: 'item-1', current_minutes_watched: 60, required_minutes_watched: 60,
              is_claimed: false, last_updated: '',
            },
          },
        ],
      },
      status: 'Active', progress_percentage: 0, total_drops: 2, claimed_drops: 0, drops_in_progress: 0,
    } as unknown as InventoryItem;

    const tabHtml = render([mixed]);
    expect(tabHtml).toMatch(ONE_TO_CLAIM);
    expect(tabHtml).toContain('Claim All');
    expect(tabHtml).not.toContain('cursor-not-allowed');
    expect(tabHtml).toContain('Connect account');

    expect(collectClaimableDrops([mixed], [], {})).toEqual([{ dropId: 'badge-1', dropInstanceId: undefined }]);
    expect(collectClaimableDrops([mixed], [], { 'badge-1': 'Needs earlier badge first' })).toEqual([]);

    const sectionHtml = renderToStaticMarkup(
      <CampaignSection
        item={mixed}
        progress={[]}
        onClaimDrop={() => {}}
        getStatusBadge={() => <span />}
        lockedDrops={{}}
      />,
    );
    expect(sectionHtml).toContain('Ready to claim!');
    expect(sectionHtml).toContain('Watched · link to claim');
    expect(sectionHtml).not.toContain('Ready once your game account is connected');
    expect(sectionHtml).not.toContain('disabled=""');
    expect(sectionHtml.match(/>Claim<\/button>/g)).toHaveLength(1);
  });

  it('omits Claim All and to claim for a 100%-watched drop that is locked', () => {
    const unlocked = item({ linked: true, link: LINK, have: 60 });
    const unlockedHtml = render([unlocked], {});
    expect(unlockedHtml).toMatch(ONE_TO_CLAIM);
    expect(unlockedHtml).toContain('Claim All');

    const lockedHtml = render([unlocked], { t1: 'Needs earlier badge first' });
    expect(lockedHtml).not.toContain('Claim All');
    expect(lockedHtml).not.toContain('to claim</span>');
    expect(lockedHtml).toContain('>0</div><div class="text-xs text-textSecondary">Ready to Claim</div>');
  });

  it('omits the campaign link prompt banner when link_prompt is null', () => {
    const noPrompt = item({ link: LINK, have: 10, needs: true });
    noPrompt.campaign.link_prompt = null;
    const sectionHtml = renderToStaticMarkup(
      <CampaignSection
        item={noPrompt}
        progress={[]}
        onClaimDrop={() => {}}
        getStatusBadge={() => <span />}
        lockedDrops={{}}
      />,
    );
    expect(sectionHtml).not.toContain('<span class="text-xs text-textSecondary"></span>');
  });
});

describe('the link rule and its line live in Rust', () => {
  const src = resolve(__dirname, '..', '..');
  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });
  const text = sources(src).map((path) => [path, readFileSync(path, 'utf8')] as const);

  it('no frontend source works out whether a reward needs a link', () => {
    for (const helper of ['tierNeedsLink', 'campaignNeedsLink', 'rewardsNeedLinkedAccount', 'linkPrompt(']) {
      expect(text.filter(([, body]) => body.includes(helper)).map(([path]) => path), helper).toEqual([]);
    }
  });

  it('no frontend source writes the link line itself', () => {
    for (const words of ['to get these rewards', 'will not earn yet']) {
      expect(text.filter(([, body]) => body.includes(words)).map(([path]) => path), words).toEqual([]);
    }
  });

  it('DropsInventoryTab and GameDetailPanel never branch on is_account_connected', () => {
    for (const file of ['DropsInventoryTab.tsx', 'GameDetailPanel.tsx']) {
      const body = readFileSync(resolve(__dirname, file), 'utf8');
      expect(body, file).not.toContain('is_account_connected');
    }
  });
});
