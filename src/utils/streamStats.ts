// Stream stat formatters shared by the sidebar hover card, the chat header and
// the Compact View title-bar chips, so all three read the same.

/** 1234567 -> "1.2M", 12300 -> "12.3K", 999 -> "999". */
export function formatViewerCount(count: number): string {
    if (count < 1000) return count.toString();
    // The unit is picked after rounding: 999,999 rounds to "1000.0K", which
    // is "1.0M".
    const thousands = (count / 1000).toFixed(1);
    if (count >= 1000000 || thousands === '1000.0') {
        return (count / 1000000).toFixed(1) + 'M';
    }
    return thousands + 'K';
}

/** formatViewerCount without a zero tenth: 136000 -> "136K", 136400 -> "136.4K". */
export function formatShortCount(count: number): string {
    return formatViewerCount(count).replace(/\.0(?=[KM]$)/, '');
}

/**
 * The start time a chat header's uptime counts from. Rust's channel state
 * (`rustStartedAt`, Twitch only, polled with the viewer count) wins. The
 * stream's own value covers the wait for Rust's first answer, except while a
 * recording plays, where it is the video's date rather than a live start.
 * '' means no uptime is shown.
 */
export function pickLiveStartedAt(
    rustStartedAt: string | null | undefined,
    streamStartedAt: string | null | undefined,
    playingRecording: boolean,
): string {
    return rustStartedAt || (playingRecording ? '' : streamStartedAt) || '';
}

/**
 * How long a stream has been live, for a row that does not tick: "41m",
 * "2h 13m", "3h" on the hour. '' with no usable start (or one in the future).
 */
export function formatLiveFor(startedAt: string | null | undefined, now: number = Date.now()): string {
    if (!startedAt) return '';
    const start = Date.parse(startedAt);
    if (!Number.isFinite(start) || start > now) return '';
    const minutes = Math.floor((now - start) / 60_000);
    if (minutes < 60) return `${Math.max(1, minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/**
 * A ticking stream clock: "H:MM:SS" once past the first hour, "M:SS" before it.
 * Returns '' when there is no usable start time, and clamps a start time in the
 * future to "0:00" rather than counting backwards on a skewed clock.
 * `now` is injectable so the formatter can be tested without the wall clock.
 */
export function formatUptimeClock(
    startedAt: string | null | undefined,
    now: number = Date.now(),
): string {
    if (!startedAt) return '';
    const start = Date.parse(startedAt);
    if (!Number.isFinite(start)) return '';

    const diffMs = now - start;
    if (diffMs <= 0) return '0:00';

    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

    return hours > 0
        ? `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        : `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
