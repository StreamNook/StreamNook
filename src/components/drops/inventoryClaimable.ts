import type { DropProgress, InventoryItem, TimeBasedDrop } from '../../types';

export function isDropCollectible(drop: TimeBasedDrop): boolean {
    if (typeof drop.is_collectible === 'boolean') {
        return drop.is_collectible;
    }
    if (drop.required_minutes_watched > 0) {
        return true;
    }
    if (drop.progress && drop.progress.required_minutes_watched > 0) {
        return true;
    }
    return false;
}

export function collectClaimableDrops(
    items: InventoryItem[],
    progress: DropProgress[],
    lockedDrops: Record<string, string>,
): { dropId: string; dropInstanceId?: string }[] {
    const claimableDrops: { dropId: string; dropInstanceId?: string }[] = [];

    items.forEach(item => {
        item.campaign.time_based_drops.forEach(drop => {
            if (drop.needs_link || lockedDrops[drop.id]) return;
            const dropProgress = drop.progress || progress.find(p => p.drop_id === drop.id);
            if (dropProgress?.twitch_progress) {
                if (dropProgress.twitch_progress.ready_to_claim && !dropProgress.is_claimed) {
                    claimableDrops.push({ dropId: drop.id, dropInstanceId: dropProgress.drop_instance_id });
                }
                return;
            }
            const collectible = isDropCollectible(drop);
            if (!collectible) return;

            if (dropProgress) {
                const requiredMins = dropProgress.required_minutes_watched || drop.required_minutes_watched;
                const isComplete = requiredMins > 0 && dropProgress.current_minutes_watched >= requiredMins;
                if (isComplete && !dropProgress.is_claimed) {
                    claimableDrops.push({
                        dropId: drop.id,
                        dropInstanceId: dropProgress.drop_instance_id,
                    });
                }
            }
        });
    });

    return claimableDrops;
}
