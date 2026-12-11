// @vitest-environment node
// Verifies DropsCenter selectedGameId derivation across filtering, search, and
// overview updates.
import { describe, expect, it } from 'vitest';
import { deriveSelectedGame } from './dropsSelection';
import type { DropCampaign, UnifiedGame } from '../../types';

const makeCampaign = (id: string, minutes: number): DropCampaign => ({
    id,
    name: `Campaign ${id}`,
    game_id: 'g1',
    game_name: 'The Game Awards',
    description: '',
    image_url: '',
    start_at: '2026-12-01T00:00:00Z',
    end_at: '2099-12-31T00:00:00Z',
    is_account_connected: true,
    allowed_channels: [],
    is_acl_based: false,
    time_based_drops: [
        {
            id: `d-${id}`,
            name: `Drop ${id}`,
            required_minutes_watched: minutes,
            is_collectible: minutes > 0,
            benefit_edges: [],
        },
    ],
});

const rawGame: UnifiedGame = {
    id: 'g1',
    name: 'The Game Awards',
    box_art_url: '',
    active_campaigns: [makeCampaign('watch', 30), makeCampaign('event', 0)],
    total_active_drops: 2,
    drops_in_progress: 0,
    inventory_items: [],
    total_claimed: 0,
    active: false,
    has_claimable: false,
    all_drops_claimed: false,
    release_ms: 0,
};

describe('deriveSelectedGame', () => {
    it('returns the filtered game when present', () => {
        const filtered: UnifiedGame = {
            ...rawGame,
            active_campaigns: [rawGame.active_campaigns[0]],
            total_active_drops: 1,
        };
        const selected = deriveSelectedGame('g1', [filtered], [rawGame], false);
        expect(selected?.active_campaigns.map((c) => c.id)).toEqual(['watch']);
        expect(selected?.total_active_drops).toBe(1);
    });

    it('falls back to unifiedGames with mineable filtering when search hides the open game', () => {
        const selectedMineable = deriveSelectedGame('g1', [], [rawGame], false);
        expect(selectedMineable?.active_campaigns.map((c) => c.id)).toEqual(['watch']);
        expect(selectedMineable?.total_active_drops).toBe(1);

        const selectedAll = deriveSelectedGame('g1', [], [rawGame], true);
        expect(selectedAll?.active_campaigns.map((c) => c.id)).toEqual(['watch', 'event']);
    });

    it('returns null when nothing is selected or the game disappears', () => {
        expect(deriveSelectedGame(null, [rawGame], [rawGame], true)).toBeNull();
        expect(deriveSelectedGame('missing', [rawGame], [rawGame], true)).toBeNull();
    });
});
