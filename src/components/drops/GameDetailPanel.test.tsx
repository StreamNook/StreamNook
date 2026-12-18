// @vitest-environment node
// Verifies GameDetailPanel earnable/sub-only/event-only campaign and reward
// counts, plus the stale inventory fallback pill.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
    invoke: vi.fn().mockResolvedValue(null),
}));

vi.mock('../../stores/AppStore', () => ({
    useAppStore: (selector: (state: { externalDropsProvider: null }) => unknown) =>
        selector({ externalDropsProvider: null }),
}));

vi.mock('../../plugins-ui/registry', () => ({
    usePluginUiRegistry: () => [],
    selectSlot: () => () => [],
}));

import GameDetailPanel from './GameDetailPanel';
import type { DropCampaign, TimeBasedDrop, UnifiedGame } from '../../types';

const makeDrop = (over: Partial<TimeBasedDrop> & { id: string; name: string }): TimeBasedDrop => ({
    required_minutes_watched: 20,
    is_collectible: true,
    required_subs: 0,
    benefit_edges: [{ id: `b-${over.id}`, name: over.name, image_url: '' }],
    ...over,
});

const makeCampaign = (id: string, name: string, drops: TimeBasedDrop[]): DropCampaign => ({
    id,
    name,
    game_id: 'g-tga',
    game_name: 'The Game Awards',
    description: '',
    image_url: '',
    start_at: '2026-12-01T00:00:00Z',
    end_at: '2099-12-31T00:00:00Z',
    is_account_connected: true,
    allowed_channels: [],
    is_acl_based: false,
    time_based_drops: drops,
});

const makeGame = (campaigns: DropCampaign[]): UnifiedGame => ({
    id: 'g-tga',
    name: 'The Game Awards',
    box_art_url: '',
    active_campaigns: campaigns,
    total_active_drops: campaigns.reduce((n, c) => n + c.time_based_drops.length, 0),
    drops_in_progress: 0,
    inventory_items: [],
    total_claimed: 0,
    active: false,
    has_claimable: false,
    all_drops_claimed: false,
    release_ms: 0,
});

const renderPanel = (game: UnifiedGame, inventoryStale = false) =>
    renderToStaticMarkup(
        <GameDetailPanel
            game={game}
            allGames={[game]}
            progress={[]}
            completedDrops={[]}
            earnedBadgeTitles={new Set()}
            knownBadgeTitles={new Set()}
            lockedDrops={{}}
            dropProgress={null}
            inventoryStale={inventoryStale}
            isOpen={true}
            onClose={() => {}}
            onStopAutomation={() => {}}
            onClaimDrop={() => {}}
            onWatchChannel={() => {}}
        />,
    );

describe('GameDetailPanel earnable counts and stale indicator', () => {
    it('excludes 0m/0sub event drops from active campaign and earned totals', () => {
        const watchCampaigns = Array.from({ length: 5 }, (_, i) =>
            makeCampaign(`c-${i + 1}`, `Watch Campaign ${i + 1}`, [
                makeDrop({ id: `w-${i + 1}`, name: `Watch Reward ${i + 1}`, required_minutes_watched: 20 }),
            ]),
        );
        const eventCampaign = makeCampaign('c-event', 'MK - Will of Galacta', [
            makeDrop({
                id: 'ev-1',
                name: 'Event Emblem',
                required_minutes_watched: 0,
                is_collectible: false,
                required_subs: 0,
            }),
        ]);
        const html = renderPanel(makeGame([...watchCampaigns, eventCampaign]));
        expect(html).toMatch(/5(<!-- -->)? campaigns active/);
        expect(html).toMatch(/0(<!-- -->)?\/(<!-- -->)?5(<!-- -->)? earned/);
        expect(html).toMatch(/5(<!-- -->)? remaining/);
        expect(html).toContain('Event / Special');
        expect(html).toContain('Event Emblem');
    });

    it('counts subscription-only campaigns as earnable', () => {
        const subCampaign = makeCampaign('c-sub', 'Sub Drop', [
            makeDrop({
                id: 'sub-1',
                name: 'Subscriber Badge',
                required_minutes_watched: 0,
                is_collectible: false,
                required_subs: 1,
            }),
        ]);
        const html = renderPanel(makeGame([subCampaign]));
        expect(html).toMatch(/1(<!-- -->)? campaign active/);
        expect(html).toMatch(/0(<!-- -->)?\/(<!-- -->)?1(<!-- -->)? earned/);
    });

    it('renders event-only games honestly without 0 campaigns active or 0/0 earned', () => {
        const eventOnly = makeCampaign('c-ev', 'Special Event', [
            makeDrop({
                id: 'ev-only',
                name: 'Special Reward',
                required_minutes_watched: 0,
                is_collectible: false,
                required_subs: 0,
            }),
        ]);
        const html = renderPanel(makeGame([eventOnly]));
        expect(html).toMatch(/1(<!-- -->)? event campaign/);
        expect(html).not.toContain('0 campaigns active');
        expect(html).not.toContain('0/0 earned');
        expect(html).toContain('Event / Special');
    });

    it('renders the saved-progress status pill when inventoryStale is true', () => {
        const campaign = makeCampaign('c-1', 'Watch Drop', [makeDrop({ id: 'w-1', name: 'Reward' })]);
        const html = renderPanel(makeGame([campaign]), true);
        expect(html).toContain('role="status"');
        expect(html).toContain('Showing your saved progress while Twitch catches up');
    });

    it('renders Subscribe instead of Event Only when a sub-container campaign has no watch-collectible tiers left', () => {
        const greatBallCampaign = makeCampaign('c-great', 'First Partners Collection', [
            makeDrop({
                id: 'g-sub2',
                name: 'Great Ball Sub',
                required_minutes_watched: 0,
                is_collectible: false,
                required_subs: 1,
                obtains_container: true,
            }),
            makeDrop({
                id: 'g-great-watch',
                name: 'Great Ball',
                required_minutes_watched: 20,
                is_collectible: false,
                required_subs: 0,
            }),
        ]);
        const html = renderPanel(makeGame([greatBallCampaign]));
        expect(html).toContain('Subscribe');
        expect(html).not.toContain('Event Only');
    });
});
