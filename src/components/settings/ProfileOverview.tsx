import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { motion } from 'framer-motion';
import {
  Clock,
  Cake,
  Users,
  MessageSquare,
  Tv,
  Gift,
  HandHeart,
  Coins,
  Palette,
  Award,
  Dices,
  Sparkles,
  Trophy,
  Lock,
  Heart,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';
import { TwitchGlyph, TwitchVerifiedMark } from '../ui/TwitchGlyph';
import { Logger } from '../../utils/logger';
import { formatShortCount } from '../../utils/streamStats';
import { fitHeaderDensity } from '../chat/fitHeaderDensity';
import { ACCOLADE_ICONS } from '../profile/accoladeIcons';
import { buildAccoladeWall, type AccoladeWall, type WallItem } from './accoladeWall';
import { useOwnAccolades } from '../../hooks/useOwnAccolades';
import {
  getUserStats,
  getAccolades,
  getFavoriteChannel,
  type UserStats,
  type ChannelWatch,
} from '../../services/supabaseService';
import { getTier } from '../StreamNookBadge';
import type { InventoryResponse, ChannelPointsBalance, IvrUserSummary } from '../../types';
import { pickHoursRoast, type PickedRoast } from '../../utils/hoursWatchedRoasts';
import SubscriptionsSection from './SubscriptionsSection';
import MembershipSection from './MembershipSection';
import TopEmotesSection from './TopEmotesSection';
import { RecapProfileYears } from '../recap/RecapShelf';
import { ProfileAccentContext, ProfileCompactContext } from './profileAccentContext';
import { isStatHidden, type ProfileStatKey } from '../../services/profileVisibility';
import { useFlat, useLowPower } from '../../utils/lowPower';
import { WatchSection } from '../profile/watch/WatchSection';
import { useWatchSection } from '../profile/watch/useWatchSection';
import '../profile/watch/WatchSection.css';
import { useT, type TranslateFn } from '../../i18n';
import { useFormat, type AppFormatter } from '../../i18n/format';

interface ProfileOverviewProps {
  userId: string;
  login: string;
  // 'partner' | 'affiliate' | '' (plain viewer). Fallback only; IVR roles win.
  broadcasterType: string;
  streamNookUserNumber: number | null;
  seventvPaintCount: number;
  seventvBadgeCount: number;
  ownedCosmeticsCount: number;
  // When false, render another member's PUBLIC profile: skip the self-only
  // live data (drops, channel-points balances, subscriptions) and draw the
  // public wall. Defaults to true (the current settings usage).
  isOwnProfile?: boolean;
  // Section keys the member hid from their public profile (honored only when
  // !isOwnProfile). Keys: roast, twitch, lifetime, emotes, accolades.
  hiddenSections?: string[];
  // The viewed member's display name, used for contextual possessive labels
  // (e.g. "Tyler's Twitch") when viewing someone else. Falls back to `login`.
  displayName?: string;
}

const ICON_COLOR = {
  violet: '#b9a6ec',
  sky: '#8fc3e8',
  green: '#8fd4b4',
  amber: '#e6c178',
  rose: '#e493a0',
  slate: '#aebfca',
};


const ACCOUNT_TYPE_KEYS = {
  staff: 'profile-overview-account-staff',
  partner: 'profile-overview-account-partner',
  affiliate: 'profile-overview-account-affiliate',
  viewer: 'profile-overview-account-viewer',
} as const;

const containerV = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045 } },
};
const itemV = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' as const } },
};

const useCountUp = (target: number, durationMs = 900): number => {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!target || target <= 0) return;
    let raf = 0;
    let start = 0;
    const tick = (ts: number) => {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  // A non-positive target has nothing to count towards; derive the rest state
  // instead of writing it back through the effect.
  return target > 0 ? value : 0;
};

const StatTile = ({
  icon: Icon,
  glyph,
  label,
  count,
  value,
  caption,
  color,
  tooltip,
}: {
  icon?: LucideIcon;
  // A branded mark (e.g. the Twitch logo) shown instead of a Lucide icon. The
  // caller controls its size/color.
  glyph?: ReactNode;
  label: string;
  // Provide `count` for an animated number, or `value` for a fixed string.
  count?: number;
  value?: string;
  caption?: string;
  color?: string;
  tooltip?: string;
}) => {
  const fmt = useFormat();
  const animated = useCountUp(count ?? 0);
  const display = value !== undefined ? value : fmt.number(animated);
  const accentRgb = useContext(ProfileAccentContext);
  const compact = useContext(ProfileCompactContext);
  // A count too wide for its tile switches to its short form ("123.5M")
  // instead of being cut with an ellipsis (globals.css `.sn-stat-value`).
  const [valueEl, setValueEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => (valueEl ? fitHeaderDensity(valueEl, 1, 0) : undefined), [valueEl]);
  const inner = (
    <div
      className={`glaze-inset rounded-[10px] h-full ${compact ? 'p-2.5' : 'px-3.5 py-3'}`}
      style={accentRgb ? { borderColor: `rgba(${accentRgb}, 0.16)` } : undefined}
    >
      <div className={`flex items-center gap-1.5 ${compact ? 'mb-1' : 'mb-1.5'}`}>
        <span className="flex flex-shrink-0 items-center justify-center" style={color ? { color } : undefined}>
          {glyph ?? (Icon ? <Icon size={compact ? 14 : 15} strokeWidth={2.25} /> : null)}
        </span>
        <span className={`font-mono font-medium uppercase tracking-[0.08em] text-textMuted ${compact ? 'text-[9.5px]' : 'text-[10.5px]'}`}>
          {label}
        </span>
      </div>
      {value !== undefined ? (
        <div className={`truncate font-extrabold tracking-[-0.02em] tabular-nums text-textPrimary ${compact ? 'text-base' : 'text-[22px] leading-tight'}`}>{display}</div>
      ) : (
        <div
          ref={setValueEl}
          className={`sn-stat-value truncate font-extrabold tracking-[-0.02em] tabular-nums text-textPrimary ${compact ? 'text-base' : 'text-[22px] leading-tight'}`}
        >
          <span className="sn-stat-full">{display}</span>
          <span className="sn-stat-short">{formatShortCount(animated)}</span>
        </div>
      )}
      {caption && <div className={`font-mono uppercase tracking-[0.05em] leading-snug text-textSecondary ${compact ? 'mt-0.5 text-[9.5px]' : 'mt-1 text-[10.5px]'}`}>{caption}</div>}
    </div>
  );
  return (
    <motion.div variants={itemV} className="h-full min-w-0">
      {tooltip ? (
        <Tooltip content={tooltip} side="top">
          {inner}
        </Tooltip>
      ) : (
        inner
      )}
    </motion.div>
  );
};

// Bevel comes from inset shadows only, no outer glow, per the house style.
const MEDALLION_BEVEL =
  'inset 1.5px 1.5px 1px rgba(255,255,255,0.35), inset -1.5px -1.5px 3px rgba(0,0,0,0.30)';

const AccoladeMedallion = ({ a }: { a: WallItem }) => {
  const Icon = ACCOLADE_ICONS[a.icon] ?? Star;
  const grad = `linear-gradient(140deg, ${a.colors[0]}, ${a.colors[1]})`;
  const compact = useContext(ProfileCompactContext);
  const mystery = a.secret && !a.earned;
  const label = mystery ? '???' : a.label;
  // The wall has already chosen the words for this viewer. On YOUR OWN profile
  // a secret accolade shows its cryptic, guiding hint so you can discover and
  // chase it. On someone else's it never reveals the how-to (so it can't be
  // cheated by reading it off their earned one), and a stat they hid never
  // shows its number.
  return (
    <Tooltip content={a.hint} side="top">
      <motion.div
        variants={itemV}
        className={`flex flex-col items-center text-center ${compact ? 'gap-1.5' : 'gap-2'}`}
      >
        <div
          className={`relative flex ${compact ? 'h-12 w-12' : 'h-16 w-16'} items-center justify-center rounded-full ${
            a.earned ? '' : 'border border-white/[0.06] bg-white/[0.03] opacity-55'
          }`}
          style={a.earned ? { backgroundImage: grad, boxShadow: MEDALLION_BEVEL } : undefined}
        >
          {a.earned ? (
            <Icon
              size={compact ? 20 : 26}
              strokeWidth={2}
              className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]"
            />
          ) : mystery ? (
            <span className="text-lg font-bold text-textMuted">?</span>
          ) : (
            <Lock size={compact ? 18 : 20} strokeWidth={2.25} className="text-textMuted" />
          )}
        </div>
        <span
          className={`font-medium leading-tight ${compact ? 'max-w-[68px] text-[10px]' : 'max-w-[80px] text-[11px]'} ${
            a.earned ? 'text-textPrimary' : 'text-textMuted'
          }`}
        >
          {label}
        </span>
      </motion.div>
    </Tooltip>
  );
};

// "2 yrs, 4 mos" age, a numeric year count (for milestones), the exact join
// date, and a days-until-next-cake-day caption.
const describeAccountAge = (createdAt: string | null, t: TranslateFn, fmt: AppFormatter) => {
  if (!createdAt) return null;
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return null;
  const now = new Date();

  let years = now.getFullYear() - created.getFullYear();
  let months = now.getMonth() - created.getMonth();
  if (now.getDate() < created.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  let next = new Date(now.getFullYear(), created.getMonth(), created.getDate());
  if (next.getTime() < now.getTime()) {
    next = new Date(now.getFullYear() + 1, created.getMonth(), created.getDate());
  }
  const daysToCakeDay = Math.ceil((next.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  const ageParts: string[] = [];
  if (years > 0) ageParts.push(t('profile-overview-age-years', { years }));
  if (months > 0 || years <= 0) ageParts.push(t('profile-overview-age-months', { months }));
  const ageLabel = fmt.list(ageParts, 'unit');

  const exact = fmt.date(created, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const caption =
    daysToCakeDay <= 0
      ? t('profile-overview-cake-today')
      : daysToCakeDay === 1
        ? t('profile-overview-cake-tomorrow')
        : t('profile-overview-cake-in-days', { days: daysToCakeDay });

  return { ageLabel, years, caption, exact };
};

interface OverviewCacheEntry {
  stats: UserStats | null;
  followers: number | null;
  createdAt: string | null;
  roles: { isAffiliate: boolean; isPartner: boolean; isStaff: boolean } | null;
  dropsClaimed: number | null;
  earnedAccolades: string[];
  pointsHeld: number | null;
  pointsChannels: number;
  topPointsChannel: string | null;
  favoriteChannel: ChannelWatch | null;
  fetchedAt: number;
}

const OVERVIEW_CACHE_TTL_MS = 60_000;
const OVERVIEW_CACHE_MAX = 16;
const overviewCache = new Map<string, OverviewCacheEntry>();

function patchOverviewCache(key: string, patch: Partial<OverviewCacheEntry>): void {
  const existing = overviewCache.get(key) ?? {
    stats: null,
    followers: null,
    createdAt: null,
    roles: null,
    dropsClaimed: null,
    earnedAccolades: [],
    pointsHeld: null,
    pointsChannels: 0,
    topPointsChannel: null,
    favoriteChannel: null,
    fetchedAt: 0,
  };
  overviewCache.set(key, { ...existing, ...patch });
  if (overviewCache.size > OVERVIEW_CACHE_MAX) {
    const oldest = overviewCache.keys().next().value;
    if (oldest !== undefined) overviewCache.delete(oldest);
  }
}

const ProfileOverview = ({
  userId,
  login,
  broadcasterType,
  streamNookUserNumber,
  seventvPaintCount,
  seventvBadgeCount,
  ownedCosmeticsCount,
  isOwnProfile = true,
  hiddenSections = [],
  displayName,
}: ProfileOverviewProps) => {
  const t = useT();
  const fmt = useFormat();
  const cacheKey = `${userId}:${isOwnProfile ? 'own' : 'pub'}`;
  const seeded = overviewCache.get(cacheKey);
  const [stats, setStats] = useState<UserStats | null>(() => seeded?.stats ?? null);
  const [followers, setFollowers] = useState<number | null>(() => seeded?.followers ?? null);
  const [createdAt, setCreatedAt] = useState<string | null>(() => seeded?.createdAt ?? null);
  const [roles, setRoles] = useState<{ isAffiliate: boolean; isPartner: boolean; isStaff: boolean } | null>(() => seeded?.roles ?? null);
  const [dropsClaimed, setDropsClaimed] = useState<number | null>(() => seeded?.dropsClaimed ?? null);
  const [earnedAccolades, setEarnedAccolades] = useState<Set<string>>(() => new Set(seeded?.earnedAccolades ?? []));
  // Real channel-points holdings: the summed current balance across every
  // channel StreamNook has tracked for you (not the auto-collected counter).
  const [pointsHeld, setPointsHeld] = useState<number | null>(() => seeded?.pointsHeld ?? null);
  const [pointsChannels, setPointsChannels] = useState<number>(() => seeded?.pointsChannels ?? 0);
  const [topPointsChannel, setTopPointsChannel] = useState<string | null>(() => seeded?.topPointsChannel ?? null);
  const [favoriteChannel, setFavoriteChannel] = useState<ChannelWatch | null>(() => seeded?.favoriteChannel ?? null);
  const [roast, setRoast] = useState<PickedRoast | null>(null);
  const [showAllAccolades, setShowAllAccolades] = useState(false);

  // Twitch Recap from before joining, as the server counted it, simply counts:
  // it rides along with the tracked stats everywhere they are used (accolades
  // too), with no mark of where it came from.
  const recapHours = Number(stats?.recap_hours ?? 0);
  const hours = (stats?.hours_watched ?? 0) + recapHours;
  const animatedHours = useCountUp(Math.round(hours));

  // The line shown last, so a re-roll never repeats it. It lives as long as this
  // profile is open; reopening starts fresh.
  const lastRoast = useRef<string | null>(null);
  const rerollRoast = () => {
    const picked = pickHoursRoast(hours, t, fmt, Math.random, lastRoast.current);
    lastRoast.current = picked.text;
    setRoast(picked);
  };
  useEffect(() => {
    if (!stats) return;
    const picked = pickHoursRoast((stats.hours_watched ?? 0) + Number(stats.recap_hours ?? 0), t, fmt, Math.random, lastRoast.current);
    lastRoast.current = picked.text;
    setRoast(picked);
  }, [stats, t, fmt]);

  const [prevCacheKey, setPrevCacheKey] = useState(cacheKey);
  if (prevCacheKey !== cacheKey) {
    setPrevCacheKey(cacheKey);
    const next = overviewCache.get(cacheKey);
    setStats(next?.stats ?? null);
    setFollowers(next?.followers ?? null);
    setCreatedAt(next?.createdAt ?? null);
    setRoles(next?.roles ?? null);
    setDropsClaimed(next?.dropsClaimed ?? null);
    setEarnedAccolades(new Set(next?.earnedAccolades ?? []));
    setPointsHeld(next?.pointsHeld ?? null);
    setPointsChannels(next?.pointsChannels ?? 0);
    setTopPointsChannel(next?.topPointsChannel ?? null);
    setFavoriteChannel(next?.favoriteChannel ?? null);
  }

  useEffect(() => {
    let alive = true;
    const cached = overviewCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < OVERVIEW_CACHE_TTL_MS) {
      return () => { alive = false; };
    }
    patchOverviewCache(cacheKey, { fetchedAt: Date.now() });

    getUserStats(userId)
      .then((s) => {
        const resolved = s ?? ({ user_id: userId, channel_points_collected: 0, hours_watched: 0, messages_sent: 0, streams_watched: 0, updated_at: '' } as UserStats);
        patchOverviewCache(cacheKey, { stats: resolved });
        if (alive) setStats(resolved);
      })
      .catch((e) => Logger.error('[ProfileOverview] stats:', e));

    getFavoriteChannel(userId)
      .then((c) => {
        patchOverviewCache(cacheKey, { favoriteChannel: c });
        if (alive) setFavoriteChannel(c);
      })
      .catch(() => {});

    getAccolades(userId)
      .then((ids) => {
        patchOverviewCache(cacheKey, { earnedAccolades: ids });
        if (!alive) return;
        setEarnedAccolades(new Set(ids));
      })
      .catch(() => {});

    invoke<IvrUserSummary | null>('get_ivr_user_summary', { login })
      .then((u) => {
        if (!u) return;
        const nextRoles = {
          isAffiliate: u.is_affiliate,
          isPartner: u.is_partner,
          isStaff: u.is_staff,
        };
        patchOverviewCache(cacheKey, { followers: u.followers, createdAt: u.created_at, roles: nextRoles });
        if (!alive) return;
        setFollowers(u.followers);
        setCreatedAt(u.created_at);
        setRoles(nextRoles);
      })
      .catch((e) => Logger.error('[ProfileOverview] ivr:', e));

    // Live, self-only data tied to the viewer's own session (drops + channel
    // points balances). Skipped when viewing another member's public profile.
    if (isOwnProfile) {
      invoke<InventoryResponse>('get_drops_inventory')
        .then((inv) => {
          // Drops claimed = total awards across the account's permanent
          // earned-drops inventory (a drop can be awarded more than once), the
          // same count the Drops center shows. completed_drops.length undercounts
          // it by collapsing repeats into one.
          const completed = inv?.completed_drops ?? [];
          const total = completed.reduce((sum, d) => sum + (d.total_count || 1), 0);
          patchOverviewCache(cacheKey, { dropsClaimed: total });
          if (alive) setDropsClaimed(total);
        })
        .catch(() => { if (alive) setDropsClaimed(null); });

      const applyBalances = (balances: ChannelPointsBalance[]) => {
        const list = Array.isArray(balances) ? balances : [];
        const held = list.reduce((sum, b) => sum + (b.balance || 0), 0);
        const top = list.reduce<ChannelPointsBalance | null>(
          (best, b) => (b.balance > (best?.balance ?? -1) ? b : best),
          null,
        );
        const topName = top?.channel_name ?? null;
        patchOverviewCache(cacheKey, { pointsHeld: held, pointsChannels: list.length, topPointsChannel: topName });
        if (!alive) return;
        setPointsHeld(held);
        setPointsChannels(list.length);
        setTopPointsChannel(topName);
      };
      // Pull every followed channel's balance so held-points (and the Point
      // Hoarder/Tycoon accolades) reflect the whole account, not just channels
      // watched this session. Falls back to the warm store if the walk fails.
      invoke<ChannelPointsBalance[]>('refresh_followed_channel_points')
        .then(applyBalances)
        .catch(() => {
          invoke<ChannelPointsBalance[]>('get_all_channel_points_balances')
            .then(applyBalances)
            .catch(() => { if (alive) setPointsHeld(null); });
        });
    }

    return () => { alive = false; };
  }, [cacheKey, userId, login, isOwnProfile]);

  const age = describeAccountAge(createdAt, t, fmt);
  const tier = streamNookUserNumber !== null ? getTier(streamNookUserNumber) : null;

  // Account type: trust IVR roles (reliable) over the often-empty
  // broadcaster_type on the user object.
  const accountType = roles?.isStaff
    ? 'staff'
    : roles?.isPartner || broadcasterType === 'partner'
      ? 'partner'
      : roles?.isAffiliate || broadcasterType === 'affiliate'
        ? 'affiliate'
        : 'viewer';

  const cosmeticsTotal = seventvPaintCount + seventvBadgeCount + ownedCosmeticsCount;
  const messages = (stats?.messages_sent ?? 0) + Number(stats?.recap_messages ?? 0);
  const subsGifted = Number(stats?.recap_subs_gifted ?? 0);
  const recapPoints = Number(stats?.recap_points ?? 0);
  const streams = stats?.streams_watched ?? 0;

  const years = age?.years ?? 0;

  // The wall: which accolades this member can still reach, which they hold, and
  // the words each carries for the person looking. YOUR wall is Rust's answer:
  // it counts what every platform counts, saves what you earn (nothing here
  // saves an accolade), shows a locked secret as "???" with its hint, and prints
  // your numbers in the hints. Someone else's is built here from what they show
  // the public: a stat they hid (or one the public view never reads) never shows
  // its number, and locked secrets stay off the wall.
  const ownWall = useOwnAccolades(isOwnProfile ? userId : null);
  const wall: AccoladeWall | null = isOwnProfile
    ? ownWall.wall
    : buildAccoladeWall({
        messages,
        hours,
        streams,
        drops: 0,
        points: 0,
        cosmetics: cosmeticsTotal,
        years,
        member_number: streamNookUserNumber,
        saved: [...earnedAccolades],
        hidden: hiddenSections,
      }, fmt);
  const sortedAccolades = wall?.items ?? [];
  const earnedMedallions = sortedAccolades.filter((a) => a.earned);
  const lockedCount = wall ? wall.total - wall.earned : 0;

  const accentRgb = useContext(ProfileAccentContext);
  const compact = useContext(ProfileCompactContext);
  const flat = useFlat();
  const lowPower = useLowPower();
  const cheap = flat || lowPower;
  const { answer: ownWatchAnswer } = useWatchSection({
    mode: 'owner',
    expectedId: userId,
    active: isOwnProfile && !compact,
  });
  const showUnifiedWatch = isOwnProfile && !compact && ownWatchAnswer?.state === 'shown';
  const hasWatchChannels = showUnifiedWatch && Boolean(ownWatchAnswer.view.channels?.length);
  // A member can hide stats from their PUBLIC profile, one by one; honored only
  // when viewing someone else (the self settings view always shows everything).
  const statHidden = (key: ProfileStatKey) => !isOwnProfile && isStatHidden(hiddenSections, key);
  const twitchShown = !(statHidden('twitch_age') && statHidden('followers') && statHidden('account_type'));
  const lifetimeShown =
    isOwnProfile ||
    !statHidden('messages') ||
    !statHidden('streams') ||
    !statHidden('cosmetics') ||
    (subsGifted > 0 && !statHidden('subs_gifted')) ||
    (Boolean(favoriteChannel) && !statHidden('favorite_channel') && !hasWatchChannels) ||
    Boolean(topPointsChannel) ||
    (streamNookUserNumber !== null && !statHidden('member_rank'));
  const sectionStyle = accentRgb ? { borderColor: `rgba(${accentRgb}, 0.3)` } : undefined;
  const cardCls = compact ? 'chrome-glaze sn-watch-card !p-3.5' : 'chrome-glaze sn-watch-card';
  const gridGap = compact ? 'gap-2' : 'gap-2.5';
  const headMb = compact ? 'mb-3' : 'mb-3.5';
  const twitchLabel = isOwnProfile
    ? t('profile-overview-your-twitch')
    : t('profile-overview-their-twitch', { name: displayName ?? login });
  // In the compact overlay, show only earned accolades by default (it's a public
  // showcase) with an expander for the locked ones, so the wall doesn't dominate.
  const accoladesShown = compact && !showAllAccolades ? earnedMedallions : sortedAccolades;

  // Each section is computed once, then arranged differently per layout:
  // compact (public/preview) is a wide landscape grid; full (Settings) is the
  // unified bento stack. Sections keep their own hide guards.

  // Unified Hours + Watch Analytics lead on own Settings Overview; fallback
  // Hours hero card uses the same chrome-glaze visual language when watch slots
  // are still loading or empty (and on compact/public member cards).
  const heroEl = showUnifiedWatch ? (
    <WatchSection
      answer={ownWatchAnswer}
      mode="owner"
      skin="app"
      cheap={cheap}
      hoursPublic={!isStatHidden(hiddenSections, 'hours')}
      hero={{
        totalHours: animatedHours,
        roast: !statHidden('roast_line') ? (roast?.text ?? null) : null,
        onRerollRoast: rerollRoast,
      }}
    />
  ) : statHidden('hours') ? null : (
    <motion.button
      type="button"
      onClick={compact ? undefined : rerollRoast}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={`w-full text-left transition-colors ${cardCls} ${
        compact ? 'h-full cursor-default' : 'group hover:brightness-[1.03]'
      }`}
      style={sectionStyle}
    >
      <div className={`flex items-center gap-2 ${compact ? 'mb-2' : 'mb-2.5'}`}>
        <Clock size={15} strokeWidth={2.3} style={{ color: 'var(--color-highlight-yellow, #eab308)' }} />
        <span className="text-[15px] font-semibold text-textPrimary leading-tight">
          {t('profile-overview-hours-watched')}
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className={`font-extrabold tracking-[-0.03em] tabular-nums text-textPrimary leading-none ${compact ? 'text-4xl' : 'text-[44px]'}`}>
          {fmt.number(animatedHours)}
        </span>
        <span className="text-sm font-semibold text-textMuted">{t('profile-overview-hours-unit')}</span>
      </div>
      {roast && !statHidden('roast_line') && (
        <div className={`flex items-start justify-between gap-3 ${compact ? 'mt-2' : 'mt-3'}`}>
          <p className={`leading-relaxed text-textSecondary ${compact ? 'text-[12px]' : 'text-[14px]'}`}>
            {roast.text}
          </p>
          {!compact && (
            <span className="mt-0.5 inline-flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.08em] text-textMuted opacity-0 transition-opacity group-hover:opacity-100">
              <Dices size={12} /> {t('profile-overview-tap-for-another')}
            </span>
          )}
        </div>
      )}
    </motion.button>
  );

  const twitchEl = !twitchShown ? null : (
    <div className={cardCls} style={sectionStyle}>
      <div className={`${headMb} flex items-start gap-2.5`}>
        <span className="mt-0.5 inline-flex flex-shrink-0">
          <TwitchGlyph size={16} className="text-[#9146FF]" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="text-[15px] font-semibold leading-tight text-textPrimary">
            {twitchLabel}
          </h4>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-textMuted">
            {isOwnProfile && !compact ? t('profile-overview-account-recap') : t('profile-overview-twitch-account')}
          </span>
        </div>
      </div>
      <motion.div
        variants={containerV}
        initial="hidden"
        animate="show"
        className={`grid grid-cols-2 ${gridGap} ${compact ? '' : 'sm:grid-cols-3'}`}
      >
        {statHidden('twitch_age') ? null : age ? (
          <StatTile icon={Cake} label={t('profile-overview-twitch-age')} value={age.ageLabel} caption={age.caption} color={ICON_COLOR.rose} tooltip={t('profile-overview-joined', { date: age.exact })} />
        ) : (
          <StatTile icon={Cake} label={t('profile-overview-twitch-age')} value={t('profile-overview-unknown')} color={ICON_COLOR.rose} />
        )}
        {!statHidden('followers') && (
          <StatTile
            icon={Users}
            label={t('profile-overview-followers')}
            count={followers ?? undefined}
            value={followers === null ? t('profile-overview-unknown') : undefined}
            color={ICON_COLOR.sky}
          />
        )}
        {!statHidden('account_type') && (
        <div className={compact ? 'col-span-2' : undefined}>
          <StatTile
            glyph={
              accountType === 'partner' || accountType === 'staff' ? (
                <TwitchVerifiedMark size={16} className="text-[#9146FF]" />
              ) : accountType === 'affiliate' ? (
                <TwitchGlyph size={15} className="text-[#9146FF]" />
              ) : (
                <Award size={16} strokeWidth={2.25} style={{ color: ICON_COLOR.violet }} />
              )
            }
            label={t('profile-overview-account-type')}
            value={t(ACCOUNT_TYPE_KEYS[accountType])}
          />
        </div>
        )}
      </motion.div>
      {isOwnProfile && !compact && <RecapProfileYears />}
    </div>
  );

  const lifetimeEl = !lifetimeShown ? null : (
    <div className={cardCls} style={sectionStyle}>
      <div className={`${headMb} flex items-start gap-2.5`}>
        <span className="mt-0.5 inline-flex flex-shrink-0" style={{ color: 'var(--color-highlight-blue, #6aa9ff)' }}>
          <Tv size={16} strokeWidth={2.3} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="text-[15px] font-semibold leading-tight text-textPrimary">
            {t('profile-overview-lifetime')}
          </h4>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-textMuted">
            {t('profile-overview-all-time-activity')}
          </span>
        </div>
      </div>
      <motion.div
        variants={containerV}
        initial="hidden"
        animate="show"
        className={`grid grid-cols-2 ${gridGap} ${compact ? '' : 'sm:grid-cols-3'}`}
      >
        {isOwnProfile && (
          <StatTile
            icon={Coins}
            label={t('profile-overview-channel-points')}
            count={pointsHeld === null && recapPoints === 0 ? undefined : (pointsHeld ?? 0) + recapPoints}
            value={pointsHeld === null && recapPoints === 0 ? t('profile-overview-unknown') : undefined}
            caption={pointsChannels > 0 ? t('profile-overview-across-channels', { count: pointsChannels }) : t('profile-overview-start-tracking')}
            color={ICON_COLOR.amber}
          />
        )}
        {!statHidden('messages') && (
          <StatTile
            icon={MessageSquare}
            label={t('profile-overview-messages-sent')}
            count={messages}
            caption={t('profile-overview-into-the-void')}
            color={ICON_COLOR.green}
          />
        )}
        {!statHidden('streams') && <StatTile icon={Tv} label={t('profile-overview-streams-watched')} count={streams} color={ICON_COLOR.sky} />}
        {subsGifted > 0 && !statHidden('subs_gifted') && (
          <StatTile icon={HandHeart} label={t('profile-overview-subs-gifted')} count={subsGifted} color={ICON_COLOR.violet} />
        )}
        {isOwnProfile && (
          <StatTile
            icon={Gift}
            label={t('profile-overview-drops-claimed')}
            count={dropsClaimed ?? undefined}
            value={dropsClaimed === null ? t('profile-overview-unknown') : undefined}
            color={ICON_COLOR.violet}
          />
        )}
        {!statHidden('cosmetics') && (
          <StatTile
            icon={Palette}
            label={t('profile-overview-cosmetics')}
            count={cosmeticsTotal}
            caption={t('profile-overview-cosmetics-caption', {
              paints: seventvPaintCount,
              badges: seventvBadgeCount,
              owned: ownedCosmeticsCount,
            })}
            color={ICON_COLOR.rose}
          />
        )}
        {favoriteChannel && !statHidden('favorite_channel') && !hasWatchChannels && (
          <StatTile
            icon={Heart}
            label={t('profile-overview-favorite-channel')}
            value={favoriteChannel.channel_name}
            caption={t('profile-overview-favorite-hours', { hours: fmt.number(Math.round(favoriteChannel.minutes / 60)) })}
            color={ICON_COLOR.rose}
          />
        )}
        {topPointsChannel && (
          <StatTile
            icon={Coins}
            label={t('profile-overview-most-points')}
            value={topPointsChannel}
            caption={t('profile-overview-points-banked')}
            color={ICON_COLOR.amber}
          />
        )}
        {streamNookUserNumber !== null && !statHidden('member_rank') && (
          <StatTile
            icon={Sparkles}
            label={t('profile-overview-member-rank')}
            value={`#${fmt.number(streamNookUserNumber)}`}
            caption={tier?.label || t('profile-overview-member')}
            color={ICON_COLOR.slate}
          />
        )}
      </motion.div>
    </div>
  );

  const membershipEl = isOwnProfile ? <MembershipSection userId={userId} /> : null;

  const subsEl = isOwnProfile ? <SubscriptionsSection login={login} /> : null;

  const emotesEl = statHidden('emotes') ? null : <TopEmotesSection userId={userId} />;

  const accoladesEl = statHidden('accolades') || !wall ? null : (
    <div className={cardCls} style={sectionStyle}>
      <div className={`flex items-start gap-2.5 ${compact ? 'mb-3' : 'mb-4'}`}>
        <span className="mt-0.5 inline-flex flex-shrink-0" style={{ color: 'var(--color-highlight-yellow, #eab308)' }}>
          <Trophy size={16} strokeWidth={2.3} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="text-[15px] font-semibold leading-tight text-textPrimary">
            {t('profile-overview-accolades')}
          </h4>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] tabular-nums text-textMuted">
            {t('profile-overview-accolades-unlocked', { earned: wall.earned, total: wall.total })}
          </span>
        </div>
      </div>
      <motion.div
        variants={containerV}
        initial="hidden"
        animate="show"
        className={`grid ${compact ? 'grid-cols-6 gap-2.5 sm:grid-cols-8' : 'grid-cols-4 gap-4 sm:grid-cols-6'}`}
      >
        {accoladesShown.map((a) => (
          <AccoladeMedallion key={a.id} a={a} />
        ))}
      </motion.div>
      {compact && lockedCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAllAccolades((v) => !v)}
          className="mt-3 w-full font-mono text-[10.5px] uppercase tracking-[0.08em] text-textMuted transition-colors hover:text-textPrimary"
        >
          {showAllAccolades
            ? t('profile-overview-show-fewer')
            : t('profile-overview-show-all', { total: wall.total, locked: lockedCount })}
        </button>
      )}
      <div className={`glaze-inset ${compact ? 'mt-3' : 'mt-4'} h-2 overflow-hidden rounded-full`}>
        <div
          className="h-full rounded-full bg-accent/75 transition-[width] duration-700 ease-out"
          style={{ width: `${Math.round((wall.earned / Math.max(1, wall.total)) * 100)}%` }}
        />
      </div>
    </div>
  );

  // Compact (public / preview): the hero (hours) leads full width on the solid
  // content surface (identity + tier emblem live in the overlay's hero band
  // above), then the two stat sections side by side (items-stretch keeps them
  // equal height, no L-gap), then the wide grids full width.
  if (compact) {
    return (
      <div className="space-y-3">
        {heroEl}
        {twitchEl && lifetimeEl ? (
          <div className="grid grid-cols-2 items-stretch gap-3">
            {twitchEl}
            {lifetimeEl}
          </div>
        ) : (
          <>
            {twitchEl}
            {lifetimeEl}
          </>
        )}
        {emotesEl}
        {accoladesEl}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {heroEl}
      {twitchEl}
      {lifetimeEl}
      {emotesEl}
      {accoladesEl}
      {membershipEl}
      {subsEl}
    </div>
  );
};

export default ProfileOverview;
