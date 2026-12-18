import { memo, startTransition, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';
import { useActivityStore } from '../../stores/activityStore';
import { useChatUserStore } from '../../stores/chatUserStore';
import { useAppStore } from '../../stores/AppStore';
import { computePaintStyle } from '../../services/seventvService';
import { ChatBadgeIcons, type ResolvedTwitchBadge } from '../chat/ChatBadgeIcons';
import type { ThirdPartyBadge } from '../../services/badgeService';
import { visibleChatterBadges } from '../../utils/chatterBadges';
import { badgeFoldLimit } from '../../utils/badgeFold';
import type { BadgeOrderRank } from '../../utils/badgeOrder';
import { useBadgeOrder } from '../../hooks/useBadgeOrder';
import { activityHighlightStyle, colorForKind, labelForKind } from '../../utils/activityCategories';
import { PROVIDERS, type ProviderId } from '../../types/providers';
import { ProviderLogo } from '../ProviderLogo';
import { parseKey } from '../../utils/providerKey';
import { CURRENCY_OPTIONS, symbolToCode, convert, formatMoney, preloadRates } from '../../services/currencyService';
import { Coins, SlidersHorizontal, Check } from 'lucide-react';
import { CaretDown, CaretUp } from 'phosphor-react';
import { createPortal } from 'react-dom';
import { Tooltip } from '../ui/Tooltip';
import type { ActivityEvent, ActivityKind } from '../../types/activity';
import { SevenTvAvatar } from '../SevenTvAvatar';
import { sevenTvIdForStream } from '../../services/sevenTvPictures';
import { useProfilePictureSource } from '../../hooks/useProfilePicture';
import { useTwitchIdentity } from '../../utils/avatarCache';
import { boundedSet } from '../../utils/boundedMap';
import { formatWhen } from '../../utils/formatWhen';
import { useT, type TranslateFn } from '../../i18n';

// "combined" = all open sources (each row labeled with its stream); "current" =
// only the active tab. Blended mode forces combined.
type ActivityScope = 'combined' | 'current';

const PROVIDER_EVENT_KINDS: Partial<Record<ProviderId, ActivityKind[]>> = {
  twitch: ['sub', 'resub', 'subgift', 'giftbomb', 'bits', 'raid', 'channelpoints', 'hypetrain', 'stream_online', 'stream_offline'],
  kick: ['sub', 'resub', 'subgift', 'giftbomb', 'follow', 'host'],
  youtube: ['superchat', 'supersticker', 'membership', 'member_milestone', 'subgift', 'giftbomb'],
  tiktok: ['gift', 'like', 'follow', 'share'],
};

const HIDDEN_STORAGE_KEY = 'sn-activity-hidden';
function loadHidden(): Set<string> {
  try {
    const raw = localStorage.getItem(HIDDEN_STORAGE_KEY);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch {
    /* ignore */
  }
  return new Set<string>();
}

function FilterChip({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean;
  color?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-[10px] font-semibold uppercase tracking-wide transition-colors ${
        active ? '' : 'text-textMuted hover:text-textSecondary'
      }`}
      style={active ? { color: color ?? 'var(--color-accent)' } : undefined}
    >
      {children}
    </button>
  );
}

// Cached by source key and persisted to localStorage: some providers' resolves
// can fail, so without it saved events showed no source picture on reopen. The
// live resolve below still refreshes them and covers any new source.
const SOURCE_AVATAR_KEY = 'sn-source-avatars-v1';
const SOURCE_AVATARS_MAX = 256;
function loadSourceAvatars(): Map<string, string> {
  try {
    const raw = localStorage.getItem(SOURCE_AVATAR_KEY);
    const obj = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    return new Map(Object.entries(obj).slice(-SOURCE_AVATARS_MAX));
  } catch {
    return new Map();
  }
}
const sourceAvatarCache = loadSourceAvatars();
function persistSourceAvatars(): void {
  try {
    localStorage.setItem(SOURCE_AVATAR_KEY, JSON.stringify(Object.fromEntries(sourceAvatarCache)));
  } catch {
    /* quota exceeded or storage unavailable; the in-memory cache still works */
  }
}

function SourceAvatar({ provider, login, color }: { provider: ProviderId; login: string; color: string }) {
  const cacheKey = `${provider}:${login.toLowerCase()}`;
  const [url, setUrl] = useState<string | undefined>(() => sourceAvatarCache.get(cacheKey));
  // The broadcaster's cosmetics id: a Twitch login resolves to its id (once
  // per session, and only while 7TV pictures show); a YouTube source is keyed
  // by its UC id already; a Kick slug is not an id 7TV keys on.
  const showsSevenTv = useProfilePictureSource() === 'seventv';
  const twitchId = useTwitchIdentity(provider === 'twitch' && showsSevenTv ? login : null)?.id;
  const sevenTvId = provider === 'twitch' ? twitchId : sevenTvIdForStream({ provider, user_id: login });
  useEffect(() => {
    if (url || !login) return;
    let active = true;
    // Per-provider avatar source: Twitch via Helix, Kick + YouTube from the channel
    // metadata the read adapters already cached at resolve time.
    const resolve = async (): Promise<string | undefined> => {
      if (provider === 'twitch') {
        const info = await invoke<{ profile_image_url?: string }>('get_user_by_login', { login }).catch(() => null);
        return info?.profile_image_url ?? undefined;
      }
      if (provider === 'kick') {
        const m = await invoke<{ profile_pic?: string | null } | null>('get_kick_channel_meta', { slug: login }).catch(() => null);
        return m?.profile_pic ?? undefined;
      }
      if (provider === 'youtube') {
        const m = await invoke<{ profile_pic?: string | null } | null>('get_youtube_channel_meta', { slug: login }).catch(() => null);
        return m?.profile_pic ?? undefined;
      }
      if (provider === 'tiktok') {
        const m = await invoke<{ profile_pic?: string | null } | null>('get_tiktok_channel_meta', { slug: login }).catch(() => null);
        return m?.profile_pic ?? undefined;
      }
      return undefined;
    };
    void resolve().then((u) => {
      if (!u) return;
      boundedSet(sourceAvatarCache, cacheKey, u, SOURCE_AVATARS_MAX);
      persistSourceAvatars();
      if (active) setUrl(u);
    });
    return () => {
      active = false;
    };
  }, [provider, login, url, cacheKey]);

  if (url) {
    return (
      <SevenTvAvatar
        cosmeticsId={sevenTvId}
        px={16}
        src={url}
        alt=""
        loading="lazy"
        className="flex-shrink-0 rounded-full object-cover"
        style={{ height: '1.3em', width: '1.3em' }}
      />
    );
  }
  return (
    <span
      className="inline-block flex-shrink-0 rounded-full"
      style={{ height: '0.7em', width: '0.7em', backgroundColor: color }}
    />
  );
}

function subTierShort(tier?: string): string {
  switch (tier) {
    case '1000':
      return 'T1';
    case '2000':
      return 'T2';
    case '3000':
      return 'T3';
    case 'Prime':
      return 'Prime';
    default:
      return '';
  }
}

function statPill(e: ActivityEvent, targetCurrency: string, t: TranslateFn): string | null {
  switch (e.kind) {
    case 'sub':
    case 'resub': {
      const tierShort = subTierShort(e.tier);
      if (e.months && e.months > 1) {
        return tierShort ? `${e.months}× ${tierShort}` : t('activity-feed-widget-stat-months-sub', { months: e.months });
      }
      return tierShort || null;
    }
    case 'subgift':
      return subTierShort(e.tier) || null;
    case 'raid':
      return e.viewers != null ? t('activity-feed-widget-stat-raiders', { count: e.viewers }) : null;
    case 'bits':
      return e.amount != null ? t('activity-feed-widget-stat-bits', { count: e.amount }) : null;
    case 'superchat':
    case 'supersticker':
    case 'rant': {
      if (e.amount == null) return null;
      const original = `${e.currency ?? ''}${e.amount}`.trim();
      if (!targetCurrency) return original;
      const from = symbolToCode(e.currency);
      if (!from) return original;
      const c = convert(e.amount, from, targetCurrency);
      return c != null ? formatMoney(c, targetCurrency) : original;
    }
    case 'like':
      return e.like_count != null ? t('activity-feed-widget-stat-likes', { count: e.like_count }) : null;
    default:
      return null;
  }
}

function detailFor(e: ActivityEvent): string {
  switch (e.kind) {
    case 'gift':
      return e.gift_name ? `${e.gift_name}${e.gift_count && e.gift_count > 1 ? ` x${e.gift_count}` : ''}` : '';
    case 'channelpoints':
    case 'hypetrain':
      return e.system_text ?? '';
    default:
      return '';
  }
}

const EMPTY_TP_BADGES: ThirdPartyBadge[] = [];

// No avatar: profile-pic fetches were the slow part. 7TV paint and 7TV/third-party
// badges are looked up live from the shared cosmetics store by the chatter's id
// (Twitch = bare id, others namespaced), populated when they chat; Twitch badges
// ride the event itself.
function ActorIdentity({ e, badgeRank }: { e: ActivityEvent; badgeRank: BadgeOrderRank }) {
  const cosmeticsKey = e.actor.id
    ? e.provider !== 'twitch'
      ? `${e.provider}:${e.actor.id}`
      : e.actor.id
    : undefined;
  const paint = useChatUserStore((s) => (cosmeticsKey ? s.users.get(cosmeticsKey)?.paint : undefined));
  const seventvBadge = useChatUserStore((s) => (cosmeticsKey ? s.users.get(cosmeticsKey)?.seventvBadge : undefined));
  const thirdPartyBadges = useChatUserStore((s) =>
    cosmeticsKey ? (s.users.get(cosmeticsKey)?.thirdPartyBadges as ThirdPartyBadge[] | undefined) ?? EMPTY_TP_BADGES : EMPTY_TP_BADGES,
  );
  const paintShadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';
  const showBadges = useAppStore((s) => s.settings.chat_design?.show_badges);
  const showThirdPartyBadges = useAppStore((s) => s.settings.chat_design?.show_third_party_badges);
  const hiddenBadgeProviders = useAppStore((s) => s.settings.chat_design?.hidden_badge_providers);
  const foldLimit = badgeFoldLimit(useAppStore((s) => s.settings.chat_design?.badge_fold_limit));

  const name = e.actor.display_name || e.actor.username || 'Someone';
  const nameStyle = useMemo<CSSProperties>(
    () =>
      paint
        ? (computePaintStyle(paint, e.actor.color, paintShadowMode) as CSSProperties)
        : { color: e.actor.color || undefined },
    [paint, e.actor.color, paintShadowMode],
  );
  const rawTwitchBadges: ResolvedTwitchBadge[] = (e.actor.badges ?? []).map((b) => ({ key: b.key, info: b.info ?? null }));
  const visibleBadges = visibleChatterBadges(
    {
      show_badges: showBadges,
      show_third_party_badges: showThirdPartyBadges,
      hidden_badge_providers: hiddenBadgeProviders,
    },
    rawTwitchBadges,
    seventvBadge,
    thirdPartyBadges,
  );
  const hasBadges = visibleBadges.twitch.length > 0 || !!visibleBadges.seventv || visibleBadges.thirdParty.length > 0;

  return (
    <span className="flex min-w-0 items-center gap-1">
      {e.actor.avatar_url && (
        <SevenTvAvatar
          cosmeticsId={cosmeticsKey}
          px={20}
          src={e.actor.avatar_url}
          alt=""
          className="inline-block flex-shrink-0 rounded-full object-cover"
          style={{ width: '1.35em', height: '1.35em' }}
          onError={(ev) => {
            ev.currentTarget.style.display = 'none';
          }}
        />
      )}
      {hasBadges && (
        <span className="inline-flex flex-shrink-0 items-center gap-0.5 [--sn-badge-scale:0.82]">
          <ChatBadgeIcons
            twitchBadges={visibleBadges.twitch}
            seventvBadge={visibleBadges.seventv}
            thirdPartyBadges={visibleBadges.thirdParty}
            streamNookMemberId={null}
            foldLimit={foldLimit}
            keyPrefix="act"
            rank={badgeRank}
          />
        </span>
      )}
      <span className="truncate font-bold" style={nameStyle}>
        {name}
      </span>
    </span>
  );
}

interface ActivityFeedWidgetProps {
  // Composite source keys ("provider:channel") currently open in this window.
  activeKeys: string[];
  currentKey?: string | null;
  // Blended mode (one streamer across platforms) forces the combined scope.
  blended?: boolean;
  // One line with the latest event instead of the feed; nothing at all until something happens.
  folded?: boolean;
  onFoldedChange?: (folded: boolean) => void;
  // Composite key + bare login -> display name, for the per-row source label.
  sources?: Record<string, string>;
}

const TOP_STICK_PX = 60;
const ACTIVITY_ROWS_STEP = 200;
/** How far above the last drawn row the next step is drawn, so the end is never reached first. */
const REVEAL_AHEAD_PX = 1200;

/** How far down the reader has gone: the oldest row drawn, held by id so events
 *  arriving above never take rows off the bottom while they read. */
interface ActivityReach {
  lastId: string;
  count: number;
}

/** How many of the newest events to draw. At the top that is one step. */
function drawnActivityRows(events: readonly ActivityEvent[], reach: ActivityReach | null): number {
  if (!reach) return Math.min(events.length, ACTIVITY_ROWS_STEP);
  const at = events.findIndex((e) => e.id === reach.lastId);
  return Math.min(events.length, Math.max(ACTIVITY_ROWS_STEP, at === -1 ? reach.count : at + 1));
}

const ActivityRow = memo(function ActivityRow({
  e,
  fontSize,
  multiSource,
  sourceName,
  targetCurrency,
  badgeRank,
  older,
}: {
  e: ActivityEvent;
  fontSize: number;
  multiSource: boolean;
  sourceName?: string;
  targetCurrency: string;
  /** Past the newest step: shown and put away in place, with no entrance or exit. */
  older: boolean;
  /** The viewer's badge order, read once by the list (content-stable, so the memo holds). */
  badgeRank: BadgeOrderRank;
}) {
  const t = useT();
  const provider = PROVIDERS[e.provider];
  // Colored by provider so platforms stay visually separated; the kind is still
  // conveyed by the label, icon and stat pill.
  const color = provider?.color ?? colorForKind(e.kind);
  const time = useMemo(() => {
    try {
      return formatWhen(new Date(e.timestamp), [], { hour: 'numeric', minute: '2-digit' });
    } catch {
      return '';
    }
  }, [e.timestamp]);

  // Provider-colored so the same streamer's Twitch, Kick and YouTube rows are
  // distinguishable in blended mode.
  const sourceLogin = parseKey(e.channel).channel;
  const meta = (
    <span className="ml-auto flex min-w-0 flex-shrink-0 items-center gap-1">
      {multiSource ? (
        <>
          <ProviderLogo provider={e.provider} size={Math.max(10, Math.round(fontSize * 0.78))} />
          <SourceAvatar provider={e.provider} login={sourceLogin} color={provider?.color ?? '#888'} />
          <Tooltip content={sourceName || sourceLogin}>
            <span
              className="max-w-[8em] truncate font-semibold"
              style={{ fontSize: '0.62em', color: provider?.color }}
            >
              {sourceName || sourceLogin}
            </span>
          </Tooltip>
        </>
      ) : (
        <span className="font-semibold uppercase tracking-wide" style={{ fontSize: '0.62em', color: provider?.color }}>
          {provider?.label ?? e.provider}
        </span>
      )}
      <span className="flex-shrink-0 text-textMuted" style={{ fontSize: '0.62em' }}>
        {time}
      </span>
    </span>
  );

  if (e.kind === 'giftbomb') {
    const count = e.gift_count ?? 0;
    const tier = subTierShort(e.tier);
    return (
      <motion.div
        layout
        initial={older ? false : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={older ? undefined : { opacity: 0 }}
        transition={{
          layout: { type: 'spring', stiffness: 500, damping: 40 },
          scale: { type: 'spring', stiffness: 420, damping: 22 },
          opacity: { duration: 0.2 },
        }}
        className="sn-giftbomb-border relative flex items-center gap-2 rounded-lg px-3"
        style={{
          fontSize: `${fontSize}px`,
          minHeight: '3.9em',
          // A plain flex row, so the meta's ml-auto sits right.
          background: `linear-gradient(100deg, ${color}4d, ${color}1a 60%, ${color}08)`,
          ['--sn-bomb-color' as string]: color,
        }}
      >
        <ActorIdentity e={e} badgeRank={badgeRank} />
        <svg
          className="flex-shrink-0"
          style={{ width: '1.25em', height: '1.25em', color }}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 12 20 22 4 22 4 12" />
          <rect x="2" y="7" width="20" height="5" />
          <line x1="12" y1="22" x2="12" y2="7" />
          <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
          <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
        </svg>
        <span className="flex-shrink-0 text-textMuted" style={{ fontSize: '0.85em' }}>
          {t('activity-feed-widget-gifted')}
        </span>
        <span
          className="flex-shrink-0 rounded font-black tabular-nums"
          style={{ fontSize: '1.2em', padding: '0.05em 0.55em', backgroundColor: color, color: '#fff' }}
        >
          {count}
        </span>
        <span className="flex-shrink-0 text-textMuted" style={{ fontSize: '0.85em' }}>
          {e.provider === 'youtube'
            ? t('activity-feed-widget-gifted-memberships', { count })
            : `${t('activity-feed-widget-gifted-subs', { count })}${tier ? ` · ${tier}` : ''}`}
        </span>
        {meta}
      </motion.div>
    );
  }

  if (e.kind === 'gift') {
    const count = e.gift_count ?? 1;
    return (
      <motion.div
        layout
        initial={older ? false : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={older ? undefined : { opacity: 0 }}
        transition={{
          layout: { type: 'spring', stiffness: 500, damping: 40 },
          scale: { type: 'spring', stiffness: 420, damping: 22 },
          opacity: { duration: 0.2 },
        }}
        className="sn-giftbomb-border relative flex items-center gap-2 rounded-lg px-3"
        style={{
          fontSize: `${fontSize}px`,
          minHeight: '3em',
          background: `linear-gradient(100deg, ${color}4d, ${color}1a 60%, ${color}08)`,
          ['--sn-bomb-color' as string]: color,
        }}
      >
        <ActorIdentity e={e} badgeRank={badgeRank} />
        <span className="flex-shrink-0 text-textMuted" style={{ fontSize: '0.85em' }}>
          {t('activity-feed-widget-sent')}
        </span>
        {e.gift_image_url && (
          <Tooltip content={e.gift_name ?? ''}>
            <img
              src={e.gift_image_url}
              alt={e.gift_name ?? ''}
              className="flex-shrink-0"
              style={{ width: '1.9em', height: '1.9em' }}
              onError={(ev) => {
                ev.currentTarget.style.display = 'none';
              }}
            />
          </Tooltip>
        )}
        {e.gift_name && (
          <span className="min-w-0 flex-shrink truncate font-bold" style={{ fontSize: '0.95em' }}>
            {e.gift_name}
          </span>
        )}
        {count > 1 && (
          <span
            className="flex-shrink-0 rounded font-black tabular-nums"
            style={{ fontSize: '1.1em', padding: '0.05em 0.5em', backgroundColor: color, color: '#fff' }}
          >
            {'×'}{count}
          </span>
        )}
        {e.amount != null && e.amount > 0 && (
          <span
            className="flex-shrink-0 rounded font-bold tabular-nums"
            style={{ fontSize: '0.8em', padding: '0.05em 0.45em', backgroundColor: `${color}33`, color: '#fff' }}
          >
            {e.amount} {'\u{1f48e}'}
          </span>
        )}
        {meta}
      </motion.div>
    );
  }

  const isPrime = (e.kind === 'sub' || e.kind === 'resub') && e.tier === 'Prime';
  const pill = isPrime ? null : statPill(e, targetCurrency, t);
  const detail = pill || isPrime ? '' : detailFor(e);

  return (
    <motion.div
      layout
      initial={older ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={older ? undefined : { opacity: 0 }}
      transition={{ layout: { type: 'spring', stiffness: 500, damping: 40 }, opacity: { duration: 0.2 } }}
      className="rounded-md border px-2.5 py-1.5"
      style={{ ...activityHighlightStyle(color), fontSize: `${fontSize}px` }}
    >
      <div className="flex items-center gap-1.5">
        <ActorIdentity e={e} badgeRank={badgeRank} />
        <span className="flex-shrink-0 text-textMuted" style={{ fontSize: '0.85em' }}>
          {labelForKind(e.kind, t)}
        </span>
        {isPrime ? (
          <>
            <span
              className="flex flex-shrink-0 items-center gap-1 font-bold"
              style={{ fontSize: '0.9em', color: '#60a5fa' }}
            >
              <svg style={{ width: '1.15em', height: '1.15em' }} fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M18 5v8a2 2 0 0 1-2 2H4a2.002 2.002 0 0 1-2-2V5l4 3 4-4 4 4 4-3z"
                />
              </svg>
              {t('activity-feed-widget-via-prime')}
            </span>
            {e.months != null && e.months > 1 && (
              <span
                className="flex-shrink-0 rounded font-bold tabular-nums"
                style={{ fontSize: '1em', padding: '0.1em 0.5em', backgroundColor: `${color}33`, color: '#fff' }}
              >
                {t('activity-feed-widget-months', { count: e.months })}
              </span>
            )}
          </>
        ) : pill ? (
          <span
            className="flex-shrink-0 rounded font-bold tabular-nums"
            style={{ fontSize: '1em', padding: '0.1em 0.5em', backgroundColor: `${color}33`, color: '#fff' }}
          >
            {pill}
          </span>
        ) : null}
        {e.streak != null && (
          <span className="flex-shrink-0 text-textMuted" style={{ fontSize: '0.72em' }}>
            {t('activity-feed-widget-streak', { count: e.streak })}
          </span>
        )}
        {detail && (
          <span className="truncate text-textSecondary" style={{ fontSize: '0.85em' }}>
            {detail}
          </span>
        )}
        {meta}
      </div>
      {e.message && (
        <div className="mt-0.5 truncate pl-1 text-textMuted" style={{ fontSize: '0.85em' }}>
          {e.message}
        </div>
      )}
    </motion.div>
  );
});

/** The feed folded to one line: the latest event and how many there were. */
function FoldedActivity({
  latest,
  count,
  targetCurrency,
  badgeRank,
  onOpen,
}: {
  latest: ActivityEvent | null;
  count: number;
  targetCurrency: string;
  badgeRank: BadgeOrderRank;
  onOpen: () => void;
}) {
  const t = useT();
  const gifted = latest && (latest.kind === 'giftbomb' || latest.kind === 'subgift') ? (latest.gift_count ?? 1) : 0;
  const said = !latest
    ? ''
    : gifted > 0
      ? t('activity-feed-widget-folded-subs', { count: gifted })
      : statPill(latest, targetCurrency, t) || detailFor(latest);
  return (
    <AnimatePresence initial={false}>
      {latest && (
        <motion.button
          key="folded-activity"
          type="button"
          onClick={onOpen}
          aria-expanded={false}
          aria-label={t('activity-feed-widget-folded-aria', { count })}
          data-activity-folded=""
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 34, opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="group flex w-full items-center gap-2 overflow-hidden border-t border-borderSubtle bg-background px-3 text-left text-[12.5px] transition-colors hover:bg-textPrimary/[0.04]"
        >
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: colorForKind(latest.kind) }} />
          <motion.span
            key={latest.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="flex min-w-0 flex-1 items-center gap-1.5"
          >
            <ActorIdentity e={latest} badgeRank={badgeRank} />
            <span className="shrink-0 text-textMuted">{gifted > 0 ? t('activity-feed-widget-gifted') : labelForKind(latest.kind, t)}</span>
            {said && <span className="min-w-0 truncate font-semibold text-textPrimary">{said}</span>}
          </motion.span>
          {count > 1 && <span className="shrink-0 text-[11.5px] tabular-nums text-textMuted">{t('activity-feed-widget-new', { count })}</span>}
          <CaretUp size={12} weight="bold" aria-hidden className="shrink-0 text-textMuted transition-colors group-hover:text-textPrimary" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

function ActivityList({
  events,
  fontSize,
  multiSource,
  sources,
  targetCurrency,
  badgeRank,
}: {
  events: ActivityEvent[];
  fontSize: number;
  multiSource: boolean;
  sources?: Record<string, string>;
  targetCurrency: string;
  badgeRank: BadgeOrderRank;
}) {
  const t = useT();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [reach, setReach] = useState<ActivityReach | null>(null);
  const drawn = drawnActivityRows(events, reach);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollTop <= TOP_STICK_PX) el.scrollTop = 0;
  }, [events.length]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop <= TOP_STICK_PX) {
      if (reach) startTransition(() => setReach(null));
      return;
    }
    const nearEnd = el.scrollHeight - el.scrollTop - el.clientHeight < REVEAL_AHEAD_PX;
    if (reach && !(nearEnd && drawn < events.length)) return;
    const count = Math.min(events.length, nearEnd ? drawn + ACTIVITY_ROWS_STEP : drawn);
    if (count > 0) startTransition(() => setReach({ lastId: events[count - 1].id, count }));
  };

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      data-scroll-root=""
      className="scrollbar-thin min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-2"
    >
      {events.length === 0 ? (
        <div className="px-2 py-6 text-center text-xs text-textMuted">
          {t('activity-feed-widget-empty')}
        </div>
      ) : (
        <AnimatePresence initial={false}>
          {events.slice(0, drawn).map((e, i) => (
            <ActivityRow
              key={e.id}
              e={e}
              fontSize={fontSize}
              multiSource={multiSource}
              sourceName={sources?.[e.channel.toLowerCase()] ?? sources?.[e.channel]}
              targetCurrency={targetCurrency}
              badgeRank={badgeRank}
              older={i >= ACTIVITY_ROWS_STEP}
            />
          ))}
        </AnimatePresence>
      )}
    </div>
  );
}

export const ActivityFeedWidget = memo(function ActivityFeedWidget({
  activeKeys,
  currentKey,
  blended,
  folded = false,
  onFoldedChange,
  sources,
}: ActivityFeedWidgetProps) {
  const t = useT();
  const events = useActivityStore((s) => s.events);
  const fontSize = useAppStore((s) => s.settings.chat_design?.activity_font_size) ?? 14;
  const badgeRank = useBadgeOrder();

  const [scope, setScope] = useState<ActivityScope>('combined');
  const [hidden, setHidden] = useState<Set<string>>(loadHidden);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterPos, setFilterPos] = useState<{ right: number; bottom: number } | null>(null);
  const filterBtnRef = useRef<HTMLButtonElement>(null);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [currencyPos, setCurrencyPos] = useState<{ right: number; bottom: number } | null>(null);
  const currencyBtnRef = useRef<HTMLButtonElement>(null);
  const toggleHidden = (provider: ProviderId, kind: ActivityKind) => {
    const k = `${provider}:${kind}`;
    const next = loadHidden();
    if (hidden.has(k)) next.delete(k);
    else next.add(k);
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
  };
  const openProviders = useMemo(() => {
    const seen = new Set<ProviderId>();
    for (const k of activeKeys) {
      const p = parseKey(k).provider as ProviderId;
      if (PROVIDER_EVENT_KINDS[p]) seen.add(p);
    }
    return [...seen];
  }, [activeKeys]);

  // Reload the per-provider filter when a Go Live profile is applied (it writes the
  // hidden set to localStorage from the title bar) or another window changes it.
  useEffect(() => {
    const reload = () => setHidden(loadHidden());
    const onStorage = (e: StorageEvent) => {
      if (e.key === HIDDEN_STORAGE_KEY) reload();
    };
    window.addEventListener('sn-activity-hidden-changed', reload);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('sn-activity-hidden-changed', reload);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  // Optional target currency for Super Chats (persisted): convert every super chat
  // to this currency. '' = off (show the original). Rates load lazily on selection.
  const [targetCurrency, setTargetCurrency] = useState(() => localStorage.getItem('sn_superchat_currency') || '');
  useEffect(() => {
    if (targetCurrency) preloadRates();
  }, [targetCurrency]);
  const effectiveScope: ActivityScope = blended ? 'combined' : scope;
  const shownKeys = useMemo(() => {
    if (effectiveScope === 'current' && currentKey) return [currentKey.toLowerCase()];
    return activeKeys.map((k) => k.toLowerCase());
  }, [effectiveScope, currentKey, activeKeys]);
  const shownSet = useMemo(() => new Set(shownKeys), [shownKeys]);
  const multiSource = shownKeys.length > 1;
  const showScopeToggle = !blended && activeKeys.length > 1;

  // Two-click purge of the SHOWN sources' history. Clears the in-memory feed AND
  // the persisted store; sources not currently shown keep their saved history.
  const [confirmPurge, setConfirmPurge] = useState(false);
  const purgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (purgeTimer.current) clearTimeout(purgeTimer.current); }, []);
  const handlePurge = () => {
    if (confirmPurge) {
      if (purgeTimer.current) clearTimeout(purgeTimer.current);
      setConfirmPurge(false);
      useActivityStore.getState().purgeChannels(shownKeys);
    } else {
      setConfirmPurge(true);
      purgeTimer.current = setTimeout(() => setConfirmPurge(false), 3000);
    }
  };

  const visible = useMemo(
    () =>
      events.filter(
        (e) => shownSet.has(e.channel.toLowerCase()) && !hidden.has(`${e.provider}:${e.kind}`),
      ),
    [events, shownSet, hidden],
  );

  // Folded, only what happened since this window opened counts: yesterday's subs are
  // history, not news.
  const [openedAt] = useState(() => Date.now());
  const fresh = folded ? visible.filter((e) => Date.parse(e.timestamp) >= openedAt) : [];
  if (folded) {
    return (
      <FoldedActivity
        latest={fresh[0] ?? null}
        count={fresh.length}
        targetCurrency={targetCurrency}
        badgeRank={badgeRank}
        onOpen={() => onFoldedChange?.(false)}
      />
    );
  }

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="flex items-center gap-3 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
        {onFoldedChange ? (
          <Tooltip content={t('activity-feed-widget-fold-tip')}>
            <button
              type="button"
              onClick={() => onFoldedChange(true)}
              aria-expanded
              className="-ml-1 flex items-center gap-1.5 rounded px-1 uppercase tracking-wide transition-colors hover:text-textPrimary"
            >
              <CaretDown size={12} weight="bold" aria-hidden />
              {t('activity-feed-widget-title')}
            </button>
          </Tooltip>
        ) : (
          <span>{t('activity-feed-widget-title')}</span>
        )}
        {showScopeToggle && (
          <div className="flex items-center gap-2">
            <FilterChip active={scope === 'combined'} onClick={() => setScope('combined')}>
              {t('common-all')}
            </FilterChip>
            <FilterChip active={scope === 'current'} onClick={() => setScope('current')}>
              {t('activity-feed-widget-this-stream')}
            </FilterChip>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          {/* Themed picker instead of a native select, whose popup WebView2 renders unstyled. */}
          <Tooltip content={t('activity-feed-widget-currency-tip')}>
            <button
              ref={currencyBtnRef}
              type="button"
              onClick={() => {
                const r = currencyBtnRef.current?.getBoundingClientRect();
                if (r) {
                  setCurrencyPos({ right: window.innerWidth - r.right, bottom: window.innerHeight - r.top + 6 });
                }
                setCurrencyOpen((v) => !v);
              }}
              className={`flex items-center gap-1 transition-colors ${
                targetCurrency || currencyOpen ? 'text-accent' : 'text-textMuted hover:text-textSecondary'
              }`}
            >
              <Coins size={12} className="flex-shrink-0" />
              <span className="text-[10px] font-semibold normal-case tracking-normal">{t('activity-feed-widget-super-chat')}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wide">{targetCurrency || t('activity-feed-widget-original')}</span>
              <svg
                className={`h-2.5 w-2.5 transition-transform ${currencyOpen ? 'rotate-180' : ''}`}
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M5.3 7.3a1 1 0 011.4 0L10 10.6l3.3-3.3a1 1 0 111.4 1.4l-4 4a1 1 0 01-1.4 0l-4-4a1 1 0 010-1.4z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </Tooltip>
          {openProviders.length > 0 && (
            <Tooltip content={t('activity-feed-widget-filter-tip')}>
              <button
                ref={filterBtnRef}
                type="button"
                onClick={() => {
                  const r = filterBtnRef.current?.getBoundingClientRect();
                  if (r) {
                    setFilterPos({ right: window.innerWidth - r.right, bottom: window.innerHeight - r.top + 6 });
                  }
                  setFilterOpen((v) => !v);
                }}
                className={`flex flex-shrink-0 items-center transition-colors ${
                  filterOpen || hidden.size > 0 ? 'text-accent' : 'text-textMuted hover:text-textSecondary'
                }`}
              >
                <SlidersHorizontal size={13} />
              </button>
            </Tooltip>
          )}
          <span>{visible.length}</span>
          {visible.length > 0 && (
            <Tooltip content={confirmPurge ? t('activity-feed-widget-clear-confirm-tip') : t('activity-feed-widget-clear-tip')}>
              <button
                type="button"
                onClick={handlePurge}
                className="flex-shrink-0 transition-colors hover:text-red-400"
              >
                {confirmPurge ? (
                  <span className="text-[10px] font-semibold normal-case text-red-400">{t('activity-feed-widget-clear-confirm')}</span>
                ) : (
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                )}
              </button>
            </Tooltip>
          )}
        </div>
      </div>
      {currencyOpen && currencyPos && createPortal(
        <>
          <div className="fixed inset-0 z-[1000]" onClick={() => setCurrencyOpen(false)} />
          <div
            // The menu glass without its live blur, which flickers over the feed.
            className="glass-flyout no-live-blur fixed z-[1001] max-h-[60vh] w-28 overflow-y-auto rounded-xl scrollbar-thin"
            style={{ right: currencyPos.right, bottom: currencyPos.bottom }}
          >
            {['', ...CURRENCY_OPTIONS].map((c) => {
              const selected = targetCurrency === c;
              return (
                <button
                  key={c || 'orig'}
                  type="button"
                  onClick={() => {
                    setTargetCurrency(c);
                    try {
                      localStorage.setItem('sn_superchat_currency', c);
                    } catch {
                      /* ignore */
                    }
                    setCurrencyOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-xs transition-colors ${
                    selected ? 'bg-white/[0.08] text-textPrimary' : 'text-textSecondary hover:bg-white/[0.06] hover:text-textPrimary'
                  }`}
                >
                  <span className="font-semibold uppercase tracking-wide">{c || t('activity-feed-widget-original')}</span>
                  {selected && <Check size={13} className="flex-shrink-0 text-accent" />}
                </button>
              );
            })}
          </div>
        </>,
        document.body,
      )}
      {filterOpen && filterPos && createPortal(
        <>
          <div className="fixed inset-0 z-[1000]" onClick={() => setFilterOpen(false)} />
          <div
            // The menu glass without its live blur, which flickers over the feed.
            className="glass-flyout no-live-blur fixed z-[1001] max-h-[60vh] w-56 overflow-y-auto rounded-xl scrollbar-thin"
            style={{ right: filterPos.right, bottom: filterPos.bottom }}
          >
            <div className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wider text-white/50">
              {t('activity-feed-widget-show-in-activity')}
            </div>
            {openProviders.map((p) => (
              <div key={p} className="mb-1.5">
                <div className="mb-0.5 flex items-center gap-1.5 px-1">
                  <ProviderLogo provider={p} size={12} />
                  <span className="text-[11px] font-semibold" style={{ color: PROVIDERS[p].color }}>
                    {PROVIDERS[p].label}
                  </span>
                </div>
                {(PROVIDER_EVENT_KINDS[p] ?? []).map((kind) => {
                  const shown = !hidden.has(`${p}:${kind}`);
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => toggleHidden(p, kind)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs hover:bg-white/[0.06]"
                    >
                      <span
                        className={`flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-sm border ${
                          shown ? 'border-accent bg-accent' : 'border-borderLight'
                        }`}
                      >
                        {shown && (
                          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="#000" strokeWidth="2.5">
                            <path d="M2 6.5l2.5 2.5L10 3" />
                          </svg>
                        )}
                      </span>
                      <span className={`capitalize ${shown ? 'text-textSecondary' : 'text-textMuted line-through'}`}>
                        {labelForKind(kind, t)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </>,
        document.body,
      )}
      <ActivityList
        events={visible}
        fontSize={fontSize}
        multiSource={multiSource}
        sources={sources}
        targetCurrency={targetCurrency}
        badgeRank={badgeRank}
      />
    </div>
  );
});
