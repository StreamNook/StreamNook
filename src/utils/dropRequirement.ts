// Words for drops that need more than one sitting of watch time or a
// subscription. Rust (services/reward_drops.rs) reads Twitch's numbers into
// the drop model; this only turns them into short phrases for every drops
// surface (Drops center, phone, title bar) to share.
import type { TranslateFn } from '../i18n';
import type { DropProgress, TimeBasedDrop } from '../types';

type RequirementFields = Pick<TimeBasedDrop, 'required_minutes_watched' | 'required_subs' | 'required_days' | 'random_of' | 'obtains_container'>;

/** A container that gives one reward from a pool (a Great Ball) is opened, not claimed. */
function isDraw(drop: RequirementFields, progress?: DropProgress | null): boolean {
    return (drop.random_of ?? 0) > 1 || progress?.twitch_progress?.earned?.distribution_type === 'POOL';
}

/**
 * A tier that only gets you a container (subscribe for a Special Great Ball).
 * The ball itself is shown by its unlock tier, so this is how you get it, not
 * a reward of its own: reward and collection lists leave it out. Rust decides
 * (`obtains_container`): a sub tier that draws its own reward (GTAVI's sub
 * emotes and badges) is a reward.
 */
export function obtainsContainer(drop: RequirementFields): boolean {
    return drop.obtains_container === true;
}

export function claimLabel(drop: RequirementFields, t: TranslateFn, progress?: DropProgress | null): string {
    return isDraw(drop, progress) ? t('common-open') : t('drop-requirement-claim');
}

/**
 * "Subscribe or gift a sub", "2 subs or gift subs", "20 min a day · 3 days".
 * Null for a plain watch-time drop, which the minutes already describe.
 */
export function dropRequirementText(drop: RequirementFields, t: TranslateFn): string | null {
    const subs = drop.required_subs ?? 0;
    if (subs > 0) return t('drop-requirement-subs', { count: subs });
    const days = drop.required_days ?? 0;
    if (days > 1 && drop.required_minutes_watched > 0) {
        const perDay = drop.required_minutes_watched / days;
        if (perDay >= 60 && perDay % 60 === 0) {
            return t('drop-requirement-hours-per-day', { hours: perDay / 60, days });
        }
        return t('drop-requirement-minutes-per-day', { minutes: Math.round(perDay), days });
    }
    return null;
}

function windowLeft(iso: string | null | undefined, now: number): { kind: 'none' } | { kind: 'soon' } | { kind: 'hours'; count: number } | { kind: 'minutes'; count: number } {
    if (!iso) return { kind: 'none' };
    const left = new Date(iso).getTime() - now;
    if (!Number.isFinite(left) || left <= 60_000) return { kind: 'soon' };
    const hours = Math.floor(left / 3_600_000);
    if (hours >= 1) return { kind: 'hours', count: hours };
    return { kind: 'minutes', count: Math.ceil(left / 60_000) };
}

export function resetsInLabel(iso: string | null | undefined, t: TranslateFn, now: number = Date.now()): string {
    const w = windowLeft(iso, now);
    if (w.kind === 'none') return '';
    if (w.kind === 'soon') return t('drop-requirement-soon');
    if (w.kind === 'hours') return t('drop-requirement-in-hours', { count: w.count });
    return t('drop-requirement-in-minutes', { count: w.count });
}

/**
 * Twitch's progress on a multi-day or subscription drop as one line:
 * "You got Bulbasaur", "Ready to open", "1 of 2 subs",
 * "Day 2 of 3 · 5/20 min today · resets in 23h". Null when Twitch reported
 * nothing beyond minutes.
 */
export function twitchProgressLine(
    progress: DropProgress | null | undefined,
    drop: RequirementFields,
    t: TranslateFn,
    now: number = Date.now(),
): string | null {
    const tp = progress?.twitch_progress;
    if (!progress || !tp) return null;
    if (progress.is_claimed) {
        return tp.earned ? t('drop-requirement-you-got', { name: tp.earned.name }) : t('drop-requirement-claimed');
    }
    if (tp.ready_to_claim) {
        if (isDraw(drop, progress)) return t('drop-requirement-ready-open');
        return tp.earned
            ? t('drop-requirement-named-ready-claim', { name: tp.earned.name })
            : t('drop-requirement-ready-claim');
    }
    const subs = drop.required_subs ?? 0;
    if (subs > 0) return t('drop-requirement-subs-progress', { done: Math.min(tp.subs_done, subs), count: subs });
    const days = drop.required_days ?? 0;
    if (days > 1 && drop.required_minutes_watched > 0) {
        const perDay = Math.round(drop.required_minutes_watched / days);
        // Twitch counts today in days_done as soon as today's minutes are in
        // ("20/20m (Day 2)" at days_done 2), and the next day opens when this
        // window closes.
        const todayDone = tp.minutes_today >= perDay;
        const day = Math.min(Math.max(todayDone ? tp.days_done : tp.days_done + 1, 1), days);
        const parts = [t('drop-requirement-day-of', { day, total: days })];
        const w = windowLeft(tp.window_expires_at, now);
        if (todayDone) {
            parts.push(t('drop-requirement-done-today'));
            if (w.kind !== 'none' && day < days) {
                parts.push(
                    w.kind === 'soon'
                        ? t('drop-requirement-next-day-soon')
                        : w.kind === 'hours'
                            ? t('drop-requirement-next-day-hours', { count: w.count })
                            : t('drop-requirement-next-day-minutes', { count: w.count }),
                );
            }
        } else {
            parts.push(t('drop-requirement-min-today', { done: tp.minutes_today, total: perDay }));
            if (w.kind !== 'none') {
                parts.push(
                    w.kind === 'soon'
                        ? t('drop-requirement-resets-soon')
                        : w.kind === 'hours'
                            ? t('drop-requirement-resets-hours', { count: w.count })
                            : t('drop-requirement-resets-minutes', { count: w.count }),
                );
            }
        }
        return parts.join(' · ');
    }
    return null;
}

export function dropPercent(progress: DropProgress | null | undefined, drop: RequirementFields): number {
    if (!progress) return 0;
    if (progress.is_claimed || progress.twitch_progress?.ready_to_claim) return 100;
    const subs = drop.required_subs ?? 0;
    if (subs > 0) return Math.min(100, ((progress.twitch_progress?.subs_done ?? 0) / subs) * 100);
    const required = progress.required_minutes_watched || drop.required_minutes_watched;
    if (required <= 0) return 0;
    return Math.min(100, (progress.current_minutes_watched / required) * 100);
}
