import type { DropCampaign, DropsOverview, InventoryItem, UnifiedGame } from '../../types';

function patchCampaignConnection(
    campaign: DropCampaign,
    freshById: ReadonlyMap<string, DropCampaign>,
): DropCampaign {
    const fresh = freshById.get(campaign.id);
    if (!fresh) return campaign;
    const freshDropNeedsLink = new Map(
        fresh.time_based_drops.map(drop => [drop.id, drop.needs_link]),
    );
    return {
        ...campaign,
        is_account_connected: fresh.is_account_connected,
        account_link: fresh.account_link,
        needs_link: fresh.needs_link,
        link_prompt: fresh.link_prompt,
        time_based_drops: campaign.time_based_drops.map(drop =>
            freshDropNeedsLink.has(drop.id)
                ? { ...drop, needs_link: freshDropNeedsLink.get(drop.id) }
                : drop,
        ),
    };
}

export function patchInventoryItemsConnection(
    items: InventoryItem[],
    freshById: ReadonlyMap<string, DropCampaign>,
): InventoryItem[] {
    return items.map(item => ({
        ...item,
        campaign: patchCampaignConnection(item.campaign, freshById),
    }));
}

export function patchGameConnection(
    game: UnifiedGame,
    freshById: ReadonlyMap<string, DropCampaign>,
): UnifiedGame {
    return {
        ...game,
        active_campaigns: game.active_campaigns.map(campaign =>
            patchCampaignConnection(campaign, freshById),
        ),
        inventory_items: patchInventoryItemsConnection(game.inventory_items, freshById),
    };
}

export function syncGameInventoryFromOverview(
    game: UnifiedGame,
    overview: Pick<DropsOverview, 'games' | 'inventory_items'>,
): UnifiedGame {
    const lowerName = game.name.toLowerCase();
    const matchedGame = (game.id ? overview.games.find(g => g.id === game.id) : undefined)
        ?? overview.games.find(g => g.name.toLowerCase() === lowerName);
    if (matchedGame) {
        return {
            ...game,
            inventory_items: matchedGame.inventory_items,
            has_claimable: matchedGame.has_claimable,
        };
    }
    const matchingItems = overview.inventory_items.filter(
        item =>
            (game.id !== '' && item.campaign.game_id === game.id)
            || item.campaign.game_name.toLowerCase() === lowerName,
    );
    return { ...game, inventory_items: matchingItems };
}
