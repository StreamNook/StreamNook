// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
    patchGameConnection,
    patchInventoryItemsConnection,
    syncGameInventoryFromOverview,
} from './dropsConnectionPatch';
import type { DropCampaign, DropsOverview, InventoryItem, UnifiedGame } from '../../types';

const LINK = 'https://game.example/link';
const PROMPT = 'Link your Rust account to get these rewards';

const makeCampaign = (over: {
    id?: string;
    connected: boolean;
    needsLink: boolean;
    linkPrompt: string | null;
    accountLink?: string;
    withProgress?: boolean;
}): DropCampaign => ({
    id: over.id ?? 'c1',
    name: 'Rust Drops',
    game_id: 'g1',
    game_name: 'Rust',
    description: '',
    image_url: '',
    start_at: '2026-01-01T00:00:00Z',
    end_at: '2099-01-01T00:00:00Z',
    is_account_connected: over.connected,
    allowed_channels: [],
    is_acl_based: false,
    account_link: over.accountLink,
    needs_link: over.needsLink,
    link_prompt: over.linkPrompt,
    time_based_drops: [
        {
            id: 'd1',
            name: 'Hoodie',
            required_minutes_watched: 60,
            is_collectible: true,
            needs_link: over.needsLink,
            benefit_edges: [{ id: 'b1', name: 'Hoodie', image_url: '', distribution_type: 'DIRECT_ENTITLEMENT' }],
            progress: over.withProgress
                ? {
                    campaign_id: over.id ?? 'c1',
                    drop_id: 'd1',
                    current_minutes_watched: 60,
                    required_minutes_watched: 60,
                    is_claimed: false,
                    last_updated: '',
                }
                : undefined,
        },
        {
            id: 'd2',
            name: 'Jacket',
            required_minutes_watched: 120,
            is_collectible: true,
            needs_link: over.needsLink,
            benefit_edges: [{ id: 'b2', name: 'Jacket', image_url: '', distribution_type: 'DIRECT_ENTITLEMENT' }],
            progress: over.withProgress
                ? {
                    campaign_id: over.id ?? 'c1',
                    drop_id: 'd2',
                    current_minutes_watched: 25,
                    required_minutes_watched: 120,
                    is_claimed: false,
                    last_updated: '',
                }
                : undefined,
        },
    ],
});

const makeInventoryItem = (campaign: DropCampaign): InventoryItem => ({
    campaign,
    status: 'Active',
    progress_percentage: 50,
    total_drops: campaign.time_based_drops.length,
    claimed_drops: 0,
    drops_in_progress: 1,
});

const makeGame = (active: DropCampaign[], inventory: InventoryItem[]): UnifiedGame => ({
    id: 'g1',
    name: 'Rust',
    box_art_url: '',
    active_campaigns: active,
    total_active_drops: active.reduce((sum, c) => sum + c.time_based_drops.length, 0),
    drops_in_progress: 1,
    inventory_items: inventory,
    total_claimed: 0,
    active: false,
    has_claimable: false,
    all_drops_claimed: false,
    release_ms: 0,
});

describe('patchGameConnection', () => {
    it('clears campaign and tier link flags while preserving merged drop progress', () => {
        const unlinked = makeCampaign({
            connected: false,
            needsLink: true,
            linkPrompt: PROMPT,
            accountLink: LINK,
            withProgress: true,
        });
        const untouched = makeCampaign({
            id: 'c-other',
            connected: false,
            needsLink: true,
            linkPrompt: PROMPT,
            accountLink: LINK,
            withProgress: true,
        });
        const game = makeGame([unlinked, untouched], [makeInventoryItem(unlinked)]);

        const freshConnected = makeCampaign({
            connected: true,
            needsLink: false,
            linkPrompt: null,
            accountLink: undefined,
            withProgress: false,
        });
        const patched = patchGameConnection(game, new Map([[freshConnected.id, freshConnected]]));

        const active = patched.active_campaigns[0];
        expect(active.is_account_connected).toBe(true);
        expect(active.account_link).toBeUndefined();
        expect(active.needs_link).toBe(false);
        expect(active.link_prompt).toBeNull();
        expect(active.time_based_drops.map(d => d.needs_link)).toEqual([false, false]);
        expect(active.time_based_drops[0].progress?.current_minutes_watched).toBe(60);
        expect(active.time_based_drops[1].progress?.current_minutes_watched).toBe(25);

        const invCampaign = patched.inventory_items[0].campaign;
        expect(invCampaign.needs_link).toBe(false);
        expect(invCampaign.link_prompt).toBeNull();
        expect(invCampaign.time_based_drops.map(d => d.needs_link)).toEqual([false, false]);
        expect(invCampaign.time_based_drops[0].progress?.current_minutes_watched).toBe(60);

        expect(patched.active_campaigns[1].needs_link).toBe(true);
        expect(patched.active_campaigns[1].link_prompt).toBe(PROMPT);
    });
});

describe('patchInventoryItemsConnection', () => {
    it('patches top-level inventory_items link flags while preserving progress and untouched campaigns', () => {
        const stale = makeCampaign({
            connected: false,
            needsLink: true,
            linkPrompt: PROMPT,
            accountLink: LINK,
            withProgress: true,
        });
        const untouched = makeCampaign({
            id: 'c-other',
            connected: false,
            needsLink: true,
            linkPrompt: PROMPT,
            accountLink: LINK,
            withProgress: true,
        });
        const fresh = makeCampaign({
            connected: true,
            needsLink: false,
            linkPrompt: null,
            accountLink: undefined,
            withProgress: false,
        });

        const patched = patchInventoryItemsConnection(
            [makeInventoryItem(stale), makeInventoryItem(untouched)],
            new Map([[fresh.id, fresh]]),
        );

        expect(patched[0].campaign.is_account_connected).toBe(true);
        expect(patched[0].campaign.needs_link).toBe(false);
        expect(patched[0].campaign.link_prompt).toBeNull();
        expect(patched[0].campaign.time_based_drops.map(d => d.needs_link)).toEqual([false, false]);
        expect(patched[0].campaign.time_based_drops[0].progress?.current_minutes_watched).toBe(60);

        expect(patched[1].campaign.needs_link).toBe(true);
        expect(patched[1].campaign.link_prompt).toBe(PROMPT);
    });
});

describe('syncGameInventoryFromOverview', () => {
    it('replaces game inventory_items and has_claimable from overview.games so linkWaitIds clears', () => {
        const stale = makeCampaign({
            connected: false,
            needsLink: true,
            linkPrompt: PROMPT,
            accountLink: LINK,
            withProgress: true,
        });
        const fresh = makeCampaign({
            connected: true,
            needsLink: false,
            linkPrompt: null,
            accountLink: undefined,
            withProgress: true,
        });
        const game = makeGame([fresh], [makeInventoryItem(stale)]);
        const freshGame: UnifiedGame = {
            ...makeGame([fresh], [makeInventoryItem(fresh)]),
            has_claimable: true,
        };
        const overview: Pick<DropsOverview, 'games' | 'inventory_items'> = {
            games: [freshGame],
            inventory_items: [makeInventoryItem(fresh)],
        };

        const synced = syncGameInventoryFromOverview(game, overview);
        const linkWaitIds = new Set(
            [...synced.active_campaigns, ...synced.inventory_items.map(i => i.campaign)]
                .flatMap(c => c.time_based_drops.filter(d => d.needs_link).map(d => d.id)),
        );
        expect(linkWaitIds.size).toBe(0);
        expect(synced.inventory_items[0].campaign.is_account_connected).toBe(true);
        expect(synced.has_claimable).toBe(true);
    });

    it('keeps needs_link false when patchGameConnection is re-applied after syncing a stale fallback overview', () => {
        const stale = makeCampaign({
            connected: false,
            needsLink: true,
            linkPrompt: PROMPT,
            accountLink: LINK,
            withProgress: true,
        });
        const fresh = makeCampaign({
            connected: true,
            needsLink: false,
            linkPrompt: null,
            accountLink: undefined,
            withProgress: false,
        });
        const byId = new Map([[fresh.id, fresh]]);
        const game = patchGameConnection(makeGame([stale], [makeInventoryItem(stale)]), byId);
        const staleFallbackOverview: Pick<DropsOverview, 'games' | 'inventory_items'> = {
            games: [makeGame([stale], [makeInventoryItem(stale)])],
            inventory_items: [makeInventoryItem(stale)],
        };

        const reapplied = patchGameConnection(
            syncGameInventoryFromOverview(game, staleFallbackOverview),
            byId,
        );
        expect(reapplied.active_campaigns[0].needs_link).toBe(false);
        expect(reapplied.active_campaigns[0].time_based_drops.map(d => d.needs_link)).toEqual([false, false]);
        expect(reapplied.inventory_items[0].campaign.needs_link).toBe(false);
        expect(reapplied.inventory_items[0].campaign.time_based_drops.map(d => d.needs_link)).toEqual([false, false]);
    });

    it('falls back to matching overview.inventory_items when the game is absent from overview.games', () => {
        const stale = makeCampaign({
            connected: false,
            needsLink: true,
            linkPrompt: PROMPT,
            accountLink: LINK,
            withProgress: true,
        });
        const fresh = makeCampaign({
            connected: true,
            needsLink: false,
            linkPrompt: null,
            accountLink: undefined,
            withProgress: true,
        });
        const game = makeGame([fresh], [makeInventoryItem(stale)]);
        const overview: Pick<DropsOverview, 'games' | 'inventory_items'> = {
            games: [],
            inventory_items: [makeInventoryItem(fresh)],
        };

        const synced = syncGameInventoryFromOverview(game, overview);
        expect(synced.inventory_items).toHaveLength(1);
        expect(synced.inventory_items[0].campaign.needs_link).toBe(false);
    });
});

describe('DropsCenter connection refresh wiring', () => {
    it('patches both unifiedGames and selectedGame and syncs their inventory_items on overview', () => {
        const source = readFileSync(resolve(__dirname, '..', 'DropsCenter.tsx'), 'utf8');
        expect(source).toContain('patchGameConnection(g, byId)');
        expect(source).toContain('syncGameInventoryFromOverview(g, overview)');
        expect(source).toContain('setUnifiedGames(prev => prev.map(syncInventory))');
        expect(source).toContain('deriveSelectedGame(selectedGameId, filteredGames, unifiedGames, showAllDrops)');
        expect(source).not.toContain('setSelectedGame(');
    });

    it('routes every get_drops_overview invoke through fetchOverview and re-applies byId plus cache sync', () => {
        const source = readFileSync(resolve(__dirname, '..', 'DropsCenter.tsx'), 'utf8');
        const directOverviewCalls = source.match(/invoke\s*(?:<[^>]+>)?\s*\(\s*['"]get_drops_overview['"]/g) ?? [];
        expect(directOverviewCalls).toHaveLength(1);
        expect(source).toContain('patchGameConnection(syncGameInventoryFromOverview(g, overview), byId)');
        expect(source).toContain('patchInventoryItemsConnection(overview.inventory_items, byId)');
        expect(source).toContain('dropsCenterCache.overview = {');
    });
});
