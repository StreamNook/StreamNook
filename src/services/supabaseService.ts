import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { invoke } from '@tauri-apps/api/core';

import { Logger } from '../utils/logger';
import type { Atmosphere } from './atmospheres';
import { VISIBILITY_CATALOG } from './profileVisibility';
import { DEV_ATMOSPHERES } from './devAtmospheres';
import {
    requestStreamnookArt,
    streamnookArtUrlsIn,
    subscribeStreamnookArt,
    withStreamnookArtCopies,
} from './streamnookArt';
import { DEV_COSMETICS, isDevCosmetic, readDevActiveCosmetic, writeDevActiveCosmetic } from './devCosmetics';
import type { ActiveEquipment, AssetManifest, CosmeticSlot } from './cosmetics/types';
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const isConfigured = supabaseUrl && supabaseAnonKey &&
    supabaseUrl !== 'your_supabase_url_here' &&
    supabaseAnonKey !== 'your_supabase_anon_key_here';

let supabase: SupabaseClient | null = null;

if (isConfigured) {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    Logger.debug('[Supabase] Client initialized');
} else {
    Logger.warn('[Supabase] Not configured - analytics features disabled. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env');
}

let presenceChannel: RealtimeChannel | null = null;
let currentPresenceKey: string | null = null;
let currentPresencePayload: PresenceState | null = null;
let presenceReady = false;

const onlineCountSubscribers = new Set<(snapshot: OnlinePresenceSnapshot) => void>();

interface PresenceState {
    online_at: string;
    user_id?: string;
    display_name?: string;
    app_version?: string;
    /** 'android', 'ios' or 'desktop'. */
    platform?: string;
}

export interface OnlinePresenceSnapshot {
    authedUserIds: Set<string>;
    anonKeyCount: number;
    totalUnique: number;
    byUserId: Map<string, { display_name?: string; app_version?: string; platform?: string; online_at: string }>;
}

const emptySnapshot = (): OnlinePresenceSnapshot => ({
    authedUserIds: new Set(),
    anonKeyCount: 0,
    totalUnique: 0,
    byUserId: new Map(),
});

const computeSnapshot = (): OnlinePresenceSnapshot => {
    if (!presenceChannel) return emptySnapshot();
    const state = presenceChannel.presenceState<PresenceState>();
    const authedUserIds = new Set<string>();
    const byUserId = new Map<string, { display_name?: string; app_version?: string; platform?: string; online_at: string }>();
    let anonKeyCount = 0;

    for (const key of Object.keys(state)) {
        const presences = state[key];
        if (!Array.isArray(presences) || presences.length === 0) continue;
        // Pick the freshest payload for this key (Supabase usually returns one
        // per key, but be defensive against multi-tab same-key edge cases).
        const fresh = presences.reduce((a, b) =>
            new Date(b.online_at).getTime() > new Date(a.online_at).getTime() ? b : a
        );
        if (fresh.user_id) {
            if (!authedUserIds.has(fresh.user_id)) {
                authedUserIds.add(fresh.user_id);
                byUserId.set(fresh.user_id, {
                    display_name: fresh.display_name,
                    app_version: fresh.app_version,
                    platform: fresh.platform,
                    online_at: fresh.online_at,
                });
            } else {
                const existing = byUserId.get(fresh.user_id);
                if (!existing || new Date(fresh.online_at).getTime() > new Date(existing.online_at).getTime()) {
                    byUserId.set(fresh.user_id, {
                        display_name: fresh.display_name,
                        app_version: fresh.app_version,
                        platform: fresh.platform,
                        online_at: fresh.online_at,
                    });
                }
            }
        } else {
            anonKeyCount++;
        }
    }

    return {
        authedUserIds,
        anonKeyCount,
        totalUnique: authedUserIds.size + anonKeyCount,
        byUserId,
    };
};

const notifyOnlineSubscribers = () => {
    if (onlineCountSubscribers.size === 0) return;
    const snap = computeSnapshot();
    for (const cb of onlineCountSubscribers) {
        try { cb(snap); } catch (e) { Logger.error('[Supabase] Online subscriber error:', e); }
    }
};

export const getSupabaseClient = (): SupabaseClient | null => supabase;

export const isSupabaseConfigured = (): boolean => !!isConfigured;

/**
 * Build a stable presence key. Authenticated users key by `user:<id>` so
 * reconnects land in the same presence slot instead of inflating the count.
 * Anonymous sessions get a random key so unrelated tabs/installs stay distinct.
 */
const buildPresenceKey = (userId?: string): string => {
    if (userId) return `user:${userId}`;
    return `anon:${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
};

const buildPayload = (userId?: string, displayName?: string, appVersion?: string): PresenceState => ({
    online_at: new Date().toISOString(),
    ...(userId && { user_id: userId }),
    ...(displayName && { display_name: displayName }),
    ...(appVersion && { app_version: appVersion }),
    // The persisted row and `record_client` are written by Rust
    // (services/member_signin.rs), which names the client from its build target
    // with the same three values, so presence and the row agree.
    platform: clientPlatform(),
});

const attachPresenceListeners = (channel: RealtimeChannel) => {
    channel
        .on('presence', { event: 'sync' }, () => {
            presenceReady = true;
            notifyOnlineSubscribers();
        })
        .on('presence', { event: 'join' }, () => {
            notifyOnlineSubscribers();
        })
        .on('presence', { event: 'leave' }, () => {
            notifyOnlineSubscribers();
        });
};

export const trackPresence = async (
    userId?: string,
    displayName?: string,
    appVersion?: string
): Promise<(() => void) | null> => {
    if (!supabase) {
        Logger.debug('[Supabase] Skipping presence tracking - not configured');
        return null;
    }
    lastPresenceArgs = [userId, displayName, appVersion];
    presenceSuspended = false;

    try {
        const nextKey = buildPresenceKey(userId);

        if (presenceChannel && currentPresenceKey === nextKey) {
            currentPresencePayload = buildPayload(userId, displayName, appVersion);
            await presenceChannel.track(currentPresencePayload);
            return () => disposePresence();
        }

        if (presenceChannel) {
            try { await presenceChannel.untrack(); } catch { /* best effort */ }
            try { await presenceChannel.unsubscribe(); } catch { /* best effort */ }
            presenceChannel = null;
            presenceReady = false;
        }

        currentPresenceKey = nextKey;
        currentPresencePayload = buildPayload(userId, displayName, appVersion);

        presenceChannel = supabase.channel('global-presence', {
            config: { presence: { key: currentPresenceKey } },
        });

        attachPresenceListeners(presenceChannel);

        presenceChannel.subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
                if (currentPresencePayload) {
                    await presenceChannel?.track(currentPresencePayload);
                }
                Logger.debug('[Supabase] Presence tracking active as', currentPresenceKey);
                notifyOnlineSubscribers();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                Logger.warn('[Supabase] Presence channel status:', status);
                presenceReady = false;
            }
        });

        return () => disposePresence();
    } catch (error) {
        Logger.error('[Supabase] Failed to track presence:', error);
        return null;
    }
};

let lastPresenceArgs: [string | undefined, string | undefined, string | undefined] | null = null;
let presenceSuspended = false;

/**
 * Leave global presence while the phone app is in the background. Nothing in
 * the app reads global-presence joins/leaves; a backgrounded phone was waking
 * for every one.
 */
export const suspendPresence = (): void => {
    if (!presenceChannel) return;
    presenceSuspended = true;
    disposePresence();
};

export const resumePresence = async (): Promise<void> => {
    if (!presenceSuspended || !lastPresenceArgs) return;
    presenceSuspended = false;
    await trackPresence(...lastPresenceArgs);
};

const disposePresence = () => {
    if (!presenceChannel) return;
    Logger.debug('[Supabase] Cleaning up presence tracking');
    try { presenceChannel.untrack(); } catch { /* best effort */ }
    try { presenceChannel.unsubscribe(); } catch { /* best effort */ }
    presenceChannel = null;
    currentPresenceKey = null;
    currentPresencePayload = null;
    presenceReady = false;
};

export const updatePresence = async (userId: string, displayName: string, appVersion?: string): Promise<void> => {
    if (!supabase) {
        Logger.debug('[Supabase] Skipping presence update - not configured');
        return;
    }

    await trackPresence(userId, displayName, appVersion);
};


/**
 * Which StreamNook client this is.
 *
 * Read off the user agent rather than an OS plugin, matching how the Android
 * port decides its own layout: the Android System WebView always says "Android"
 * in its UA, so this is synchronous and needs no extra capability entry. Shared
 * code, so the Android build reports itself correctly with no separate branch.
 */
const clientPlatform = (): string =>
    typeof navigator !== 'undefined' && /android|iphone|ipad|ipod/i.test(navigator.userAgent)
        ? (/android/i.test(navigator.userAgent) ? 'android' : 'ios')
        : 'desktop';


export const getOnlineCount = (): number => computeSnapshot().totalUnique;

export const getOnlinePresenceSnapshot = (): OnlinePresenceSnapshot => computeSnapshot();

export const subscribeToOnlinePresence = (
    callback: (snap: OnlinePresenceSnapshot) => void
): (() => void) => {
    onlineCountSubscribers.add(callback);
    try { callback(computeSnapshot()); } catch (e) { Logger.error('[Supabase] Online subscriber error:', e); }
    return () => { onlineCountSubscribers.delete(callback); };
};

export const subscribeToOnlineCount = (
    callback: (count: number) => void
): (() => void) => {
    return subscribeToOnlinePresence((snap) => callback(snap.totalUnique));
};

export const isPresenceReady = (): boolean => presenceReady;

export interface SupabaseUser {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    last_seen: string;
    created_at: string;
    app_version?: string;
}

export interface UserStats {
    user_id: string;
    channel_points_collected: number;
    hours_watched: number;
    messages_sent: number;
    streams_watched: number;
    profile_views?: number;
    // Twitch Recap from before the member joined, as counted by the server:
    // hours, chats sent, channel points earned in their top channels, and subs
    // gifted. Added to the tracked stats for display.
    recap_hours?: number;
    recap_messages?: number;
    recap_points?: number;
    recap_subs_gifted?: number;
    updated_at: string;
}

export interface UserWithStats extends SupabaseUser {
    stats?: UserStats;
}

export interface GlobalStats {
    total_channel_points: number;
    total_hours_watched: number;
    total_messages_sent: number;
    total_streams_watched: number;
}

export type StatWriteIssue =
    | { kind: 'rpc_missing'; lastSeen: string }
    | { kind: 'rls_denied'; lastSeen: string; detail: string }
    | { kind: 'other'; lastSeen: string; detail: string };

let lastWriteIssue: StatWriteIssue | null = null;
const writeIssueSubscribers = new Set<(issue: StatWriteIssue | null) => void>();

const reportWriteIssue = (issue: StatWriteIssue | null) => {
    lastWriteIssue = issue;
    for (const cb of writeIssueSubscribers) {
        try { cb(issue); } catch (e) { Logger.error('[Supabase] Write-issue subscriber error:', e); }
    }
};

export const getLastWriteIssue = (): StatWriteIssue | null => lastWriteIssue;

export const subscribeToWriteIssues = (cb: (issue: StatWriteIssue | null) => void): (() => void) => {
    writeIssueSubscribers.add(cb);
    try { cb(lastWriteIssue); } catch (e) { Logger.error('[Supabase] Write-issue subscriber error:', e); }
    return () => { writeIssueSubscribers.delete(cb); };
};

export const incrementStat = async (
    userId: string,
    stat: 'channel_points_collected' | 'hours_watched' | 'messages_sent' | 'streams_watched',
    amount: number = 1
): Promise<void> => {
    if (!supabase) {
        Logger.warn('[Supabase] Cannot increment stat - Supabase not configured');
        return;
    }
    if (!userId) {
        Logger.warn('[Supabase] Cannot increment stat - No user ID provided');
        return;
    }

    Logger.debug(`[Supabase] Attempting to increment ${stat} by ${amount} for user ${userId}`);

    try {
        const { error } = await supabase.rpc('increment_user_stat', {
            p_user_id: userId,
            p_stat: stat,
            p_amount: amount
        });

        if (!error) {
            Logger.debug(`[Supabase] Incremented ${stat} by ${amount} for user ${userId}`);
            if (lastWriteIssue) reportWriteIssue(null);
            return;
        }

        // 42883 = function does not exist; PGRST202 = RPC route missing in PostgREST.
        const rpcMissing = error.code === '42883'
            || error.code === 'PGRST202'
            || (typeof error.message === 'string' && error.message.toLowerCase().includes('function'));

        if (rpcMissing) {
            reportWriteIssue({ kind: 'rpc_missing', lastSeen: new Date().toISOString() });
            Logger.debug('[Supabase] RPC missing, using manual upsert fallback');
            await manualIncrementStat(userId, stat, amount);
            return;
        }

        // 42501 = insufficient_privilege (RLS denial).
        if (error.code === '42501') {
            reportWriteIssue({
                kind: 'rls_denied',
                lastSeen: new Date().toISOString(),
                detail: error.message || 'RLS denied',
            });
            Logger.error('[Supabase] Stat increment denied by RLS:', error.message);
            return;
        }

        Logger.error('[Supabase] Failed to increment stat via RPC:', error.message, error.code);
        reportWriteIssue({
            kind: 'other',
            lastSeen: new Date().toISOString(),
            detail: `${error.code || ''} ${error.message || ''}`.trim(),
        });
        await manualIncrementStat(userId, stat, amount);
    } catch (error: any) {
        Logger.error('[Supabase] Exception incrementing stat:', error);
        reportWriteIssue({
            kind: 'other',
            lastSeen: new Date().toISOString(),
            detail: String(error?.message || error),
        });
        try {
            await manualIncrementStat(userId, stat, amount);
        } catch (fallbackError) {
            Logger.error('[Supabase] Manual fallback also failed:', fallbackError);
        }
    }
};

/**
 * Manual stat increment fallback (when RPC not available). Not atomic;
 * concurrent increments can lose writes. The RPC path is preferred.
 */
const manualIncrementStat = async (
    userId: string,
    stat: 'channel_points_collected' | 'hours_watched' | 'messages_sent' | 'streams_watched',
    amount: number
): Promise<void> => {
    if (!supabase) return;

    try {
        const { data: existing, error: selectError } = await supabase
            .from('user_stats')
            .select('*')
            .eq('user_id', userId)
            .maybeSingle();

        if (selectError && selectError.code !== 'PGRST116') {
            if (selectError.code === '42501') {
                reportWriteIssue({
                    kind: 'rls_denied',
                    lastSeen: new Date().toISOString(),
                    detail: selectError.message || 'RLS denied on select',
                });
            }
            throw selectError;
        }

        if (existing) {
            const newValue = ((existing as any)[stat] || 0) + amount;
            const { error } = await supabase
                .from('user_stats')
                .update({ [stat]: newValue, updated_at: new Date().toISOString() })
                .eq('user_id', userId);
            if (error) throw error;
        } else {
            const { error } = await supabase
                .from('user_stats')
                .insert({
                    user_id: userId,
                    [stat]: amount,
                    updated_at: new Date().toISOString(),
                });
            if (error) throw error;
        }

        if (lastWriteIssue) reportWriteIssue(null);
    } catch (error: any) {
        Logger.error('[Supabase] Manual increment failed:', error);
        if (error?.code === '42501') {
            reportWriteIssue({
                kind: 'rls_denied',
                lastSeen: new Date().toISOString(),
                detail: error.message || 'RLS denied',
            });
        } else {
            reportWriteIssue({
                kind: 'other',
                lastSeen: new Date().toISOString(),
                detail: `${error?.code || ''} ${error?.message || ''}`.trim(),
            });
        }
    }
};

export const getUserStats = async (userId: string): Promise<UserStats | null> => {
    if (!supabase || !userId) {
        return null;
    }

    try {
        const { data, error } = await supabase
            .from('user_stats')
            .select('*')
            .eq('user_id', userId)
            .single();

        if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
            Logger.error('[Supabase] Failed to get user stats:', error);
            return null;
        }

        return data as UserStats || null;
    } catch (error) {
        Logger.error('[Supabase] Failed to get user stats:', error);
        return null;
    }
};

const countedProfileViews = new Set<string>();

export const incrementProfileView = async (userId: string): Promise<number | null> => {
    if (!supabase || !userId) return null;
    if (countedProfileViews.has(userId)) return null;
    countedProfileViews.add(userId);
    try {
        const { data, error } = await supabase.rpc('increment_profile_view', { p_user_id: userId });
        if (error) {
            countedProfileViews.delete(userId);
            Logger.debug('[Supabase] increment_profile_view unavailable:', error.message);
            return null;
        }
        return typeof data === 'number' ? data : null;
    } catch (error) {
        countedProfileViews.delete(userId);
        Logger.debug('[Supabase] incrementProfileView failed:', error);
        return null;
    }
};

export const getProfileViews = async (userId: string): Promise<number | null> => {
    if (!supabase || !userId) return null;
    try {
        const { data, error } = await supabase
            .from('user_stats')
            .select('profile_views')
            .eq('user_id', userId)
            .maybeSingle();
        if (error) {
            Logger.debug('[Supabase] getProfileViews failed:', error.message);
            return null;
        }
        const n = (data as { profile_views?: number } | null)?.profile_views;
        return typeof n === 'number' ? n : null;
    } catch (error) {
        Logger.debug('[Supabase] getProfileViews failed:', error);
        return null;
    }
};

/**
 * Earned accolade ids for a member (seasonal, limited, and so on).
 *
 * Returns [] only when Supabase is unconfigured or no user is signed in.
 * A failed READ REJECTS rather than resolving to []: both callers apply the
 * result as the new earned set, so an empty answer on a flaky moment would
 * un-light every medallion until the next window focus. A rejection leaves
 * what is on screen alone; callers catch it.
 */
export const getAccolades = async (userId: string): Promise<string[]> => {
    if (!userId) return [];
    return invoke<string[]>('get_accolades', { userId });
};

export const getActiveEquipment = async (userId: string): Promise<ActiveEquipment> => {
    if (!supabase || !userId) return {};
    try {
        const { data, error } = await supabase
            .from('user_cosmetic_equipment')
            .select('slot, cosmetic_slug')
            .eq('twitch_user_id', userId);
        if (error) {
            Logger.warn('[Supabase] equipment read failed:', error.message);
            return {};
        }
        const out: ActiveEquipment = {};
        for (const row of (data ?? []) as { slot: string; cosmetic_slug: string | null }[]) {
            out[row.slot as CosmeticSlot] = row.cosmetic_slug;
        }
        return out;
    } catch (error) {
        Logger.warn('[Supabase] equipment read exception:', error);
        return {};
    }
};

export interface EmoteUsage {
    emote_id: string;
    emote_name: string;
    provider: string;
    image_url: string | null;
    count: number;
}

export interface EmoteUsageSummary {
    top: EmoteUsage[];
    uniqueCount: number;
    totalCount: number;
}

/**
 * Get a user's emote usage: the top emotes (highest count first), the count of
 * distinct emotes used, and total uses. The two totals are exact for any member:
 * they come from the count column of every row, read a page at a time in a
 * stable order (`emote_id` is unique per member). Returns zeros when Supabase is
 * unconfigured, the table is missing or any page fails.
 */
const EMOTE_PAGE = 1000;
const EMOTE_MAX_PAGES = 100;

export const getEmoteUsageSummary = async (
    userId: string,
    topLimit: number = 12,
): Promise<EmoteUsageSummary> => {
    const empty: EmoteUsageSummary = { top: [], uniqueCount: 0, totalCount: 0 };
    if (!supabase || !userId) return empty;
    const client = supabase;
    const page = (n: number) =>
        client
            .from('user_emote_usage')
            .select('count')
            .eq('twitch_user_id', userId)
            .order('emote_id', { ascending: true })
            .range(n * EMOTE_PAGE, n * EMOTE_PAGE + EMOTE_PAGE - 1);
    try {
        const [topRes, firstPage] = await Promise.all([
            client
                .from('user_emote_usage')
                .select('emote_id, emote_name, provider, image_url, count')
                .eq('twitch_user_id', userId)
                .order('count', { ascending: false })
                .order('emote_id', { ascending: true })
                .limit(topLimit),
            page(0),
        ]);
        if (topRes.error || firstPage.error) {
            Logger.error('[Supabase] Failed to get emote usage:', (topRes.error ?? firstPage.error)?.message);
            return empty;
        }
        let rows = (firstPage.data as { count: number }[]) || [];
        let uniqueCount = 0;
        let totalCount = 0;
        for (let n = 1; ; n++) {
            uniqueCount += rows.length;
            totalCount += rows.reduce((s, r) => s + r.count, 0);
            if (rows.length < EMOTE_PAGE || n >= EMOTE_MAX_PAGES) break;
            const next = await page(n);
            if (next.error) {
                Logger.error('[Supabase] Failed to get emote usage:', next.error.message);
                return empty;
            }
            rows = (next.data as { count: number }[]) || [];
        }
        return { top: (topRes.data as EmoteUsage[]) || [], uniqueCount, totalCount };
    } catch (error) {
        Logger.error('[Supabase] Failed to get emote usage:', error);
        return empty;
    }
};

export interface ChannelWatch {
    channel_id: string;
    channel_login: string;
    channel_name: string;
    minutes: number;
}

export const getFavoriteChannel = async (userId: string): Promise<ChannelWatch | null> => {
    if (!supabase || !userId) return null;
    try {
        const { data, error } = await supabase
            .from('user_channel_watch')
            .select('channel_id, channel_login, channel_name, minutes')
            .eq('twitch_user_id', userId)
            .order('minutes', { ascending: false })
            .limit(1)
            .maybeSingle();
        if (error) {
            Logger.error('[Supabase] Failed to get favorite channel:', error.message);
            return null;
        }
        return (data as ChannelWatch) || null;
    } catch (error) {
        Logger.error('[Supabase] Failed to get favorite channel:', error);
        return null;
    }
};

// ---------------------------------------------------------------------------
// Profile preferences (e.g. use your 7TV paint as your profile theme)
// ---------------------------------------------------------------------------

export interface ProfilePrefs {
    paintTheme: boolean;
    // The theme source: 'tier' (free default) | 'paint' (7TV paint) | an
    // Atmosphere id like 'void'. Source of truth for the profile background.
    profileTheme: string;
    // Section keys the member has HIDDEN from their public profile (what other
    // members see). Empty = all visible. Keys: roast, twitch, lifetime, emotes,
    // accolades.
    hiddenSections: string[];
    // Whether the member's atmosphere (or Cologne look) also paints behind their
    // chat messages. False keeps it on the profile and hover card only.
    chatAtmosphere: boolean;
    // True only when the read answered (a member with no saved row answers the
    // defaults with ok true). False for a failed read, whose defaults must not be
    // taken for what the member chose.
    ok: boolean;
}

const defaultProfilePrefs = (): ProfilePrefs => ({
    paintTheme: false,
    profileTheme: 'tier',
    hiddenSections: [],
    chatAtmosphere: true,
    ok: false,
});

export const getProfilePrefs = async (userId: string): Promise<ProfilePrefs> => {
    if (!userId) return defaultProfilePrefs();
    try {
        const prefs = await invoke<ProfilePrefs>('get_profile_prefs', { userId });
        return { ...prefs, ok: prefs.ok === true };
    } catch (error) {
        Logger.error('[Supabase] Failed to get profile prefs:', error);
        return defaultProfilePrefs();
    }
};

interface ApiWriteResult {
    /** False means the legacy direct-Supabase path should run instead. */
    handled: boolean;
    /** Only meaningful when handled: whether the server accepted the write. */
    ok: boolean;
    error?: string;
}

/**
 * Identity is not passed. The server derives the acting user from the bearer
 * token that `streamnook_api_post` attaches in Rust: these tables are
 * world-writable by user id under the anon key, so a body-supplied id is
 * exactly the hole being closed.
 */
const postToApi = async (path: string, body: Record<string, unknown>): Promise<ApiWriteResult> => {
    try {
        const res = await invoke<{ status: number; ok: boolean; body: string }>(
            'streamnook_api_post',
            { path, body },
        );
        if (!res.ok) {
            Logger.warn(`[StreamNookAPI] ${path} -> ${res.status} ${res.body}`);
            // Surface it through the existing health channel so a refusal is
            // visible rather than silently dropping the user's change. 403 is the
            // server declining on entitlement, which is the same user-facing
            // shape as an RLS denial.
            reportWriteIssue({
                kind: res.status === 403 ? 'rls_denied' : 'other',
                lastSeen: new Date().toISOString(),
                detail: `${path} ${res.status}: ${res.body.slice(0, 200)}`,
            });
        }
        return { handled: true, ok: res.ok, error: res.ok ? undefined : res.body.slice(0, 200) };
    } catch (e) {
        // Transport failure only (no token, offline, command denied). The legacy
        // path is still open until the anon policies are revoked, so use it.
        Logger.warn(`[StreamNookAPI] ${path} unavailable, falling back:`, e);
        return { handled: false, ok: false };
    }
};

/** Rejects when the write did not land. */
export const setProfileTheme = async (userId: string, theme: string): Promise<void> => {
    if (!userId) return;
    await invoke('set_profile_theme', { userId, theme });
};

export const setChatAtmosphere = async (userId: string, show: boolean): Promise<boolean> => {
    if (!userId) return false;
    return invoke<boolean>('set_chat_atmosphere', { userId, show }).catch(() => false);
};

export const setHiddenSections = async (userId: string, sections: string[]): Promise<void> => {
    if (!userId) return;
    // Through the API first: the server writes the verified caller's row and
    // refreshes their public page at streamnook.app/u/<login>.
    // `catalog` tells the server this build knows every key it may hide, so a
    // save from an older app (no marker) cannot erase keys it never knew.
    const body = { hidden_sections: sections, catalog: VISIBILITY_CATALOG };
    if ((await postToApi('/api/v1/profile/prefs', body)).handled) return;
    if (!supabase) return;
    try {
        const { error } = await supabase.from('user_profile_prefs').upsert(
            { twitch_user_id: userId, hidden_sections: sections, updated_at: new Date().toISOString() },
            { onConflict: 'twitch_user_id' },
        );
        if (error) Logger.error('[Supabase] Failed to set hidden sections:', error.message);
        // Only this fallback needs telling; the API path above bumps it in Rust.
        else void invoke('profile_changed', { userId }).catch(() => {});
    } catch (error) {
        Logger.warn('[Supabase] setHiddenSections failed:', error);
    }
};

export const isStripeSubscriber = async (userId: string): Promise<boolean> => {
    if (!userId) return false;
    return invoke<boolean>('is_stripe_subscriber', { userId }).catch(() => false);
};

/**
 * Gifted (complimentary) memberships are admin-only server-side, so a gifted
 * member shows tenure without a billing status here.
 */
export interface StreamNookMembership {
    /** Stripe status of the latest subscription, or null when none exists. */
    status: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    startedAt: string | null;
    /** Set while the sub runs out its paid period. */
    canceledAt: string | null;
    endedAt: string | null;
    totalMonths: number;
    firstSubscribedAt: string | null;
    lastPaidAt: string | null;
}

export const getStreamNookMembership = async (
    userId: string,
): Promise<StreamNookMembership | null> => {
    if (!supabase || !userId) return null;
    try {
        const [subRes, tenureRes] = await Promise.all([
            supabase
                .from('stripe_subscriptions')
                .select('*')
                .eq('twitch_user_id', userId)
                .order('updated_at', { ascending: false })
                .limit(1)
                .maybeSingle(),
            supabase
                .from('user_subscriber_state')
                .select('*')
                .eq('twitch_user_id', userId)
                .maybeSingle(),
        ]);
        if (subRes.error) Logger.warn('[Supabase] membership sub read failed:', subRes.error.message);
        if (tenureRes.error) Logger.warn('[Supabase] membership tenure read failed:', tenureRes.error.message);

        const sub = subRes.data as Record<string, unknown> | null;
        const tenure = tenureRes.data as Record<string, unknown> | null;
        if (!sub && !tenure) return null;

        return {
            status: (sub?.status as string | undefined) ?? null,
            currentPeriodEnd: (sub?.current_period_end as string | undefined) ?? null,
            cancelAtPeriodEnd: Boolean(sub?.cancel_at_period_end),
            startedAt: (sub?.started_at as string | undefined) ?? (sub?.created_at as string | undefined) ?? null,
            canceledAt: (sub?.canceled_at as string | undefined) ?? null,
            endedAt: (sub?.ended_at as string | undefined) ?? null,
            totalMonths: Number(tenure?.total_months ?? 0),
            firstSubscribedAt: (tenure?.first_subscribed_at as string | undefined) ?? null,
            lastPaidAt: (tenure?.last_paid_at as string | undefined) ?? null,
        };
    } catch (error) {
        Logger.warn('[Supabase] getStreamNookMembership failed:', error);
        return null;
    }
};

interface RegistrySnapshot {
    version: number;
    membersLoaded: boolean;
    cosmeticsLoaded: boolean;
    atmospheresLoaded: boolean;
    members: Record<string, number>;
    catalog: CosmeticCatalogEntry[];
    grants: Record<string, string[]>;
    worn: Record<string, string>;
    badgeOff?: string[];
    atmospheres: Atmosphere[];
}

export interface CosmeticCatalogEntry {
    slug: string;
    name: string;
    description: string | null;
    kind: string;
    asset_path: string;
    animated: boolean;
    payment_type: string | null;
    ko_fi_url: string | null;
    stripe_url: string | null;
    sort_order: number;
    is_active: boolean;
    is_default: boolean;
    // Owner-only / staged cosmetics: kept out of the public "all badges"
    // collection. Still ownable and equippable by whoever has been granted it.
    hidden?: boolean;
    // Contributor badge tiers only; granted by the database, never bought.
    contribution_min_points?: number | null;
    asset_manifest?: AssetManifest | null;
}

let snRegistry: Map<string, number> = new Map();
let cosmeticsCatalog: Map<string, CosmeticCatalogEntry> = new Map();
let cosmeticsEntitlements: Map<string, Set<string>> = new Map();
let cosmeticsWorn: Map<string, string> = new Map();
let cosmeticsBadgeOff: Set<string> = new Set();
let atmospheresCatalog: Map<string, Atmosphere> = new Map();
let snRegistryLoaded = false;
let cosmeticsLoaded = false;
let atmospheresLoaded = false;
let snRegistryVersion = 0;
let cosmeticsVersion = 0;
let atmospheresVersion = 0;
const snRegistryVersionSubscribers = new Set<() => void>();
const cosmeticsVersionSubscribers = new Set<() => void>();
const atmospheresVersionSubscribers = new Set<() => void>();
let snapshotLoading: Promise<void> | null = null;
let snapshotReloadQueued = false;
let snapshotListening = false;

const notify = (subscribers: Set<() => void>, label: string) => {
    for (const cb of subscribers) {
        try { cb(); } catch (e) { Logger.error(`[Supabase] ${label} subscriber error:`, e); }
    }
};

const bumpStreamNookRegistryVersion = () => {
    snRegistryVersion++;
    notify(snRegistryVersionSubscribers, 'Registry version');
};

const bumpCosmeticsVersion = () => {
    cosmeticsVersion++;
    notify(cosmeticsVersionSubscribers, 'Cosmetics');
};

const bumpAtmospheresVersion = () => {
    atmospheresVersion++;
    notify(atmospheresVersionSubscribers, 'Atmospheres');
};

// Each atmosphere as Rust's snapshot delivered it, before its art on
// cdn.streamnook.app is pointed at Rust's disk copies. The catalog is rebuilt
// from these when a copy lands, so art the webview could not load still arrives.
let atmosphereSources: Map<string, Atmosphere> = new Map();
// Atmospheres whose art was asked of Rust since the catalog loaded: `id` for the
// look alone, `id+all` for the look plus the Cologne add-ons (coin, frame).
const atmosphereArtAsked = new Set<string>();

/** An atmosphere with its CDN art pointed at Rust's disk copies, where there are some. */
const withAtmosphereArtCopies = (a: Atmosphere): Atmosphere => ({
    ...a,
    swatch: withStreamnookArtCopies(a.swatch),
    baseLayers: withStreamnookArtCopies(a.baseLayers),
    image: withStreamnookArtCopies(a.image),
    layers: withStreamnookArtCopies(a.layers),
    layers2: withStreamnookArtCopies(a.layers2),
    chromeTexture: withStreamnookArtCopies(a.chromeTexture),
    chromeCoin: withStreamnookArtCopies(a.chromeCoin),
    chromeFrame: withStreamnookArtCopies(a.chromeFrame),
});

const sameAtmosphereArt = (a: Atmosphere, b: Atmosphere): boolean =>
    a.swatch === b.swatch && a.baseLayers === b.baseLayers && a.image === b.image &&
    a.layers === b.layers && a.layers2 === b.layers2 && a.chromeTexture === b.chromeTexture &&
    a.chromeCoin === b.chromeCoin && a.chromeFrame === b.chromeFrame;

/**
 * Ask Rust for copies of an atmosphere's art the first time something reads it,
 * so art stays lazy: only atmospheres a picker lists or a member wears are
 * fetched. A listing needs the look; a worn Cologne look can add its coin and
 * frame, so a single read asks for those too.
 */
const askAtmosphereArt = (id: string, withAddOns: boolean): void => {
    const key = withAddOns ? `${id}+all` : id;
    if (atmosphereArtAsked.has(key)) return;
    atmosphereArtAsked.add(key);
    const a = atmosphereSources.get(id);
    if (!a) return;
    const values = [a.swatch, a.baseLayers, a.image, a.layers, a.layers2, a.chromeTexture];
    if (withAddOns) values.push(a.chromeCoin, a.chromeFrame);
    for (const url of values.flatMap(streamnookArtUrlsIn)) requestStreamnookArt(url);
};

subscribeStreamnookArt(() => {
    if (atmosphereSources.size === 0) return;
    let changed = false;
    const next = new Map<string, Atmosphere>();
    for (const [id, source] of atmosphereSources) {
        const mapped = withAtmosphereArtCopies(source);
        const current = atmospheresCatalog.get(id);
        if (current && sameAtmosphereArt(current, mapped)) {
            next.set(id, current);
        } else {
            next.set(id, mapped);
            changed = true;
        }
    }
    if (changed) {
        atmospheresCatalog = next;
        bumpAtmospheresVersion();
    }
});


/**
 * Chat resolves each chatter ONCE, so a member who spoke before their claim was
 * known (a Kick or YouTube chatter, resolved asynchronously by the alias
 * resolver) would be classified as a non-member for the whole session. The
 * re-resolve bridge in `chatUserStore` listens to this counter.
 */
export const notifyMemberIdentityChanged = (): void => {
    bumpStreamNookRegistryVersion();
};

const applySnapshot = (snap: RegistrySnapshot) => {
    snRegistry = new Map(Object.entries(snap.members ?? {}));
    const nextCatalog = new Map<string, CosmeticCatalogEntry>();
    for (const row of snap.catalog ?? []) nextCatalog.set(row.slug, row);
    if (import.meta.env.DEV) {
        for (const c of DEV_COSMETICS) nextCatalog.set(c.slug, c);
    }
    cosmeticsCatalog = nextCatalog;
    cosmeticsEntitlements = new Map(Object.entries(snap.grants ?? {}).map(([id, slugs]) => [id, new Set(slugs)]));
    cosmeticsWorn = new Map(Object.entries(snap.worn ?? {}));
    cosmeticsBadgeOff = new Set(snap.badgeOff ?? []);
    const devActive = readDevActiveCosmetic();
    if (devActive) cosmeticsWorn.set(devActive.userId, devActive.slug);
    const nextAtmospheres = new Map<string, Atmosphere>();
    for (const a of snap.atmospheres ?? []) nextAtmospheres.set(a.id, a);
    if (import.meta.env.DEV) {
        for (const a of DEV_ATMOSPHERES) nextAtmospheres.set(a.id, a);
    }
    atmosphereSources = nextAtmospheres;
    atmosphereArtAsked.clear();
    atmospheresCatalog = new Map([...nextAtmospheres].map(([id, a]) => [id, withAtmosphereArtCopies(a)]));
    snRegistryLoaded = snap.membersLoaded;
    cosmeticsLoaded = snap.cosmeticsLoaded;
    atmospheresLoaded = snap.atmospheresLoaded;
    bumpStreamNookRegistryVersion();
    bumpCosmeticsVersion();
    bumpAtmospheresVersion();
};

const loadSnapshot = (): Promise<void> => {
    if (snapshotLoading) { snapshotReloadQueued = true; return snapshotLoading; }
    snapshotLoading = (async () => {
        try {
            const snap = await invoke<RegistrySnapshot>('sn_registry_snapshot');
            applySnapshot(snap);
            retryUnloadedSnapshot(snap);
        } catch (e) {
            Logger.warn('[Supabase] registry snapshot unavailable:', e);
            retryUnloadedSnapshot({ membersLoaded: false, cosmeticsLoaded: false } as RegistrySnapshot);
        } finally {
            snapshotLoading = null;
            if (snapshotReloadQueued) { snapshotReloadQueued = false; void loadSnapshot(); }
        }
    })();
    return snapshotLoading;
};

/** The listener goes on before the first read: Rust announces only a change, so a
 *  load that finished between a read and a late listener was never heard, and
 *  the page kept an empty member list (no StreamNook badges) for the session. */
const ensureRegistries = (): void => {
    if (snapshotListening) return;
    snapshotListening = true;
    void import('@tauri-apps/api/event')
        .then(({ listen }) => listen('sn-registry-changed', () => { void loadSnapshot(); }))
        .catch((e) => Logger.warn('[Supabase] registry change listener unavailable:', e))
        .finally(() => { void loadSnapshot(); });
};

const SNAPSHOT_RETRY_MS = [2000, 4000, 8000, 15000, 30000];
let snapshotRetry = 0;
const retryUnloadedSnapshot = (snap: RegistrySnapshot): void => {
    if (snap.membersLoaded && snap.cosmeticsLoaded) {
        snapshotRetry = 0;
        return;
    }
    const wait = SNAPSHOT_RETRY_MS[snapshotRetry];
    if (wait === undefined) return;
    snapshotRetry += 1;
    setTimeout(() => { void loadSnapshot(); }, wait);
};

export const subscribeToStreamNookRegistry = (
    callback?: (map: Map<string, number>) => void
): (() => void) | null => {
    const versionCb = () => callback?.(snRegistry);
    snRegistryVersionSubscribers.add(versionCb);
    if (snRegistryLoaded) callback?.(snRegistry);
    ensureRegistries();
    return () => { snRegistryVersionSubscribers.delete(versionCb); };
};

export const isStreamNookUser = (userId: string | undefined | null): boolean => {
    if (!userId) return false;
    return snRegistry.has(userId);
};

export const getStreamNookUserNumber = (userId: string | undefined | null): number | null => {
    if (!userId) return null;
    return snRegistry.get(userId) ?? null;
};

export const subscribeStreamNookRegistryVersion = (cb: () => void): (() => void) => {
    snRegistryVersionSubscribers.add(cb);
    ensureRegistries();
    return () => { snRegistryVersionSubscribers.delete(cb); };
};

export const getStreamNookRegistryVersion = (): number => snRegistryVersion;

/** Whether the member list has actually loaded. Before it has, "not a member"
 *  means "not known yet", so a surface that waits on membership (the StreamNook
 *  page plate's reserved slot) asks this. */
export const isStreamNookRegistryLoaded = (): boolean => snRegistryLoaded;

export const subscribeToCosmeticsRegistry = (
    callback?: () => void,
): (() => void) | null => {
    const cb = () => callback?.();
    cosmeticsVersionSubscribers.add(cb);
    if (cosmeticsLoaded) callback?.();
    ensureRegistries();
    return () => { cosmeticsVersionSubscribers.delete(cb); };
};

export const getCosmeticBySlug = (slug: string | undefined | null): CosmeticCatalogEntry | null => {
    if (!slug) return null;
    return cosmeticsCatalog.get(slug) ?? null;
};

export const getAllCosmetics = (): CosmeticCatalogEntry[] => {
    return Array.from(cosmeticsCatalog.values()).sort((a, b) => a.sort_order - b.sort_order);
};

/** Does NOT include `is_default` cosmetics that everyone can equip: use
 *  `getOwnedCosmeticSlugs` for the rendering / picker check. */
export const getUserCosmeticSlugs = (userId: string | undefined | null): Set<string> => {
    if (!userId) return new Set();
    return cosmeticsEntitlements.get(userId) ?? new Set();
};

/** Explicit entitlements PLUS every `is_default` cosmetic (the rule Rust's
 *  `owned_slugs` applies). */
export const getOwnedCosmeticSlugs = (userId: string | undefined | null): Set<string> => {
    const owned = new Set<string>();
    for (const cosmetic of cosmeticsCatalog.values()) {
        if (cosmetic.is_default || isDevCosmetic(cosmetic.slug)) owned.add(cosmetic.slug);
    }
    if (userId) {
        const explicit = cosmeticsEntitlements.get(userId);
        if (explicit) for (const slug of explicit) owned.add(slug);
    }
    return owned;
};

/** Whether the cosmetics registry has actually loaded.
 *
 *  An empty registry and "this member owns nothing" are the same answer from
 *  `getOwnedCosmeticSlugs`, so callers must allow rather than deny when this is
 *  false. */
export const isCosmeticsRegistryLoaded = (): boolean => cosmeticsLoaded && cosmeticsCatalog.size > 0;

/** Rust already dropped a worn slug the member no longer owns or that is not a badge. */
export const getActiveCosmeticSlug = (userId: string | undefined | null): string | null => {
    if (!userId) return null;
    return cosmeticsWorn.get(userId) ?? null;
};

/** Then no surface draws one for them, not even the plain mark. They stay a member. */
export const isStreamNookBadgeOff = (userId: string | undefined | null): boolean => {
    if (!userId) return false;
    return cosmeticsBadgeOff.has(userId);
};

export const wearsStreamNookBadge = (userId: string | undefined | null): boolean =>
    isStreamNookUser(userId) && !isStreamNookBadgeOff(userId);

export const subscribeCosmeticsVersion = (cb: () => void): (() => void) => {
    cosmeticsVersionSubscribers.add(cb);
    ensureRegistries();
    return () => { cosmeticsVersionSubscribers.delete(cb); };
};

export const getCosmeticsVersion = (): number => cosmeticsVersion;

export const subscribeToAtmospheresRegistry = (
    callback?: () => void,
): (() => void) | null => {
    const cb = () => callback?.();
    atmospheresVersionSubscribers.add(cb);
    if (atmospheresLoaded) callback?.();
    ensureRegistries();
    void invoke('sn_refresh_registries').catch(() => {});
    return () => { atmospheresVersionSubscribers.delete(cb); };
};

type ProfileThemeSubscriber = (userId: string, profileTheme: string | null, chatAtmosphere?: boolean) => void;
const profileThemeSubscribers = new Set<ProfileThemeSubscriber>();
let profileThemeListening = false;

export interface MemberTheme {
    memberId: string;
    theme?: string | null;
    atmosphereId?: string | null;
    cologne?: { coin: boolean; frame: boolean } | null;
    hiddenInChat: boolean;
}

export const subscribeToProfileThemeChanges = (
    callback: ProfileThemeSubscriber,
): (() => void) | null => {
    profileThemeSubscribers.add(callback);
    if (!profileThemeListening) {
        profileThemeListening = true;
        void import('@tauri-apps/api/event')
            .then(({ listen }) => listen<MemberTheme>('member-theme-changed', (event) => {
                const t = event.payload;
                if (!t?.memberId) return;
                for (const fn of profileThemeSubscribers) {
                    try { fn(t.memberId, t.theme ?? null, !t.hiddenInChat); }
                    catch (e) { Logger.error('[Supabase] profile theme subscriber error:', e); }
                }
            }))
            .catch((e) => Logger.warn('[Supabase] theme change listener unavailable:', e));
    }
    return () => { profileThemeSubscribers.delete(callback); };
};

export const getAtmosphereEntry = (id: string | undefined | null): Atmosphere | null => {
    if (!id) return null;
    const atmosphere = atmospheresCatalog.get(id) ?? null;
    if (atmosphere) askAtmosphereArt(id, true);
    return atmosphere;
};

export const listAtmosphereEntries = (): Atmosphere[] => {
    for (const id of atmospheresCatalog.keys()) askAtmosphereArt(id, false);
    return Array.from(atmospheresCatalog.values());
};

export const subscribeAtmospheresVersion = (cb: () => void): (() => void) => {
    atmospheresVersionSubscribers.add(cb);
    ensureRegistries();
    return () => { atmospheresVersionSubscribers.delete(cb); };
};
export const getAtmospheresVersion = (): number => atmospheresVersion;

/** Resolves once the catalog has loaded (or Rust could not answer), so async
 *  resolvers never read an empty catalog. */
export const whenAtmospheresReady = (): Promise<void> => {
    if (atmospheresLoaded) return Promise.resolve();
    ensureRegistries();
    return snapshotLoading ?? loadSnapshot();
};

export const refreshEntitlementRegistries = (): void => {
    void invoke('sn_refresh_registries').catch(() => {});
};

/**
 * Pass null to revert to the default (the plain StreamNook mark), or
 * `{ off: true }` to take the StreamNook badge off entirely (the picker's None
 * tile). Rust rolls back through `sn-registry-changed` if the write is refused.
 */
export const setActiveCosmetic = async (
    userId: string,
    slug: string | null,
    opts?: { off?: boolean },
): Promise<{ ok: boolean; error?: string }> => {
    if (!userId) return { ok: false, error: 'no userId' };

    const off = opts?.off === true;
    if (off) slug = null;
    const prev = cosmeticsWorn.get(userId) ?? null;
    const prevOff = cosmeticsBadgeOff.has(userId);
    if (slug) cosmeticsWorn.set(userId, slug);
    else cosmeticsWorn.delete(userId);
    if (off) cosmeticsBadgeOff.add(userId);
    else cosmeticsBadgeOff.delete(userId);
    bumpCosmeticsVersion();

    // Dev-only candidate badges equip LOCALLY: the server would refuse a slug
    // it has no row for. Persisted so a reload keeps it; cleared the moment a
    // real badge is chosen, so the server path below takes over again.
    if (isDevCosmetic(slug)) {
        writeDevActiveCosmetic(userId, slug);
        return { ok: true };
    }
    if (isDevCosmetic(prev)) writeDevActiveCosmetic(userId, null);

    try {
        await invoke('equip_streamnook_badge', { userId, slug, hidden: off });
        return { ok: true };
    } catch (e: unknown) {
        if (prev) cosmeticsWorn.set(userId, prev);
        else cosmeticsWorn.delete(userId);
        if (prevOff) cosmeticsBadgeOff.add(userId);
        else cosmeticsBadgeOff.delete(userId);
        bumpCosmeticsVersion();
        const msg = typeof e === 'string' ? e : e instanceof Error ? e.message : 'Could not equip that badge.';
        return { ok: false, error: msg };
    }
};

if (import.meta.env.DEV && typeof window !== 'undefined') {
    (window as any).__snDebug = {
        registry: () => snRegistry,
        size: () => snRegistry.size,
        loaded: () => snRegistryLoaded,
        version: () => snRegistryVersion,
        isMember: (id: string) => snRegistry.has(id),
        number: (id: string) => snRegistry.get(id) ?? null,
        reload: () => loadSnapshot(),
        cosmetics: {
            catalog: () => cosmeticsCatalog,
            entitlements: () => cosmeticsEntitlements,
            worn: () => cosmeticsWorn,
            loaded: () => cosmeticsLoaded,
            version: () => cosmeticsVersion,
            reload: () => loadSnapshot(),
        },
    };
}

export default {
    getSupabaseClient,
    isSupabaseConfigured,
    trackPresence,
    updatePresence,
    getOnlineCount,
    getOnlinePresenceSnapshot,
    subscribeToOnlineCount,
    subscribeToOnlinePresence,
    isPresenceReady,
    incrementStat,
    getLastWriteIssue,
    subscribeToWriteIssues,
    getUserStats,
    subscribeToStreamNookRegistry,
    isStreamNookUser,
    getStreamNookUserNumber,
    subscribeToCosmeticsRegistry,
    getCosmeticBySlug,
    getAllCosmetics,
    getUserCosmeticSlugs,
    getOwnedCosmeticSlugs,
    getActiveCosmeticSlug,
    subscribeCosmeticsVersion,
    getCosmeticsVersion,
    setActiveCosmetic,
    refreshEntitlementRegistries,
};
