// Pure game-selection and watch-to-earn campaign filtering helpers shared by
// DropsCenter and its unit tests.
import type { DropCampaign, UnifiedGame } from '../../types';

export function campaignHasMineableDrop(c: DropCampaign): boolean {
    return (c.time_based_drops || []).some(d =>
        typeof d.is_collectible === 'boolean'
            ? d.is_collectible
            : (d.required_minutes_watched || 0) > 0 ||
              (d.progress?.required_minutes_watched || 0) > 0
    );
}

export function deriveSelectedGame(
    selectedGameId: string | null,
    filteredGames: UnifiedGame[],
    unifiedGames: UnifiedGame[],
    showAllDrops: boolean,
): UnifiedGame | null {
    if (!selectedGameId) return null;
    const fromFiltered = filteredGames.find(g => g.id === selectedGameId);
    if (fromFiltered) return fromFiltered;
    const raw = unifiedGames.find(g => g.id === selectedGameId);
    if (!raw) return null;
    if (!showAllDrops) {
        const mineable = raw.active_campaigns.filter(campaignHasMineableDrop);
        if (mineable.length !== raw.active_campaigns.length) {
            return {
                ...raw,
                active_campaigns: mineable,
                total_active_drops: mineable.reduce((n, c) => n + (c.time_based_drops?.length || 0), 0),
            };
        }
    }
    return raw;
}
