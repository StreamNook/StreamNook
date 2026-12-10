import { useState, useMemo, useCallback, type JSX } from 'react';
import { Package, Gift, Check, Clock, AlertCircle, ChevronDown, ChevronRight, Search, Filter, Sparkles, Ban, Star, Link2 } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import type { InventoryItem, DropProgress, CampaignStatus, CompletedDrop, TimeBasedDrop } from '../../types';
import { Tooltip } from '../ui/Tooltip';
import { Dropdown } from '../ui/Dropdown';
import { Toggle } from '../ui/Toggle';
import { claimLabel, dropRequirementText, twitchProgressLine } from '../../utils/dropRequirement';
import { WATCHED_LINK_TO_CLAIM } from '../../stores/watchDropsStore';

// Helper to check if a drop is collectible (time-based with watch requirement)
// Drops with required_minutes_watched = 0 are event-based, gift-based, or sub-based
function isDropCollectible(drop: TimeBasedDrop): boolean {
    // If is_collectible is explicitly set, use it
    if (typeof drop.is_collectible === 'boolean') {
        return drop.is_collectible;
    }
    
    // Check if required_minutes_watched is set and > 0
    if (drop.required_minutes_watched > 0) {
        return true;
    }
    
    // Check if the drop has progress data with required_minutes
    if (drop.progress && drop.progress.required_minutes_watched > 0) {
        return true;
    }
    
    // Default: not collectible if we can't determine watch time requirement
    return false;
}

// The publisher's "connect account" page for a campaign whose rewards Twitch
// grants only once the game account is linked; none when it is linked, or when
// Twitch names no link (badge campaigns report not connected too).
function connectLink(item: InventoryItem): string | undefined {
    return !item.campaign.is_account_connected && item.campaign.account_link ? item.campaign.account_link : undefined;
}

const CONNECT_FIRST = 'Connect your game account first';

// Opens the link page in the real browser (a publisher-side sign-in, not a
// twitch.tv cookie flow), and asks the Drops page to re-check the link when
// StreamNook has focus again, so Claim lights up with no restart.
function openConnect(url: string) {
    invoke('open_browser_url', { url }).catch(() => {});
    window.dispatchEvent(new CustomEvent('drops-connect-initiated'));
}

function ConnectButton({ url }: { url: string }) {
    return (
        <Tooltip content="Open the account-connection page in your browser, where you're already signed in to Twitch and the game." delay={200} side="top">
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    openConnect(url);
                }}
                className="glass-button flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-accent shrink-0"
            >
                <Link2 size={12} />
                Connect account
            </button>
        </Tooltip>
    );
}

interface DropsInventoryTabProps {
    inventoryItems: InventoryItem[];
    completedDrops: CompletedDrop[];
    progress: DropProgress[];
    onClaimDrop: (dropId: string, dropInstanceId?: string) => void;
    /** The saved auto-claim setting, which the app's own claim loop follows. */
    autoClaim: boolean;
    onAutoClaimChange: (enabled: boolean) => void;
    /** Rust's rewards out of reach for now (`DropsOverview.locked_drops`), by drop id, with what each needs first. */
    lockedDrops: Record<string, string>;
}

type FilterStatus = 'all' | 'claimable' | 'in_progress' | 'claimed' | 'expired';

export default function DropsInventoryTab({
    inventoryItems,
    completedDrops,
    progress,
    onClaimDrop,
    autoClaim,
    onAutoClaimChange,
    lockedDrops,
}: DropsInventoryTabProps) {
    const [expandedGames, setExpandedGames] = useState<Set<string>>(new Set());
    const [showCompletedDrops, setShowCompletedDrops] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');

    // Group inventory items by game
    const gameGroups = useMemo(() => {
        const groups = new Map<string, {
            gameName: string;
            gameId: string;
            boxArtUrl: string;
            items: InventoryItem[];
            totalDrops: number;
            claimedDrops: number;
            claimableDrops: number;
            /** Ready drops that wait on a linked game account. */
            blockedDrops: number;
            /** The first such campaign's connect page, or the first one whose
             *  rewards need a linked game account. */
            connectUrl?: string;
            /** A campaign here grants its rewards only to a linked game account. */
            linkFirst: boolean;
            /** Rust's line for the first such campaign. */
            linkPrompt?: string;
            inProgressDrops: number;
            hasExpired: boolean;
        }>();

        inventoryItems.forEach(item => {
            const gameId = item.campaign.game_id || `game-${item.campaign.game_name}`;
            const gameName = item.campaign.game_name;

            if (!groups.has(gameId)) {
                groups.set(gameId, {
                    gameName,
                    gameId,
                    boxArtUrl: item.campaign.image_url,
                    items: [],
                    totalDrops: 0,
                    claimedDrops: 0,
                    claimableDrops: 0,
                    blockedDrops: 0,
                    linkFirst: false,
                    inProgressDrops: 0,
                    hasExpired: false
                });
            }

            const group = groups.get(gameId)!;
            group.items.push(item);
            group.totalDrops += item.total_drops;
            group.claimedDrops += item.claimed_drops;

            if (item.status === 'Expired') {
                group.hasExpired = true;
            }

            const link = connectLink(item);
            const claimableBefore = group.claimableDrops;
            if (link && item.campaign.needs_link) {
                group.linkFirst = true;
                group.connectUrl ??= link;
                group.linkPrompt ??= item.campaign.link_prompt ?? undefined;
            }

            // Count claimable and in-progress drops
            item.campaign.time_based_drops.forEach(drop => {
                const dropProgress = drop.progress || progress.find(p => p.drop_id === drop.id);

                // Only count collectible (time-based) drops for claimable/in-progress stats
                const collectible = isDropCollectible(drop);
                // Watched, but Twitch grants it only once the game account is
                // linked: nothing to claim yet.
                const waitsOnLink = !!drop.needs_link;

                if (dropProgress?.twitch_progress) {
                    // Twitch says outright when these are earned (subscription
                    // rewards have no minutes to compare).
                    if (dropProgress.is_claimed) {
                        // counted with the claimed drops
                    } else if (dropProgress.twitch_progress.ready_to_claim) {
                        if (!waitsOnLink) group.claimableDrops++;
                    } else {
                        group.inProgressDrops++;
                    }
                } else if (dropProgress && collectible) {
                    const requiredMins = dropProgress.required_minutes_watched || drop.required_minutes_watched;
                    const isComplete = requiredMins > 0 && dropProgress.current_minutes_watched >= requiredMins;
                    if (isComplete && !dropProgress.is_claimed) {
                        if (!waitsOnLink) group.claimableDrops++;
                    } else if (!isComplete && dropProgress.current_minutes_watched > 0) {
                        group.inProgressDrops++;
                    }
                }
            });
            if (link && group.claimableDrops > claimableBefore) {
                group.blockedDrops += group.claimableDrops - claimableBefore;
                group.connectUrl ??= link;
            }
        });

        return Array.from(groups.values()).sort((a, b) => {
            // Sort by claimable first, then by name
            if (a.claimableDrops !== b.claimableDrops) return b.claimableDrops - a.claimableDrops;
            return a.gameName.localeCompare(b.gameName);
        });
    }, [inventoryItems, progress]);

    // Filter games based on search and status filter
    const filteredGroups = useMemo(() => {
        return gameGroups.filter(group => {
            // Search filter
            if (searchTerm) {
                const lowerSearch = searchTerm.toLowerCase();
                const matchesGame = group.gameName.toLowerCase().includes(lowerSearch);
                const matchesCampaign = group.items.some(item =>
                    item.campaign.name.toLowerCase().includes(lowerSearch)
                );
                if (!matchesGame && !matchesCampaign) return false;
            }

            // Status filter
            switch (filterStatus) {
                case 'claimable':
                    return group.claimableDrops > 0;
                case 'in_progress':
                    return group.inProgressDrops > 0;
                case 'claimed':
                    return group.claimedDrops > 0;
                case 'expired':
                    return group.hasExpired;
                default:
                    return true;
            }
        });
    }, [gameGroups, searchTerm, filterStatus]);

    const toggleGameExpanded = (gameId: string) => {
        setExpandedGames(prev => {
            const next = new Set(prev);
            if (next.has(gameId)) {
                next.delete(gameId);
            } else {
                next.add(gameId);
            }
            return next;
        });
    };

    // Get all claimable drops for a game group (only collectible drops)
    const getClaimableDropsForGame = useCallback((group: typeof gameGroups[0]) => {
        const claimableDrops: { dropId: string; dropInstanceId?: string }[] = [];

        group.items.forEach(item => {
            // Twitch keeps these unclaimed until the game account is linked.
            if (connectLink(item)) return;
            item.campaign.time_based_drops.forEach(drop => {
                const dropProgress = drop.progress || progress.find(p => p.drop_id === drop.id);
                // Twitch marks these earned itself, subscription rewards included.
                if (dropProgress?.twitch_progress) {
                    if (dropProgress.twitch_progress.ready_to_claim && !dropProgress.is_claimed) {
                        claimableDrops.push({ dropId: drop.id, dropInstanceId: dropProgress.drop_instance_id });
                    }
                    return;
                }
                // Only include collectible (time-based) drops
                const collectible = isDropCollectible(drop);
                if (!collectible) return;

                if (dropProgress) {
                    const requiredMins = dropProgress.required_minutes_watched || drop.required_minutes_watched;
                    const isComplete = requiredMins > 0 && dropProgress.current_minutes_watched >= requiredMins;
                    if (isComplete && !dropProgress.is_claimed) {
                        claimableDrops.push({
                            dropId: drop.id,
                            dropInstanceId: dropProgress.drop_instance_id
                        });
                    }
                }
            });
        });

        return claimableDrops;
    }, [progress]);

    // Claim all drops for a game (with delay between claims)
    const [claimingGameId, setClaimingGameId] = useState<string | null>(null);

    const handleClaimAllForGame = useCallback(async (gameId: string, _gameName: string) => {
        const group = gameGroups.find(g => g.gameId === gameId);
        if (!group) return;

        const claimableDrops = getClaimableDropsForGame(group);
        if (claimableDrops.length === 0) return;

        setClaimingGameId(gameId);

        // Claim each drop with a small delay to avoid rate limiting
        for (let i = 0; i < claimableDrops.length; i++) {
            const { dropId, dropInstanceId } = claimableDrops[i];
            onClaimDrop(dropId, dropInstanceId);

            // Add 500ms delay between claims (except for last one)
            if (i < claimableDrops.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }

        setClaimingGameId(null);
    }, [gameGroups, getClaimableDropsForGame, onClaimDrop]);

    // Calculate totals
    const totals = useMemo(() => {
        let total = 0;
        let claimed = 0;
        let claimable = 0;
        let inProgress = 0;

        gameGroups.forEach(group => {
            total += group.totalDrops;
            claimed += group.claimedDrops;
            claimable += group.claimableDrops;
            inProgress += group.inProgressDrops;
        });

        return { total, claimed, claimable, inProgress };
    }, [gameGroups]);

    // Transform box art URL to higher resolution
    const getHighResBoxArt = (url: string | undefined): string => {
        if (!url) return 'https://static-cdn.jtvnw.net/ttv-static/404_boxart-144x192.jpg';

        if (url.includes('{width}') && url.includes('{height}')) {
            return url.replace('{width}', '144').replace('{height}', '192');
        }

        const fixedDimensionPattern = /-\d+x\d+\.(jpg|png|jpeg|webp)/i;
        if (fixedDimensionPattern.test(url)) {
            return url.replace(fixedDimensionPattern, '-144x192.$1');
        }

        return url;
    };

    const getStatusBadge = (status: CampaignStatus) => {
        switch (status) {
            case 'Active':
                return (
                    <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-success/20 text-success border border-success/30">
                        Active
                    </span>
                );
            case 'Upcoming':
                return (
                    <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-info/20 text-info border border-info/30">
                        Upcoming
                    </span>
                );
            case 'Expired':
                return (
                    <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-surface text-textMuted border border-borderLight">
                        Expired
                    </span>
                );
        }
    };

    if (inventoryItems.length === 0) {
        return (
            <div className="h-full flex items-center justify-center p-8">
                <div className="text-center glass-panel p-8 max-w-sm">
                    <Package size={48} className="mx-auto text-textSecondary opacity-40 mb-4" />
                    <h3 className="text-lg font-bold text-textPrimary mb-2">No Inventory Items</h3>
                    <p className="text-sm text-textSecondary">
                        Your drops inventory is empty. Start watching streams with drops enabled to earn rewards!
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">
            {/* Header Stats */}
            <div className="px-4 pt-4 pb-3 border-b border-borderSubtle bg-backgroundSecondary/50">
                <div className="grid grid-cols-4 gap-3 mb-4">
                    <div className="glass-panel p-3 text-center">
                        <div className="text-2xl font-bold text-textPrimary">{totals.total}</div>
                        <div className="text-xs text-textSecondary">Total Drops</div>
                    </div>
                    <div className="glass-panel p-3 text-center border-success/20">
                        <div className="text-2xl font-bold text-success">{totals.claimed}</div>
                        <div className="text-xs text-textSecondary">Claimed</div>
                    </div>
                    <div className="glass-panel p-3 text-center border-warning/20">
                        <div className="text-2xl font-bold text-warning">{totals.claimable}</div>
                        <div className="text-xs text-textSecondary">Ready to Claim</div>
                    </div>
                    <div className="glass-panel p-3 text-center border-accent/20">
                        <div className="text-2xl font-bold text-accent">{totals.inProgress}</div>
                        <div className="text-xs text-textSecondary">In Progress</div>
                    </div>
                </div>

                {/* Search and Filter */}
                <div className="flex items-center gap-3">
                    <div className="relative flex-1">
                        <input
                            type="text"
                            placeholder="Search games or campaigns..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-background border border-borderLight rounded-lg pl-9 pr-4 py-2 text-sm focus:border-accent focus:outline-none"
                        />
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textSecondary" />
                    </div>
                    <Dropdown
                        value={filterStatus}
                        onChange={setFilterStatus}
                        ariaLabel="Filter drops"
                        className="py-2"
                        leadingIcon={<Filter size={15} />}
                        options={[
                            { value: 'all', label: 'All Drops' },
                            { value: 'claimable', label: 'Ready to Claim' },
                            { value: 'in_progress', label: 'In Progress' },
                            { value: 'claimed', label: 'Claimed' },
                            { value: 'expired', label: 'Expired Campaigns' },
                        ]}
                    />
                    <span aria-hidden className="h-5 w-px shrink-0 bg-borderSubtle" />
                    <Tooltip
                        content="Claims each drop, and opens each mystery reward, as soon as it's ready. Off, finished drops wait here for you to claim."
                        delay={300}
                        side="bottom"
                    >
                        <label className="flex shrink-0 cursor-pointer items-center gap-2.5 text-[13px] text-textSecondary">
                            Claim automatically
                            <Toggle
                                enabled={autoClaim}
                                onChange={() => onAutoClaimChange(!autoClaim)}
                                ariaLabel="Claim automatically"
                            />
                        </label>
                    </Tooltip>
                </div>
            </div>

            {/* Games List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
                {/* Completed Drops Section */}
                {completedDrops.length > 0 && (
                    <div className="glass-panel border border-success/30 overflow-hidden">
                        <button
                            onClick={() => setShowCompletedDrops(!showCompletedDrops)}
                            className="w-full flex items-center justify-between gap-3 p-3 hover:bg-surface/50 transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-success/20 border border-success/30">
                                    <Check size={20} className="text-success" />
                                </div>
                                <div className="text-left">
                                    <h3 className="font-bold text-textPrimary">Completed Drops</h3>
                                    <p className="text-xs text-textSecondary">
                                        {completedDrops.length} drop{completedDrops.length !== 1 ? 's' : ''} you've earned across all campaigns
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="px-2 py-1 text-xs font-bold rounded-lg bg-success/20 text-success border border-success/30">
                                    {completedDrops.length} total
                                </span>
                                {showCompletedDrops ? (
                                    <ChevronDown size={18} className="text-textSecondary" />
                                ) : (
                                    <ChevronRight size={18} className="text-textSecondary" />
                                )}
                            </div>
                        </button>
                        
                        {showCompletedDrops && (
                            <div className="border-t border-success/20 bg-background/50 p-3">
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                                    {completedDrops.map(drop => (
                                        <Tooltip key={drop.id} content={`${drop.name}${drop.game_name ? ` - ${drop.game_name}` : ''}${drop.total_count > 1 ? ` (x${drop.total_count})` : ''}`} delay={200} side="top">
                                        <div
                                            className="group glass-panel border border-success/20 hover:border-success/40 rounded-lg overflow-hidden transition-all hover:scale-105"
                                        >
                                            {/* Drop Image */}
                                            <div className="relative aspect-square bg-backgroundSecondary">
                                                <img
                                                    src={drop.image_url}
                                                    alt={drop.name}
                                                    className="w-full h-full object-contain"
                                                    loading="lazy"
                                                />
                                                {/* Completed Overlay */}
                                                <div className="absolute inset-0 bg-success/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <div className="w-10 h-10 rounded-full bg-success flex items-center justify-center">
                                                        <Check size={20} className="text-white" />
                                                    </div>
                                                </div>
                                                {/* Count Badge */}
                                                {drop.total_count > 1 && (
                                                    <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-success text-white text-[10px] font-bold shadow-lg">
                                                        x{drop.total_count}
                                                    </div>
                                                )}
                                            </div>
                                            {/* Drop Info */}
                                            <div className="p-2">
                                                <Tooltip content={drop.name} delay={300} side="bottom">
                                                    <span className="text-xs font-medium text-textPrimary truncate block">
                                                        {drop.name}
                                                    </span>
                                                </Tooltip>
                                                {drop.game_name && (
                                                    <p className="text-[10px] text-textSecondary truncate mt-0.5">
                                                        {drop.game_name}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        </Tooltip>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {filteredGroups.length === 0 ? (
                    <div className="text-center py-12">
                        <Package size={32} className="mx-auto text-textSecondary opacity-40 mb-3" />
                        <p className="text-textSecondary text-sm">No items match your filters</p>
                    </div>
                ) : (
                    filteredGroups.map(group => {
                        const isExpanded = expandedGames.has(group.gameId);

                        return (
                            <div key={group.gameId} className="glass-panel border border-borderLight overflow-hidden">
                                {/* Game Header - Clickable. A div (not a button) so
                                    the "Claim All" button can live inside it without
                                    nesting one button in another. */}
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => toggleGameExpanded(group.gameId)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            toggleGameExpanded(group.gameId);
                                        }
                                    }}
                                    className="w-full flex items-center gap-3 p-3 hover:bg-surface/50 transition-colors cursor-pointer"
                                >
                                    {/* Box Art */}
                                    <img
                                        src={getHighResBoxArt(group.boxArtUrl)}
                                        alt={group.gameName}
                                        className="w-12 h-16 rounded-lg object-cover border border-borderLight shadow-md shrink-0"
                                    />

                                    {/* Game Info */}
                                    <div className="flex-1 text-left min-w-0">
                                        <h3 className="font-bold text-textPrimary truncate">
                                            {group.gameName}
                                        </h3>
                                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                                            <span className="text-xs text-textSecondary">
                                                {group.items.length} campaign{group.items.length !== 1 ? 's' : ''}
                                            </span>
                                            <span className="text-xs text-textMuted">•</span>
                                            <span className="text-xs text-textSecondary">
                                                {group.claimedDrops}/{group.totalDrops} drops claimed
                                            </span>
                                            {group.linkFirst && group.linkPrompt && (
                                                <>
                                                    <span className="text-xs text-textMuted">•</span>
                                                    <span className="text-xs text-textSecondary">{group.linkPrompt}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Status Indicators */}
                                    <div className="flex items-center gap-2 shrink-0">
                                        {group.connectUrl && <ConnectButton url={group.connectUrl} />}
                                        {group.claimableDrops > 0 && (
                                            <>
                                                <span className="px-2 py-1 text-xs font-bold rounded-lg bg-warning/20 text-warning border border-warning/30 animate-pulse sn-decor">
                                                    {group.claimableDrops} to claim
                                                </span>
                                                {/* Claim All Button: greyed while every ready drop waits on a linked account */}
                                                <Tooltip
                                                    content={
                                                        group.blockedDrops >= group.claimableDrops
                                                            ? CONNECT_FIRST
                                                            : `Claim all ${group.claimableDrops - group.blockedDrops} drops for ${group.gameName}`
                                                    }
                                                    delay={200}
                                                    side="top"
                                                >
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleClaimAllForGame(group.gameId, group.gameName);
                                                    }}
                                                    disabled={claimingGameId === group.gameId || group.blockedDrops >= group.claimableDrops}
                                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-md shrink-0
                                                        ${group.blockedDrops >= group.claimableDrops
                                                            ? 'bg-success/30 text-white/60 cursor-not-allowed shadow-none'
                                                            : claimingGameId === group.gameId
                                                            ? 'bg-success/50 text-white cursor-wait'
                                                            : 'bg-success hover:bg-success/80 active:bg-success/70 text-white hover:shadow-lg hover:shadow-green-500/20 transform hover:scale-105 active:scale-95'
                                                        }`}
                                                >
                                                    {claimingGameId === group.gameId ? (
                                                        <>
                                                            <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                            <span>Claiming...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Sparkles size={12} />
                                                            <span>Claim All</span>
                                                        </>
                                                    )}
                                                </button>
                                                </Tooltip>
                                            </>
                                        )}
                                        {group.inProgressDrops > 0 && (
                                            <span className="px-2 py-1 text-xs font-medium rounded-lg bg-accent/20 text-accent border border-accent/30">
                                                {group.inProgressDrops} in progress
                                            </span>
                                        )}
                                        {isExpanded ? (
                                            <ChevronDown size={18} className="text-textSecondary" />
                                        ) : (
                                            <ChevronRight size={18} className="text-textSecondary" />
                                        )}
                                    </div>
                                </div>

                                {/* Expanded Content */}
                                {isExpanded && (
                                    <div className="border-t border-borderSubtle bg-background/50 p-3 space-y-4">
                                        {group.items.map(item => (
                                            <CampaignSection
                                                key={item.campaign.id}
                                                item={item}
                                                progress={progress}
                                                onClaimDrop={onClaimDrop}
                                                getStatusBadge={getStatusBadge}
                                                lockedDrops={lockedDrops}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}

interface CampaignSectionProps {
    item: InventoryItem;
    progress: DropProgress[];
    onClaimDrop: (dropId: string, dropInstanceId?: string) => void;
    getStatusBadge: (status: CampaignStatus) => JSX.Element;
    lockedDrops: Record<string, string>;
}

function CampaignSection({ item, progress, onClaimDrop, getStatusBadge, lockedDrops }: CampaignSectionProps) {
    const campaign = item.campaign;
    // Out-of-reach rewards sit after everything still earnable.
    const drops = [...campaign.time_based_drops].sort(
        (a, b) => Number(a.id in lockedDrops) - Number(b.id in lockedDrops),
    );
    const isExpired = item.status === 'Expired';
    const link = connectLink(item);
    const linkFirst = !!link && !!campaign.needs_link;

    // Format dates
    const formatDate = (dateString: string | Date) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    return (
        <div className={`rounded-lg border ${isExpired ? 'border-borderSubtle bg-surface/20' : 'border-borderLight bg-surface/30'} p-3`}>
            {/* Campaign Header */}
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 min-w-0">
                    <h4 className="font-semibold text-sm text-textPrimary truncate">
                        {campaign.name}
                    </h4>
                    {getStatusBadge(item.status)}
                    {link && !linkFirst && <ConnectButton url={link} />}
                </div>
                <div className="flex items-center gap-2 text-xs text-textMuted shrink-0">
                    <Clock size={12} />
                    <span>{formatDate(campaign.start_at)} - {formatDate(campaign.end_at)}</span>
                </div>
            </div>

            {link && linkFirst && (
                <div className="flex items-center justify-between gap-3 mb-3">
                    <span className="text-xs text-textSecondary">{campaign.link_prompt}</span>
                    <ConnectButton url={link} />
                </div>
            )}

            {/* Campaign Progress */}
            <div className="mb-3">
                <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-textSecondary">Campaign Progress</span>
                    <span className="text-textMuted font-mono">
                        {item.claimed_drops}/{item.total_drops} drops
                    </span>
                </div>
                <div className="h-1.5 w-full bg-background rounded-full overflow-hidden border border-borderLight">
                    <div
                        className={`h-full rounded-full transition-all ${isExpired ? 'bg-textMuted' : 'bg-success'}`}
                        style={{ width: `${item.progress_percentage}%` }}
                    />
                </div>
            </div>

            {/* Drops Grid */}
            <div className="space-y-2">
                {drops.map(drop => {
                    const dropProgress = drop.progress || progress.find(p => p.drop_id === drop.id);
                    const currentMinutes = dropProgress?.current_minutes_watched || 0;
                    const requiredMinutes = dropProgress?.required_minutes_watched || drop.required_minutes_watched;
                    
                    // Check if this drop is collectible (time-based with watch requirement)
                    const collectible = isDropCollectible(drop);
                    
                    // For time-based drops: complete when watched >= required
                    // For non-time-based drops: never consider them "complete" via watching
                    const isComplete = collectible && requiredMinutes > 0 && currentMinutes >= requiredMinutes;
                    const isClaimed = dropProgress?.is_claimed || false;
                    // Out of reach (an earlier form not held, or Twitch holding it
                    // behind the other rewards): dimmed, what it needs, no bar.
                    const lockedWords = isClaimed ? undefined : lockedDrops[drop.id];

                    // Twitch's own detail for multi-day and subscription drops.
                    const twitch = dropProgress?.twitch_progress;
                    const twitchLine = twitchProgressLine(dropProgress, drop);
                    const requirement = dropRequirementText(drop);

                    // Only claimable if: collectible, complete, and not already claimed
                    // (or, for drops Twitch reports in detail, when it says so).
                    const isClaimable = !lockedWords && (twitch ? twitch.ready_to_claim && !isClaimed : isComplete && !isClaimed && collectible);
                    // Watched, but Twitch grants it only once the game account
                    // is linked: never drawn as ready.
                    const watchedNeedsLink = isClaimable && !!drop.needs_link;
                    const readyLook = isClaimable && !watchedNeedsLink;
                    const progressPercent = requiredMinutes > 0 ? (currentMinutes / requiredMinutes) * 100 : 0;

                    // What it turned into once Twitch says; an unopened draw's
                    // first reward is its container.
                    const benefit = twitch?.earned ?? drop.next_reward ?? drop.benefit_edges[0];

                    return (
                        <div
                            key={drop.id}
                            className={`flex items-center gap-3 p-2 rounded-lg transition-all ${isClaimed
                                ? 'bg-success/10 border border-success/20'
                                : readyLook
                                    ? 'bg-warning/10 border border-warning/30'
                                    : !collectible
                                        ? 'bg-highlight-purple/5 border border-highlight-purple/20'
                                        : 'bg-background/50 border border-borderLight'
                                }`}
                        >
                            {/* Benefit Image */}
                            <div className="relative w-10 h-10 rounded-lg shrink-0 overflow-hidden bg-backgroundSecondary border border-borderLight">
                                {benefit?.image_url ? (
                                    <img
                                        src={benefit.image_url}
                                        alt={benefit.name}
                                        className={`w-full h-full object-contain ${isClaimed ? 'opacity-60' : lockedWords ? 'opacity-40 grayscale' : ''}`}
                                        loading="lazy"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                        <Gift size={16} className="text-textSecondary" />
                                    </div>
                                )}
                                {isClaimed && (
                                    <div className="absolute inset-0 bg-success/40 flex items-center justify-center">
                                        <Check size={14} className="text-white" />
                                    </div>
                                )}
                                {readyLook && (
                                    <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-warning flex items-center justify-center shadow-lg animate-pulse sn-decor">
                                        <span className="text-[8px] font-bold text-black">!</span>
                                    </div>
                                )}
                                {/* Special indicator for non-collectible drops */}
                                {!collectible && !isClaimed && !lockedWords && (
                                    <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-highlight-purple flex items-center justify-center shadow-lg">
                                        <Star size={8} className="text-white" />
                                    </div>
                                )}
                            </div>

                            {/* Drop Info */}
                            <div className="flex-1 min-w-0">
                                <Tooltip content={benefit?.name || drop.name} delay={300} side="top">
                                    <span className={`text-xs font-medium truncate block ${lockedWords ? 'text-textSecondary' : 'text-textPrimary'}`}>
                                        {benefit?.name || drop.name}
                                    </span>
                                </Tooltip>
                                <div className="flex items-center gap-2 mt-0.5">
                                    {lockedWords ? (
                                        <span className="text-[10px] text-textMuted truncate">{lockedWords}</span>
                                    ) : watchedNeedsLink ? (
                                        // Twitch's minutes stay, with what it still waits on.
                                        <>
                                            <div className="flex-1 h-1 bg-background rounded-full overflow-hidden border border-borderLight max-w-[100px]">
                                                <div
                                                    className="h-full bg-accent/60 rounded-full"
                                                    style={{ width: `${Math.min(progressPercent, 100)}%` }}
                                                />
                                            </div>
                                            <span className="text-[10px] text-textSecondary font-medium">{WATCHED_LINK_TO_CLAIM}</span>
                                        </>
                                    ) : twitchLine ? (
                                        <span className={`text-[10px] truncate ${isClaimed ? 'text-success font-medium' : readyLook ? 'text-warning font-semibold' : 'text-textMuted'}`}>
                                            {twitchLine}
                                        </span>
                                    ) : isClaimed ? (
                                        <span className="text-[10px] text-success font-medium">Claimed</span>
                                    ) : isClaimable && link ? (
                                        <span className="text-[10px] text-textSecondary font-medium">Ready once your game account is connected</span>
                                    ) : isClaimable ? (
                                        <span className="text-[10px] text-warning font-semibold animate-pulse sn-decor">Ready to claim!</span>
                                    ) : !collectible ? (
                                        // Non-collectible drop: show what's required
                                        <span className="text-[10px] text-highlight-purple font-medium flex items-center gap-1">
                                            <Ban size={10} />
                                            {requirement ?? 'Requires gift/sub or special action'}
                                        </span>
                                    ) : (
                                        // Normal time-based drop progress
                                        <>
                                            <div className="flex-1 h-1 bg-background rounded-full overflow-hidden border border-borderLight max-w-[100px]">
                                                <div
                                                    className="h-full bg-accent/60 rounded-full"
                                                    style={{ width: `${Math.min(progressPercent, 100)}%` }}
                                                />
                                            </div>
                                            <span className="text-[10px] text-textMuted font-mono">
                                                {Math.round(currentMinutes)}/{requiredMinutes}m
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Claim Button - only for collectible drops that are complete */}
                            {watchedNeedsLink ? null : isClaimable && link ? (
                                // Twitch keeps it unclaimed until the game account is linked.
                                <Tooltip content={CONNECT_FIRST} delay={200} side="top">
                                    <button
                                        type="button"
                                        disabled
                                        className="px-3 py-1.5 bg-success/30 text-white/60 text-xs font-bold rounded-lg shrink-0 cursor-not-allowed"
                                    >
                                        {claimLabel(drop, dropProgress)}
                                    </button>
                                </Tooltip>
                            ) : isClaimable ? (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onClaimDrop(drop.id, dropProgress?.drop_instance_id);
                                    }}
                                    className="px-3 py-1.5 bg-success hover:bg-success/80 text-white text-xs font-bold rounded-lg transition-all shadow-lg animate-pulse sn-decor shrink-0"
                                >
                                    {claimLabel(drop, dropProgress)}
                                </button>
                            ) : null}

                            {/* Event/Special Badge for non-collectible drops */}
                            {!collectible && !isClaimed && !isClaimable && !lockedWords && (
                                <span className="px-2 py-1 text-[9px] font-semibold rounded bg-highlight-purple/20 text-highlight-purple border border-highlight-purple/30 shrink-0 whitespace-nowrap">
                                    {(drop.required_subs ?? 0) > 0 ? 'Subscribe' : 'Event Only'}
                                </span>
                            )}

                            {/* Expired Warning for Claimable */}
                            {isExpired && readyLook && (
                                <Tooltip content="Campaign expired - claim before it's gone!" delay={200} side="top">
                                    <div className="flex items-center gap-1 text-highlight-orange">
                                        <AlertCircle size={14} />
                                    </div>
                                </Tooltip>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
