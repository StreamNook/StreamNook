// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../stores/AppStore', () => ({
    useAppStore: (selector: (state: { externalDropsProvider: null }) => unknown) =>
        selector({ externalDropsProvider: null }),
}));

import GameCard from './GameCard';
import type { TimeBasedDrop, UnifiedGame } from '../../types';

const makeDrop = (over: {
    id: string;
    name: string;
    needsLink: boolean;
    distributionType: string;
    watched?: number;
    required?: number;
    claimed?: boolean;
}): TimeBasedDrop => {
    const required = over.required ?? 60;
    const watched = over.watched ?? required;
    return {
        id: over.id,
        name: over.name,
        required_minutes_watched: required,
        is_collectible: true,
        needs_link: over.needsLink,
        benefit_edges: [{ id: `b-${over.id}`, name: over.name, image_url: '', distribution_type: over.distributionType }],
        progress: {
            campaign_id: 'c1',
            drop_id: over.id,
            current_minutes_watched: watched,
            required_minutes_watched: required,
            is_claimed: over.claimed ?? false,
            last_updated: '',
        },
    };
};

const makeGame = (drops: TimeBasedDrop[]): UnifiedGame => ({
    id: 'g1',
    name: 'Rust',
    box_art_url: '',
    active_campaigns: [
        {
            id: 'c1',
            name: 'Rust Drops',
            game_id: 'g1',
            game_name: 'Rust',
            description: '',
            image_url: '',
            start_at: '2026-01-01T00:00:00Z',
            end_at: '2099-01-01T00:00:00Z',
            is_account_connected: false,
            allowed_channels: [],
            is_acl_based: false,
            account_link: 'https://game.example/link',
            needs_link: true,
            link_prompt: 'Link your Rust account to get these rewards',
            time_based_drops: drops,
        },
    ],
    total_active_drops: drops.length,
    drops_in_progress: 0,
    inventory_items: [],
    total_claimed: 0,
    active: false,
    has_claimable: false,
    all_drops_claimed: false,
    release_ms: 0,
});

const renderCard = (game: UnifiedGame) =>
    renderToStaticMarkup(
        <GameCard
            game={game}
            allGames={[game]}
            progress={[]}
            dropProgress={null}
            isSelected={false}
            isFavorite={false}
            onClick={() => {}}
        />,
    );

describe('GameCard READY chip', () => {
    it('hides READY when the only 100%-watched drop needs a linked account', () => {
        const game = makeGame([
            makeDrop({ id: 'd1', name: 'Hoodie', needsLink: true, distributionType: 'DIRECT_ENTITLEMENT' }),
        ]);
        const html = renderCard(game);
        expect(html).not.toContain('READY');
    });

    it('shows 1 READY for an earned badge in a mixed unlinked campaign', () => {
        const game = makeGame([
            makeDrop({ id: 'badge-1', name: 'Event Badge', needsLink: false, distributionType: 'BADGE' }),
            makeDrop({ id: 'item-1', name: 'Hoodie', needsLink: true, distributionType: 'DIRECT_ENTITLEMENT' }),
        ]);
        const html = renderCard(game);
        expect(html).toMatch(/1(<!-- -->)? READY/);
        expect(html).not.toMatch(/2(<!-- -->)? READY/);
    });

    it('renders event-only campaigns without a paid badge or blank chin', () => {
        const eventDrop: TimeBasedDrop = {
            id: 'ev-1',
            name: 'Event Emblem',
            required_minutes_watched: 0,
            required_subs: 0,
            is_collectible: false,
            benefit_edges: [{ id: 'b-ev', name: 'Event Emblem', image_url: '' }],
        };
        const html = renderCard(makeGame([eventDrop]));
        expect(html).toMatch(/1(<!-- -->)? event/);
        expect(html).not.toContain('subscription/paid drop');
    });
});
