import { useRef, useLayoutEffect, useState } from 'react';
import { Check, Clock, Package, Square, Heart, DollarSign } from 'lucide-react';
import type { UnifiedGame, DropProgress, DropProgressStatus } from '../../types';
import { Tooltip } from '../ui/Tooltip';
import { deriveDropProgressDisplay } from '../../utils/dropProgressDisplay';
import { useAppStore } from '../../stores/AppStore';
import { CardChip } from '../ui/CardChip';
import { useT } from '../../i18n';

interface GameCardProps {
    game: UnifiedGame;
    allGames: UnifiedGame[];
    progress: DropProgress[];
    dropProgress: DropProgressStatus | null;
    isSelected: boolean;
    isFavorite: boolean;
    onClick: () => void;
    onStopAutomation?: () => void;
    onToggleFavorite?: (gameName: string) => void;
}

function formatTimeRemaining(minutes: number): string {
    if (minutes <= 0) return '0m';
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    if (hours > 0) {
        return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
    return `${mins}m`;
}

interface DropReward {
    benefitImage: string;
    benefitName: string;
    gameName: string;
}

/** A list every card reads is indexed once, when one first needs it. */
function indexOnce<K extends object, V>(build: (list: K) => V): (list: K) => V {
    const built = new WeakMap<K, V>();
    return (list) => {
        let index = built.get(list);
        if (index === undefined) {
            index = build(list);
            built.set(list, index);
        }
        return index;
    };
}

const dropRewardsOf = indexOnce((games: UnifiedGame[]) => {
    const rewards = new Map<string, DropReward>();
    for (const game of games) {
        const campaigns = [...game.active_campaigns, ...game.inventory_items.map((item) => item.campaign)];
        for (const campaign of campaigns) {
            for (const drop of campaign.time_based_drops) {
                rewards.set(drop.id, {
                    benefitImage: drop.benefit_edges?.[0]?.image_url || '',
                    benefitName: drop.benefit_edges?.[0]?.name || drop.name,
                    gameName: game.name,
                });
            }
        }
    }
    return rewards;
});

const progressByDrop = indexOnce((progress: DropProgress[]) => {
    const byDrop = new Map<string, DropProgress>();
    for (const p of progress) if (!byDrop.has(p.drop_id)) byDrop.set(p.drop_id, p);
    return byDrop;
});

const BOX_ART_SIZE = '600x800';

/** Twitch's box art at the size a card draws. A larger picture costs four times the memory on
 *  every card. GQL links carry fixed dimensions, Helix links carry placeholders. */
export function cardBoxArt(url: string | undefined): string {
    if (!url) return `https://static-cdn.jtvnw.net/ttv-static/404_boxart-${BOX_ART_SIZE}.jpg`;
    return url
        .replace('{width}x{height}', BOX_ART_SIZE)
        .replace(/-\d+x\d+\.(jpg|png|jpeg|webp)/i, `-${BOX_ART_SIZE}.$1`);
}

const TITLE_PX = 14;
const TITLE_MIN_PX = 9;

/** The largest half-pixel size at which a title measured at full size fits its box. */
export function fittedTitleSize(boxWidth: number, textWidth: number): number {
    if (textWidth <= boxWidth || textWidth === 0) return TITLE_PX;
    return Math.max(TITLE_MIN_PX, Math.floor((TITLE_PX * boxWidth * 2) / textWidth) / 2);
}

export default function GameCard({
    game,
    allGames,
    progress,
    dropProgress,
    isSelected,
    isFavorite,
    onClick,
    onStopAutomation,
    onToggleFavorite
}: GameCardProps) {
    const t = useT();
    // Stop only applies when a provider is driving; native watch-to-earn stops
    // by not watching.
    const externalDropsProvider = useAppStore((s) => s.externalDropsProvider);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [fontSize, setFontSize] = useState(14);

    const isDropProgressing = dropProgress?.active && (
        game.active ||
        dropProgress.current_drop?.game_name?.toLowerCase() === game.name?.toLowerCase() ||
        dropProgress.current_channel?.game_name?.toLowerCase() === game.name?.toLowerCase()
    );

    // Derive the automation drop to display through the shared rule so this card,
    // the title-bar badge, and the detail panel never disagree: the backend
    // picks WHICH drop (current_drop), but the minutes always come from the
    // freshest live progress[] value rather than current_drop's slower-moving
    // copy. Image/name still resolve through the global drop map when the live
    // data doesn't carry them (live value -> campaign metadata -> generic).
    const bestDrop = (() => {
        if (!isDropProgressing) return null;
        const display = deriveDropProgressDisplay(dropProgress, progress);
        if (!display) return null;
        const metadata = dropRewardsOf(allGames).get(display.dropId);
        return {
            dropId: display.dropId,
            current: display.currentMinutes,
            required: display.requiredMinutes,
            benefitImage: display.dropImage || metadata?.benefitImage || '',
            benefitName: display.dropName || metadata?.benefitName || t('game-card-drop'),
        };
    })();

    const collectProgress = isDropProgressing && bestDrop
        ? {
            current: bestDrop.current,
            required: bestDrop.required,
        }
        : null;

    const collectDropBenefitImage = bestDrop?.benefitImage;
    const collectDropBenefitName = bestDrop?.benefitName || dropProgress?.current_drop?.drop_name || t('game-card-drop');

    const boxArtUrl = cardBoxArt(game.box_art_url);

    // IMPORTANT: Prefer per-drop embedded progress (drop.progress) because it comes directly
    // from the CampaignDetails GQL `timeBasedDrops.self` and is accurate even when the
    // separate `progress[]` array hasn't been populated yet.
    let claimableCount = 0;
    let inProgressCount = 0;
    let totalMinutesWatched = 0;
    let totalMinutesRequired = 0;

    const getProgressForDrop = (dropId: string, embedded?: DropProgress) => {
        return progressByDrop(progress).get(dropId) || embedded || null;
    };

    game.active_campaigns.forEach(campaign => {
        campaign.time_based_drops.forEach(drop => {
            const prog = getProgressForDrop(drop.id, drop.progress);
            if (!prog) return;

            const required = prog.required_minutes_watched || drop.required_minutes_watched || 0;
            const current = prog.is_claimed ? required : (prog.current_minutes_watched || 0);

            if (required > 0) {
                totalMinutesRequired += required;
                totalMinutesWatched += Math.min(current, required);
            }

            if (!prog.is_claimed && !drop.needs_link && required > 0 && current >= required) {
                claimableCount++;
            } else if (!prog.is_claimed && current > 0 && required > 0 && current < required) {
                inProgressCount++;
            }
        });
    });

    const progressPercent = collectProgress
        ? Math.min(100, Math.round((collectProgress.current / collectProgress.required) * 100))
        : totalMinutesRequired > 0
            ? Math.min(100, Math.round((totalMinutesWatched / totalMinutesRequired) * 100))
            : 0;

    const timeRemaining = collectProgress
        ? Math.max(0, collectProgress.required - collectProgress.current)
        : 0;

    let timeBasedDropCount = 0;
    let paidDropCount = 0;
    let earnableCampaignCount = 0;
    game.active_campaigns.forEach(campaign => {
        let campaignHasEarnable = false;
        campaign.time_based_drops.forEach(drop => {
            if (drop.obtains_container) return;
            const prog = getProgressForDrop(drop.id, drop.progress);
            const required = drop.required_minutes_watched || 0;
            const requiredSubs = drop.required_subs ?? 0;
            const hasProgress = Boolean(
                prog && (prog.is_claimed || prog.current_minutes_watched > 0 || prog.twitch_progress),
            );
            if (required > 0) {
                timeBasedDropCount++;
                campaignHasEarnable = true;
            } else if (requiredSubs > 0) {
                paidDropCount++;
                campaignHasEarnable = true;
            } else if (hasProgress) {
                campaignHasEarnable = true;
            }
        });
        if (campaignHasEarnable) earnableCampaignCount++;
    });
    const totalActiveDrops = timeBasedDropCount + paidDropCount;
    const eventOnlyCampaignCount = earnableCampaignCount === 0 ? game.active_campaigns.length : 0;

    // Measures the title's own (flex) box, which already excludes the favorite
    // heart beside it, so the name only shrinks when it genuinely overflows.
    useLayoutEffect(() => {
        const titleEl = titleRef.current;
        if (!titleEl) return;
        const full = `${TITLE_PX}px`;
        if (titleEl.style.fontSize !== full) titleEl.style.fontSize = full;
        const size = fittedTitleSize(titleEl.clientWidth, titleEl.scrollWidth);
        if (size !== TITLE_PX) titleEl.style.fontSize = `${size}px`;
        setFontSize(size);
    }, [game.name]);

    return (
        <div
            onClick={onClick}
            className={`glass-panel cursor-pointer hover:bg-glass-hover transition-all duration-200 group overflow-hidden relative
                ${isSelected ? 'ring-2 ring-accent' : 'hover:ring-1 hover:ring-accent/40'}
                ${isDropProgressing ? 'ring-2 ring-accent-neon automation-shimmer-overlay' : ''}
            `}
        >
            <div className="relative overflow-hidden">
                <img
                    src={boxArtUrl}
                    alt={game.name}
                    className="w-full aspect-[3/4] object-cover group-hover:scale-105 transition-transform duration-200"
                    loading="lazy"
                />

                <div className="absolute top-2 left-2 z-10 flex flex-col gap-1.5">
                    {claimableCount > 0 && (
                        <CardChip kind="ready" size="lg">
                            <Check size={14} className="text-white" />
                            <span className="text-white">{t('game-card-ready', { count: claimableCount })}</span>
                        </CardChip>
                    )}
                    {/* Done badge — every drop for this game is already earned. Marks
                        the card so it's not re-opened expecting something to collect.
                        Suppressed while anything is claimable or actively collecting. */}
                    {game.all_drops_claimed && claimableCount === 0 && !isDropProgressing && (
                        <CardChip kind="done" size="lg">
                            <Check size={14} className="text-success" />
                            <span className="text-success">{t('game-card-done')}</span>
                        </CardChip>
                    )}
                </div>

                {game.inventory_items.length > 0 && (
                    <div className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full glass-panel flex items-center justify-center border border-highlight-purple/40 bg-highlight-purple/30">
                        <Package size={14} className="text-white" />
                    </div>
                )}

            </div>

            <div className="p-2" ref={containerRef}>
                <div className="flex items-center gap-1.5">
                    <Tooltip content={game.name} delay={400} side="bottom">
                        <h3
                            ref={titleRef}
                            className="flex-1 min-w-0 text-textPrimary font-medium whitespace-nowrap overflow-hidden group-hover:text-accent transition-colors"
                            style={{ fontSize: `${fontSize}px` }}
                        >
                            {game.name}
                        </h3>
                    </Tooltip>

                    {/* Favorite heart - liquid-glass style (matches Home stream cards).
                        Hover-reveal when not favorited, persistent pink once favorited. */}
                    <Tooltip content={isFavorite ? t('game-card-unfavorite') : t('game-card-favorite')} delay={200} side="top">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                if (onToggleFavorite) onToggleFavorite(game.name);
                            }}
                            className="shrink-0 p-0.5 flex items-center justify-center bg-transparent transition-transform duration-300 hover:scale-110 active:scale-95"
                        >
                            <Heart
                                size={16}
                                fill={isFavorite ? 'url(#drops-glass-heart-fill)' : 'none'}
                                stroke={isFavorite ? 'url(#drops-glass-heart-stroke)' : 'currentColor'}
                                strokeWidth={isFavorite ? 1.5 : 2}
                                className={`transition-all duration-300 ${isFavorite ? 'drop-shadow-[0_2px_6px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]' : 'text-textSecondary opacity-0 group-hover:opacity-100 hover:text-textPrimary'}`}
                            />
                        </button>
                    </Tooltip>
                </div>

                {isDropProgressing ? (
                    <div className="mt-1.5 space-y-1.5">
                        <div className="flex items-center gap-2">
                            {collectDropBenefitImage && (
                                <img
                                    src={collectDropBenefitImage}
                                    alt={collectDropBenefitName}
                                    className="w-8 h-8 rounded object-cover border border-accent-neon/60 shrink-0"
                                />
                            )}
                            <div className="flex-1 min-w-0 space-y-1">
                                <Tooltip content={collectDropBenefitName} delay={300} side="top">
                                    <p className="text-[10px] text-accent-neon truncate w-fit max-w-full">
                                        {collectDropBenefitName}
                                    </p>
                                </Tooltip>
                                <div className="flex items-center gap-1.5">
                                    <div className="flex-1 h-1.5 bg-black/30 rounded-full overflow-hidden">
                                        <div
                                            className="h-full automation-progress-bar rounded-full transition-all duration-500"
                                            style={{ width: `${progressPercent}%` }}
                                        />
                                    </div>
                                    {/* Stop button — only when a provider is driving. */}
                                    {externalDropsProvider && (
                                    <Tooltip content={t('common-stop')} delay={200} side="top">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (onStopAutomation) onStopAutomation();
                                            }}
                                            className="w-5 h-5 flex items-center justify-center rounded bg-error/20 hover:bg-error/40 border border-transparent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-error)_40%,transparent)] transition-all shrink-0"
                                        >
                                            <Square size={10} className="text-error" fill="currentColor" />
                                        </button>
                                    </Tooltip>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px]">
                            <span className="text-accent-neon font-semibold">
                                {progressPercent}%
                            </span>
                            <span className="flex items-center gap-0.5 text-accent-neon">
                                <Clock size={9} />
                                {t('game-card-time-left', { time: formatTimeRemaining(timeRemaining) })}
                            </span>
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center justify-between mt-0.5">
                        {game.all_drops_claimed ? (
                            /* Fully earned — show the finished state instead of the
                               (now misleading) live campaign/drop counts. */
                            <span className="flex items-center gap-1 text-success text-xs font-medium min-w-0">
                                <Check size={12} className="shrink-0" />
                                {t('game-card-all-collected')}
                            </span>
                        ) : (
                        <div className="flex items-center gap-2 text-textSecondary text-xs min-w-0">
                            {earnableCampaignCount > 0 && (
                                <span className="text-[color-mix(in_srgb,var(--color-accent)_75%,white)]">
                                    {t('game-card-campaigns', { count: earnableCampaignCount })}
                                </span>
                            )}
                            {eventOnlyCampaignCount > 0 && (
                                <span className="text-textMuted">
                                    {t('game-card-events', { count: eventOnlyCampaignCount })}
                                </span>
                            )}

                            {totalActiveDrops > 0 && earnableCampaignCount > 0 && (
                                <span className="text-textMuted">•</span>
                            )}
                            {totalActiveDrops > 0 && (
                                <span>{t('game-card-drops', { count: totalActiveDrops })}</span>
                            )}

                            {inProgressCount > 0 && (
                                <Tooltip content={t('game-card-in-progress-tip')} delay={200} side="bottom">
                                    <span className="flex items-center gap-0.5 text-warning">
                                        <Clock size={10} />
                                        {inProgressCount}
                                    </span>
                                </Tooltip>
                            )}

                            {inProgressCount === 0 && timeBasedDropCount > 0 && (
                                <Tooltip content={t('game-card-time-based-tip', { count: timeBasedDropCount })} delay={200} side="bottom">
                                    <span className="flex items-center gap-0.5 text-info">
                                        <Clock size={10} />
                                        {timeBasedDropCount}
                                    </span>
                                </Tooltip>
                            )}

                            {paidDropCount > 0 && (
                                <Tooltip content={t('game-card-paid-tip', { count: paidDropCount })} delay={200} side="bottom">
                                    <span className="flex items-center gap-0.5 text-success">
                                        <DollarSign size={10} />
                                        {paidDropCount}
                                    </span>
                                </Tooltip>
                            )}

                            {game.total_claimed > 0 && !totalActiveDrops && (
                                <span className="text-highlight-purple">
                                    {t('game-card-collected', { count: game.total_claimed })}
                                </span>
                            )}
                        </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
