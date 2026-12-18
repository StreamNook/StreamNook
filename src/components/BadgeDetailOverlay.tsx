import { X, Gift, ChevronLeft, ChevronRight, Users, Clock, ArrowUpRight, Radio } from 'lucide-react';
import { ExternalAnchor } from './ui/ExternalAnchor';
import { createContext, useContext, useEffect, useState, useMemo, useCallback, type JSX, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useAppStore } from '../stores/AppStore';
import type { DropCampaign as LiveDropCampaign, TwitchStream } from '../types';
import ChannelPickerModal from './drops/ChannelPickerModal';
import { parseBadgeForLinks, type ParsedBadgeLink } from '../services/badgeParsingService';
import { Tooltip } from './ui/Tooltip';
import { motion, AnimatePresence } from 'framer-motion';
import { BadgeChannelChip } from './badge/BadgeChannelChip';
import { BadgeChannelCard } from './badge/BadgeChannelCard';
import { BadgeCategoryCard } from './badge/BadgeCategoryCard';
import { BadgeSiblingChips } from './badge/BadgeSiblingChips';
import { BadgeEligibleCategories } from './badge/BadgeEligibleCategories';
import { addedLabelFor, latestOnly, type AddedMap } from './badge/badgeAddedOrder';
import { SharpBadgeImg } from './badge/SharpBadgeImg';
import {
  parseBadgeGuideLayout,
  type GuideProseBlock,
  type GuideSectionIcon,
} from './badge/badgeProseLayout';

import { Logger } from '../utils/logger';
import { decodeHtmlEntities, proseRangeYear, yearlessFullMonthRange } from '../utils/badgeWindow';
import {
  getBadgeEarnGuide,
  getBadgeStanding,
  getBadgeWindow,
  getLastStanding,
  windowStatusAt,
  type BadgeArt,
  type BadgeStanding,
  type EarnGuide,
  type WindowRun,
} from '../services/badgeStanding';
import { extractChannelLogins, splitChannelMentions } from '../utils/badgeChannels';
import { dedupeResolvedLinks } from '../utils/badgeLinks';
import { resolveWatchPlaces, type PlaceCategory, type PlaceChannel } from '../services/watchPlaces';
import { BADGE_LOAD_FAILED_KEY, BADGE_NOT_FOUND_KEY } from '../utils/badgeLinkOpen';
import type { SelectedBadge } from './BadgeDetailSlot';
import { formatWhen } from '../utils/formatWhen';
import { useT } from '../i18n';
import {
  ArrowRight,
  Bell,
  BellSlash,
  Broadcast,
  CalendarBlank,
  Gift as PhosphorGift,
  Info,
  Sparkle,
  TrendUp,
  Trophy,
  WarningCircle,
} from 'phosphor-react';
import {
  formatReminderTime,
  formatRemainingShort,
  getBadgeReminderStatus,
  setBadgeReminderTracked,
  type BadgeReminderStatus,
} from '../services/badgeReminders';

// The sibling-list heading, from our enrichment or from badgebase. Everything
// after it (up to the next blank line) is the list of related event badges.
const SIBLING_MARKER =
  /(?:Also part of this event|Other badges related to this event|You can also check out the other badges from this event):\s*/i;
const WINDOW_LINE = /(?:Event duration|Event time):\s*(.+)/i;

const CHIP_ACTIVE = 'bg-success/15 text-success ring-1 ring-success/30';
const CHIP_UPCOMING = 'bg-info/15 text-info ring-1 ring-info/30';

function dedupeProseBlocks(text: string): string {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const raw of text.split(/\n{2,}/)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      kept.push(trimmed);
    }
  }
  return kept.join('\n\n');
}

function parseBadgeMore(
  moreInfo: string,
  enrichmentRelated?: string | null,
): { earnProse: string; window: string | null; siblingText: string } {
  const idx = moreInfo.search(SIBLING_MARKER);
  const before = idx === -1 ? moreInfo : moreInfo.slice(0, idx);
  const afterRaw = idx === -1 ? '' : moreInfo.slice(idx).replace(SIBLING_MARKER, '');
  const siblingText = (enrichmentRelated || afterRaw).trim().split(/\n\n/)[0];
  const winMatch = before.match(WINDOW_LINE);
  const earnProse = dedupeProseBlocks(before.replace(WINDOW_LINE, '').replace(/\n{3,}/g, '\n\n').trim());
  return { earnProse, window: winMatch ? winMatch[1].trim() : null, siblingText };
}

function SectionIcon({ kind }: { kind: GuideSectionIcon }) {
  const cls = 'text-accent shrink-0';
  switch (kind) {
    case 'channels':
      return <Broadcast size={15} weight="duotone" className={cls} aria-hidden />;
    case 'counter':
      return <TrendUp size={15} weight="duotone" className={cls} aria-hidden />;
    case 'earn':
      return <PhosphorGift size={15} weight="duotone" className={cls} aria-hidden />;
    case 'schedule':
      return <CalendarBlank size={15} weight="duotone" className={cls} aria-hidden />;
    default:
      return <Info size={15} weight="duotone" className={cls} aria-hidden />;
  }
}

const MONTHS_LC = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

// Rewrite "Month D, YYYY at HH:MM UTC" to the viewer's local time so badge text
// never shows a raw UTC time.
function localizeUtcInText(text: string): string {
  const re = new RegExp(
    `\\b(${MONTHS_LC.join('|')})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\s+at\\s+(\\d{1,2}):(\\d{2})\\s*UTC\\b`,
    'gi',
  );
  return text.replace(re, (full, mon, day, year, hh, mm) => {
    const mi = MONTHS_LC.indexOf(String(mon).toLowerCase());
    if (mi < 0) return full;
    const d = new Date(Date.UTC(+year, mi, +day, +hh, +mm));
    if (Number.isNaN(d.getTime())) return full;
    return formatWhen(d, undefined, {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  });
}

interface DropCampaign {
  id: string;
  name: string;
  game_name: string;
  game_id: string;
}

interface InventoryItem {
  campaign: DropCampaign;
  status: string;
}

interface InventoryResponse {
  items: InventoryItem[];
}

interface BadgeVersion {
  id: string;
  image_url_1x: string;
  image_url_2x: string;
  image_url_4x: string;
  title: string;
  description: string;
  click_action: string | null;
  click_url: string | null;
}

interface EnrichmentData {
  how_to_earn?: string | null;
  action?: string | null;
  highlight?: string | null;
  caveats?: string | null;
  related?: string | null;
  footnote?: string | null;
  distribution?: string | null;
  /// Exact Twitch category from the badge's Drops campaign. Authoritative, so it
  /// beats guessing a name out of the prose.
  category?: string | null;
  /// Logins of the specific channels the badge names, already validated by the
  /// relay. Preferred over reading them back out of the prose.
  channels?: string[] | null;
  starts_utc?: string | null;
  ends_utc?: string | null;
}

interface BadgeMetadata {
  date_added: string | null;
  usage_stats: string | null;
  more_info: string | null;
  enrichment?: EnrichmentData | null;
  info_url: string;
}

// A link whose name came from the Drops campaign rather than from prose, so it
// is searched first and ahead of any name guessed out of the copy.
type LinkCandidate = ParsedBadgeLink & { authoritative?: boolean };

// A refined badge link that also carries the category's box art and viewers for
// its card and the id Twitch resolved it to, which is what identity is judged on.
type DisplayLink = ParsedBadgeLink & { boxArtUrl?: string; categoryId?: string; viewersLine?: string };

interface BadgeDetailOverlayProps {
  selected: NonNullable<SelectedBadge>;
  onClose: () => void;
  onBack: () => void;
  /** Try again on a failed link placeholder; the owner reads the list again. */
  onRetry: (key: string) => void;
  /** Optional sibling-tier navigation when clicking a related event badge. */
  onSelectBadge?: (badge: BadgeVersion, setId: string) => void;
}

// Two places in the frame belong to whatever fills it: the title row in the header (between Back and
// Close) and the root, where a modal has to sit beside the card, not inside its transform. The frame
// holds the elements; the body that mounts with a badge, and the link placeholder, draw into them.
interface FrameSlots {
  heading: HTMLElement | null;
  root: HTMLElement | null;
}
const FrameSlotsContext = createContext<FrameSlots>({ heading: null, root: null });

/** Draws `children` as the header's title row. Nothing until the frame has mounted its slot. */
function Heading({ children }: { children: ReactNode }) {
  const { heading } = useContext(FrameSlotsContext);
  return heading ? createPortal(children, heading) : null;
}

function BadgeLinkBody({
  linkKey,
  state,
  retry,
  onRetry,
}: {
  linkKey: string;
  state: 'loading' | 'missing' | 'failed';
  retry: boolean;
  onRetry: (key: string) => void;
}) {
  const t = useT();
  // A read the person started with Try again keeps the failed line and its button mounted (the
  // button is only aria-disabled) until it answers, so keyboard focus is not lost. The mark comes
  // from the slot, so a new link's placeholder shows its own loading body.
  const retrying = state === 'loading' && retry;
  const showFailed = state === 'failed' || retrying;
  const showLoading = state === 'loading' && !retrying;

  return (
    <>
      <Heading>
        <div>
          {showLoading ? (
            <>
              <div aria-hidden="true" className="h-7 w-48 animate-pulse rounded-md bg-white/10" />
              <span className="sr-only">{t('badge-detail-overlay-loading')}</span>
            </>
          ) : (
            <h2 className="text-xl font-bold text-textPrimary">{t('badge-detail-overlay-badge-link')}</h2>
          )}
          <p className="text-sm text-accent">{t('badge-detail-overlay-kind')}</p>
        </div>
      </Heading>
      <div className="max-w-3xl mx-auto space-y-8">
        {showLoading && (
          <div aria-hidden="true" className="flex items-end gap-4">
            <div className="h-[104px] w-[104px] animate-pulse rounded-lg bg-white/10" />
            <div className="h-[60px] w-[60px] animate-pulse rounded-lg bg-white/10" />
            <div className="h-[34px] w-[34px] animate-pulse rounded-lg bg-white/10" />
          </div>
        )}
        {state === 'missing' && <p className="text-sm text-textSecondary">{t(BADGE_NOT_FOUND_KEY)}</p>}
        {showFailed && (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-textSecondary">{t(BADGE_LOAD_FAILED_KEY)}</p>
            <button
              type="button"
              aria-disabled={retrying}
              onClick={() => {
                if (retrying) return;
                onRetry(linkKey);
              }}
              className="rounded-lg bg-glass px-3 py-1.5 text-sm font-medium text-textPrimary transition-colors hover:bg-glass/80 aria-disabled:opacity-60"
            >
              {t('common-try-again')}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

/** The frame every state of the badge detail shares. It stays mounted when a link placeholder fills with its badge, so the card does not move. */
const BadgeDetailOverlay = ({ selected, onClose, onBack, onRetry, onSelectBadge }: BadgeDetailOverlayProps) => {
  const t = useT();
  const [heading, setHeading] = useState<HTMLElement | null>(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const slots = useMemo(() => ({ heading, root }), [heading, root]);

  return (
    <motion.div
      ref={setRoot}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xl"
    >
      <div
        className="absolute inset-0 group-hover:pointer-events-none"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className="sn-light-off liquid-glass-panel w-[90vw] max-h-[85vh] min-h-[min(32rem,85vh)] max-w-5xl flex flex-col relative z-10 overflow-hidden"
      >
        <div className="flex items-center justify-between p-4 border-b border-borderSubtle">
          <div className="flex items-center gap-3">
            <Tooltip content={t('badge-detail-overlay-back')} side="bottom">
              <button
                onClick={onBack}
                className="chrome-glaze nav-flipper-btn"
                aria-label={t('badge-detail-overlay-back')}
              >
                <ChevronLeft size={20} />
              </button>
            </Tooltip>
            <div ref={setHeading} />
          </div>
          <Tooltip content={t('common-close')} side="bottom">
            <button
              onClick={onClose}
              className="p-2 hover:bg-glass rounded-lg transition-colors"
              aria-label={t('common-close')}
            >
              <X size={20} className="text-textSecondary" />
            </button>
          </Tooltip>
        </div>

        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          <FrameSlotsContext.Provider value={slots}>
            {selected.kind === 'badge' ? (
              <BadgeDetailBody
                badge={selected.badge}
                setId={selected.setId}
                onClose={onClose}
                onSelectBadge={onSelectBadge}
              />
            ) : (
              <BadgeLinkBody linkKey={selected.key} state={selected.state} retry={selected.retry === true} onRetry={onRetry} />
            )}
          </FrameSlotsContext.Provider>
        </div>
      </motion.div>
    </motion.div>
  );
};

interface BadgeDetailBodyProps {
  badge: BadgeVersion;
  setId: string;
  onClose: () => void;
  onSelectBadge?: (badge: BadgeVersion, setId: string) => void;
}

// Everything that reads the badge. It mounts only with a badge, so none of it needs a placeholder branch.
const BadgeDetailBody = ({ badge, setId, onClose, onSelectBadge }: BadgeDetailBodyProps) => {
  const t = useT();
  const { root } = useContext(FrameSlotsContext);
  const [badgeBaseInfo, setBadgeBaseInfo] = useState<BadgeMetadata | null>(null);
  const [windowRuns, setWindowRuns] = useState<WindowRun[] | null>(null);
  const [loadingBadgeBase, setLoadingBadgeBase] = useState(true);
  const [techOpen, setTechOpen] = useState(false);
  const [refinedLinks, setRefinedLinks] = useState<DisplayLink[] | null>(null);
  const [loadingCategories, setLoadingCategories] = useState(false);
  // What to do, how long, where: Rust reads the viewer's live Drops list
  // first and the relay's campaign requirement otherwise.
  const [earnGuide, setEarnGuide] = useState<EarnGuide | null>(null);

  // Navigation actions only, so no store subscription at all: read them once
  // (stable for the store's lifetime) instead of re-rendering on every write.
  const { navigateToCategoryByName, openDropsWithSearch, setShowBadgesOverlay, startStream } =
    useAppStore.getState();

  // Deep links for the badge. The campaign category is used verbatim when the
  // relay supplied one; the prose parser is a fallback for badges without a
  // campaign, and its heuristics reject names carrying punctuation or accents
  // (e.g. "MARVEL TOKON: Fighting Souls").
  const parsedLinks = useMemo<LinkCandidate[]>(() => {
    const fromProse = parseBadgeForLinks(badge.description, badgeBaseInfo?.more_info ?? undefined);
    const campaignCategory = (earnGuide?.category ?? badgeBaseInfo?.enrichment?.category)?.trim();
    if (!campaignCategory) return fromProse;
    return [
      {
        type: 'category' as const,
        name: campaignCategory,
        originalText: campaignCategory,
        authoritative: true,
      },
      ...fromProse.filter(
        (l) => l.type !== 'category' || l.name.toLowerCase() !== campaignCategory.toLowerCase()
      ),
    ];
  }, [badge.description, badgeBaseInfo?.more_info, badgeBaseInfo?.enrichment?.category, earnGuide?.category]);

  const refineLinks = useCallback(async (links: LinkCandidate[], isCurrent: () => boolean) => {
    if (links.length === 0) {
      if (isCurrent()) {
        setRefinedLinks([]);
        setLoadingCategories(false);
      }
      return;
    }

    setRefinedLinks(null);
    setLoadingCategories(true);
    const validLinks: DisplayLink[] = [];

    // Rust resolves every category name at once (services/watch_places.rs):
    // Twitch's spelling, box art and viewers, or no card for a name Twitch
    // cannot place. A failed call keeps the names as parsed.
    const categoryNames = links.filter((l) => l.type === 'category').map((l) => l.name.trim());
    let places: PlaceCategory[] | null = null;
    if (categoryNames.length > 0) {
      try {
        places = (await resolveWatchPlaces(categoryNames, [])).categories;
      } catch (error) {
        Logger.warn('[BadgeDetail] Failed to resolve categories:', error);
      }
    }

    // Load active campaigns once for drops-event validation: checking active
    // campaigns (not only in-progress inventory) catches campaigns the viewer
    // has not started yet, while still refusing dead links when Twitch has no
    // active campaign for the badge.
    let dropsCampaigns: DropCampaign[] | null = null;
    if (links.some((l) => l.type === 'drops')) {
      try {
        const active = await invoke<DropCampaign[]>('get_active_drop_campaigns');
        if (Array.isArray(active) && active.length > 0) {
          dropsCampaigns = active;
        }
      } catch (error) {
        Logger.debug('[BadgeDetail] Active drop campaigns unavailable, trying inventory:', error);
      }
      if (!dropsCampaigns) {
        try {
          const inventory = await invoke<InventoryResponse>('get_drops_inventory');
          if (inventory?.items?.length) {
            dropsCampaigns = inventory.items.map((item) => item.campaign);
          }
        } catch (error) {
          Logger.warn('[BadgeDetail] Failed to load drops campaigns for validation:', error);
        }
      }
    }

    for (const link of links) {
      if (link.type === 'category') {
        if (!places) {
          validLinks.push(link);
          continue;
        }
        const place = places.find((p) => p.query === link.name.trim());
        if (place) {
          validLinks.push({
            ...link,
            name: place.name,
            boxArtUrl: place.box_art_url ?? undefined,
            categoryId: place.id ?? undefined,
            viewersLine: place.viewers_line ?? undefined,
          });
        }
      } else if (link.type === 'drops') {
        if (dropsCampaigns && dropsCampaigns.length > 0) {
          const searchLower = link.name.trim().toLowerCase();

          const matchingCampaign = searchLower
            ? dropsCampaigns.find((campaign) => {
                const campaignLower = (campaign.name || '').trim().toLowerCase();
                const gameLower = (campaign.game_name || '').trim().toLowerCase();

                return (
                  (campaignLower.length > 0 &&
                    (campaignLower.includes(searchLower) || searchLower.includes(campaignLower))) ||
                  (gameLower.length > 0 &&
                    (gameLower.includes(searchLower) || searchLower.includes(gameLower)))
                );
              })
            : undefined;

          if (matchingCampaign) {
            Logger.debug(`[BadgeDetail] Refined drops: "${link.name}" → "${matchingCampaign.name}"`);

            validLinks.push({
              ...link,
              name: matchingCampaign.name,
            });
          } else {
            Logger.debug(`[BadgeDetail] No matching drops campaign found for "${link.name}", skipping`);
          }
        } else {
          Logger.debug(`[BadgeDetail] No drops campaigns available to validate "${link.name}", skipping`);
        }
      }
    }

    if (isCurrent()) {
      setRefinedLinks(dedupeResolvedLinks(validLinks));
      setLoadingCategories(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    if (parsedLinks.length > 0) {
      void refineLinks(parsedLinks, () => alive);
    } else {
      setRefinedLinks([]);
      setLoadingCategories(false);
    }
    return () => {
      alive = false;
    };
  }, [parsedLinks, refineLinks]);

  // Once Twitch validation finishes (`refinedLinks !== null`), render only the
  // links that actually resolved: never fall back to rejected prose guesses
  // (e.g. a dead "View the drops campaign" card when no campaign exists).
  // While still resolving, show only authoritative campaign-backed links.
  const displayLinks: DisplayLink[] =
    refinedLinks !== null
      ? refinedLinks
      : dedupeResolvedLinks(parsedLinks.filter((l) => l.authoritative));

  const handleLinkClick = (link: ParsedBadgeLink) => {
    setShowBadgesOverlay(false);
    onClose();

    if (link.type === 'category') {
      navigateToCategoryByName(link.name);
    } else if (link.type === 'drops') {
      openDropsWithSearch(link.name);
    }
  };

  // Open a streamer's channel exactly like everywhere else in the app: close the
  // badge overlays first, then hand startStream the stream info so it loads with
  // all the usual services (player, chat, metadata) rather than a half-state.
  const handleWatchChannel = (login: string, streamInfo?: TwitchStream) => {
    setShowBadgesOverlay(false);
    onClose();
    void startStream(login, streamInfo);
  };

  useEffect(() => {
    const fetchBadgeBaseInfo = async () => {
      try {
        setLoadingBadgeBase(true);
        const info = await invoke<BadgeMetadata>('fetch_badge_metadata', {
          badgeSetId: setId,
          badgeVersion: badge.id,
        });
        setBadgeBaseInfo(info);
      } catch (error) {
        Logger.warn('[BadgeDetail] Failed to fetch BadgeBase info:', error);
      } finally {
        setLoadingBadgeBase(false);
      }
      // After the fetch, which may have just cached the metadata the window is
      // resolved from.
      getBadgeWindow(setId, badge.id).then(setWindowRuns).catch(() => {});
    };

    fetchBadgeBaseInfo();
  }, [setId, badge.id]);

  // The Drops campaign awarding this badge right now, matched in Rust. An
  // allow-listed one gets the same live channel picker as the Drops center.
  const [liveCampaign, setLiveCampaign] = useState<LiveDropCampaign | null>(null);
  const [showChannelPicker, setShowChannelPicker] = useState(false);
  useEffect(() => {
    let live = true;
    invoke<LiveDropCampaign | null>('get_badge_drop_campaign', { setId, version: badge.id })
      .then((c) => { if (live) setLiveCampaign(c ?? null); })
      .catch(() => {});
    getBadgeEarnGuide(setId, badge.id)
      .then((g) => { if (live) setEarnGuide(g); })
      .catch(() => {});
    return () => { live = false; };
  }, [setId, badge.id]);
  // A long allow-list opens in the picker; a short one is shown as channel
  // cards straight away, so a one-channel badge names its channel on sight.
  const aclCampaign =
    liveCampaign?.is_acl_based && liveCampaign.allowed_channels.length > 3 ? liveCampaign : null;
  const aclNeedsSub = !!aclCampaign?.time_based_drops.some((d) => (d.required_subs ?? 0) > 0);

  // When the relay pushes enrichment for this badge, the panel refreshes in place.
  useEffect(() => {
    const unlisten = listen<{ badge_set_id: string; badge_version: string }>(
      'badge-metadata-amended',
      (event) => {
        const p = event.payload;
        if (p.badge_set_id === setId && p.badge_version === badge.id) {
          invoke<BadgeMetadata>('fetch_badge_metadata', {
            badgeSetId: setId,
            badgeVersion: badge.id,
          })
            .then(setBadgeBaseInfo)
            .catch(() => {});
          getBadgeWindow(setId, badge.id).then(setWindowRuns).catch(() => {});
          getBadgeEarnGuide(setId, badge.id).then(setEarnGuide).catch(() => {});
        }
      }
    );
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [setId, badge.id]);

  // When the badge was added: the one date Rust resolves, the same as the site and the phone
  // wall show. The standing's map is kept in state, loaded once on mount (from the last
  // standing this run answered when there is one) and again when a new index copy lands; the
  // label is read from it at render, so switching to a sibling badge never blanks and refetches.
  // A badge opened from chat has no gallery, and so no standing, around it. The BadgeBase date
  // in the metadata is never shown.
  const [added, setAdded] = useState<AddedMap>(() => getLastStanding()?.added ?? null);
  // The sharp art map comes from the same standing, kept the same way.
  const [artMap, setArtMap] = useState<Record<string, BadgeArt> | null>(() => getLastStanding()?.art ?? null);
  const badgeFullKey = `${setId}/${badge.id}`;
  const [reminderStatus, setReminderStatus] = useState<BadgeReminderStatus | null>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [showMasterPrompt, setShowMasterPrompt] = useState(false);
  const liveNotificationsEnabled = useAppStore((s) => s.settings?.live_notifications?.enabled !== false);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const openSettings = useAppStore((s) => s.openSettings);

  useEffect(() => {
    let live = true;
    const apply = latestOnly<BadgeStanding>((standing) => {
      if (!live) return;
      setAdded(standing.added);
      setArtMap(standing.art ?? null);
    });
    const read = () => {
      apply(getBadgeStanding(false)).catch(() => {});
      void getBadgeReminderStatus(badgeFullKey).then((st) => {
        if (live) setReminderStatus(st);
      });
    };
    read();
    const unlisten = listen('badge-standing-changed', read);
    return () => {
      live = false;
      unlisten.then((fn) => fn());
    };
  }, [badgeFullKey]);

  const handleToggleReminder = useCallback(async () => {
    if (!reminderStatus || reminderBusy) return;
    if (!reminderStatus.tracked && !liveNotificationsEnabled) {
      setShowMasterPrompt(true);
      return;
    }
    setReminderBusy(true);
    try {
      const next = await setBadgeReminderTracked(
        badgeFullKey,
        !reminderStatus.tracked,
        !reminderStatus.tracked && reminderStatus.offer_2h_fallback ? 2 : undefined,
      );
      if (next) setReminderStatus(next);
      setShowMasterPrompt(false);
    } finally {
      setReminderBusy(false);
    }
  }, [badgeFullKey, liveNotificationsEnabled, reminderBusy, reminderStatus]);

  const handleTurnOnAndRemind = useCallback(async () => {
    if (!reminderStatus || reminderBusy) return;
    setReminderBusy(true);
    try {
      const current = useAppStore.getState().settings;
      if (current && updateSettings) {
        await updateSettings({
          ...current,
          live_notifications: {
            ...current.live_notifications,
            enabled: true,
            play_sound: current.live_notifications?.play_sound ?? true,
          },
        });
      }
      const next = await setBadgeReminderTracked(
        badgeFullKey,
        true,
        reminderStatus.offer_2h_fallback ? 2 : undefined,
      );
      if (next) setReminderStatus(next);
      setShowMasterPrompt(false);
    } finally {
      setReminderBusy(false);
    }
  }, [badgeFullKey, reminderBusy, reminderStatus, updateSettings]);
  const addedLabel = addedLabelFor(added, setId, badge.id);

  // Read against the clock from the window Rust resolved, rather than off the
  // payload, so a badge whose earn period opens while the app is running stops
  // reading "Coming Soon".
  const badgeStatus = windowStatusAt(windowRuns);
  const isAvailable = badgeStatus === 'available';
  const isComingSoon = badgeStatus === 'coming-soon';

  const badgeEnrichment = badgeBaseInfo?.enrichment;
  const parsedBadge = badgeBaseInfo?.more_info
    ? parseBadgeMore(badgeBaseInfo.more_info, badgeEnrichment?.related)
    : null;
  const badgeCaveats = badgeEnrichment?.caveats?.trim();
  const isDrops = (badgeBaseInfo?.more_info || '').toLowerCase().includes('twitch drops');
  // The relay validates channel handles for badges it enriches, so those win.
  // Everything else is read out of the prose, which names a channel in several
  // shapes ("the participating channel StudBudz", "/studbudz", "Ibai's
  // channel"). Capped because a few event badges list dozens of participating
  // streamers, and a wall of cards buries the rest of the panel.
  // The copy the eligible-categories list is read out of. Both sources are
  // searched because the list lives in whichever one the enricher filled.
  const eligibleCategoryText = [badgeBaseInfo?.more_info, badge.description]
    .filter(Boolean)
    .join('\n');

  // The campaign's own channel list, when there is one, replaces the handful
  // read out of the copy: the picker shows every participant that is live.
  const relayChannels = badgeBaseInfo?.enrichment?.channels ?? [];
  const guideChannels = earnGuide?.earn.channels ?? [];
  const channelLogins = aclCampaign ? [] : (
    guideChannels.length > 0
      ? guideChannels
      : relayChannels.length > 0
      ? relayChannels
      : extractChannelLogins(
          [badgeBaseInfo?.more_info, badgeBaseInfo?.enrichment?.action, badge.description]
            .filter(Boolean)
            .join('\n')
        )
  ).slice(0, 6);

  const earnSummary = earnGuide?.summary ?? null;
  const proseText = (parsedBadge?.earnProse || badge.description || '').trim();
  const aboutText = proseText && proseText !== earnSummary ? proseText : '';

  // Every channel the page draws (its cards and the chips in its copy), in one
  // Rust read: face, name and live state (services/watch_places.rs).
  const chipLogins = splitChannelMentions(aboutText).flatMap((p) => (p.login ? [p.login] : []));
  const placeLogins = [...new Set([...channelLogins, ...chipLogins].map((l) => l.toLowerCase()))].join('|');
  const [channelPlaces, setChannelPlaces] = useState<{ key: string; byLogin: Map<string, PlaceChannel> } | null>(
    null,
  );
  useEffect(() => {
    if (!placeLogins) return;
    let alive = true;
    resolveWatchPlaces([], placeLogins.split('|'))
      .then((p) => {
        if (alive) setChannelPlaces({ key: placeLogins, byLogin: new Map(p.channels.map((c) => [c.login, c])) });
      })
      .catch((e) => Logger.warn('[BadgeDetail] Failed to resolve channels:', e));
    return () => {
      alive = false;
    };
  }, [placeLogins]);
  const placeFor = (login: string) =>
    channelPlaces?.key === placeLogins ? channelPlaces.byLogin.get(login.toLowerCase()) : undefined;

  const renderMoreInfo = (text: string) => {
    return splitChannelMentions(localizeUtcInText(text)).map((part, i) =>
      part.login ? (
        <BadgeChannelChip key={i} login={part.login} place={placeFor(part.login)} onWatch={handleWatchChannel} />
      ) : (
        <span key={i}>{convertTimestampsToLocalJSX(part.text)}</span>
      ),
    );
  };

  const guideLayout = aboutText ? parseBadgeGuideLayout(aboutText) : null;

  const heroSummary = earnSummary
    ? { kind: 'summary' as const, text: earnSummary }
    : guideLayout?.lead
      ? { kind: 'lead' as const, text: guideLayout.lead }
      : null;

  const bodyOverviewBlocks: GuideProseBlock[] = guideLayout
    ? [
        ...(earnSummary && guideLayout.lead ? [{ kind: 'paragraph' as const, text: guideLayout.lead }] : []),
        ...guideLayout.overviewBlocks,
      ]
    : [];

  const renderProseBlocks = (blocks: GuideProseBlock[], textClass = 'text-[13px] leading-[1.6] text-textSecondary') => (
    <div className={`space-y-2 ${textClass}`}>
      {blocks.map((block, idx) =>
        block.kind === 'bullets' ? (
          <ul key={idx} className="space-y-1.5 pl-0.5">
            {block.items.map((item, li) => (
              <li key={li} className="flex items-start gap-2.5 leading-[1.6]">
                <span className="mt-[0.55em] h-1.5 w-1.5 rounded-full bg-accent/75 shrink-0" aria-hidden />
                <span className="flex-1 min-w-0">{renderMoreInfo(item)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={idx} className="whitespace-pre-line">
            {renderMoreInfo(block.text)}
          </p>
        ),
      )}
    </div>
  );

  const convertTimestampsToLocalJSX = (inputText: string, compactWindow = false): JSX.Element => {
    const text = decodeHtmlEntities(inputText);
    const rangeSep = compactWindow ? (
      <ArrowRight size={12} weight="bold" className="text-textMuted shrink-0" aria-hidden />
    ) : (
      ' – '
    );
    const months: Record<string, number> = {
      'Jan': 0, 'Feb': 1, 'Mar': 2, 'Apr': 3,
      'May': 4, 'Jun': 5, 'Jul': 6, 'Aug': 7,
      'Sep': 8, 'Oct': 9, 'Nov': 10, 'Dec': 11
    };
    const fullMonths: Record<string, number> = {
      'January': 0, 'February': 1, 'March': 2, 'April': 3,
      'May': 4, 'June': 5, 'July': 6, 'August': 7,
      'September': 8, 'October': 9, 'November': 10, 'December': 11
    };

    // Year-less ranges take the year of the window Rust resolved; with none yet,
    // they are shown without a year (built in 2000, a leap year, so "Feb 29"
    // still reads as itself).
    const rangeYear = proseRangeYear(windowRuns);
    const dayFormat: Intl.DateTimeFormatOptions =
      rangeYear == null ? { month: 'long', day: 'numeric' } : { year: 'numeric', month: 'long', day: 'numeric' };
    const proseYear = rangeYear ?? 2000;
    const chipBase = compactWindow
      ? 'font-semibold text-textPrimary tabular-nums'
      : 'px-2 py-0.5 rounded font-medium inline-block tabular-nums ';
    const chipTone = compactWindow
      ? ''
      : isAvailable
        ? CHIP_ACTIVE
        : isComingSoon
          ? CHIP_UPCOMING
          : 'bg-accent/15 text-accent-on-surface';

    // Check for "Month D, YYYY – Month D, YYYY" format (e.g., "December 6, 2025 – December 7, 2025")
    const fullDateRangeMatch = text.match(/(\w+)\s+(\d{1,2}),?\s+(\d{4})\s*[—–-]\s*(\w+)\s+(\d{1,2}),?\s+(\d{4})/);
    if (fullDateRangeMatch) {
      const startMonthName = fullDateRangeMatch[1];
      const startDay = parseInt(fullDateRangeMatch[2], 10);
      const startYear = parseInt(fullDateRangeMatch[3], 10);
      const endMonthName = fullDateRangeMatch[4];
      const endDay = parseInt(fullDateRangeMatch[5], 10);
      const endYear = parseInt(fullDateRangeMatch[6], 10);

      if (Object.hasOwn(fullMonths, startMonthName) && Object.hasOwn(fullMonths, endMonthName)) {
        const startDate = new Date(startYear, fullMonths[startMonthName], startDay, 0, 0, 0);
        const endDate = new Date(endYear, fullMonths[endMonthName], endDay, 23, 59, 59);

        const formattedStartDate = formatWhen(startDate, undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
        const formattedEndDate = formatWhen(endDate, undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });

        const chip = chipBase + chipTone;
        const beforeMatch = text.substring(0, fullDateRangeMatch.index);
        const afterMatch = text.substring(fullDateRangeMatch.index! + fullDateRangeMatch[0].length);

        return (
          <>
            {beforeMatch}
            <span className={chip}>{formattedStartDate}</span>
            {rangeSep}
            <span className={chip}>{formattedEndDate}</span>
            {afterMatch}
          </>
        );
      }
    }

    // Year-less full month names: "December 2 – December 13", "February 27 to March 2".
    const fullNameRange = yearlessFullMonthRange(text);
    if (fullNameRange) {
      const { startMonth, startDay, endMonth, endDay } = fullNameRange;
      const endYear = endMonth < startMonth ? proseYear + 1 : proseYear;
      const startDate = new Date(proseYear, startMonth, startDay, 0, 0, 0);
      const endDate = new Date(endYear, endMonth, endDay, 23, 59, 59);
      const chip = chipBase + chipTone;
      return (
        <>
          {text.substring(0, fullNameRange.index)}
          <span className={chip}>{formatWhen(startDate, undefined, dayFormat)}</span>
          {rangeSep}
          <span className={chip}>{formatWhen(endDate, undefined, dayFormat)}</span>
          {text.substring(fullNameRange.index + fullNameRange.length)}
        </>
      );
    }

    // Check for "Mon DD – Mon DD" format (e.g., "Dec 06 – Dec 07")
    const fullRangeMatch = text.match(/(\w{3})\s+(\d{1,2})\s*[—–-]\s*(\w{3})\s+(\d{1,2})/);
    if (fullRangeMatch) {
      const startMonthAbbrev = fullRangeMatch[1];
      const startDay = parseInt(fullRangeMatch[2], 10);
      const endMonthAbbrev = fullRangeMatch[3];
      const endDay = parseInt(fullRangeMatch[4], 10);

      if (Object.hasOwn(months, startMonthAbbrev) && Object.hasOwn(months, endMonthAbbrev)) {
        const startMonthNum = months[startMonthAbbrev];
        const endMonthNum = months[endMonthAbbrev];
        // Dec to Jan means the end lands in the following year.
        const endYear = endMonthNum < startMonthNum ? proseYear + 1 : proseYear;
        const startDate = new Date(proseYear, startMonthNum, startDay, 0, 0, 0);
        const endDate = new Date(endYear, endMonthNum, endDay, 23, 59, 59);

        const formattedStartDate = formatWhen(startDate, undefined, dayFormat);
        const formattedEndDate = formatWhen(endDate, undefined, dayFormat);
        const chip = chipBase + chipTone;

        const beforeMatch = text.substring(0, fullRangeMatch.index);
        const afterMatch = text.substring(fullRangeMatch.index! + fullRangeMatch[0].length);

        return (
          <>
            {beforeMatch}
            <span className={chip}>{formattedStartDate}</span>
            {rangeSep}
            <span className={chip}>{formattedEndDate}</span>
            {afterMatch}
          </>
        );
      }
    }

    // Check for "Mon D-D" format (e.g., "Dec 1-12")
    const shortRangeMatch = text.match(/(\w{3})\s+(\d{1,2})\s*[—–-]\s*(\d{1,2})(?!\s*\w)/);
    if (shortRangeMatch) {
      const monthAbbrev = shortRangeMatch[1];
      const startDay = parseInt(shortRangeMatch[2], 10);
      const endDay = parseInt(shortRangeMatch[3], 10);

      if (Object.hasOwn(months, monthAbbrev)) {
        const monthNum = months[monthAbbrev];
        const startDate = new Date(proseYear, monthNum, startDay, 0, 0, 0);
        const endDate = new Date(proseYear, monthNum, endDay, 23, 59, 59);

        const formattedStartDate = formatWhen(startDate, undefined, dayFormat);
        const formattedEndDate = formatWhen(endDate, undefined, dayFormat);
        const chip = chipBase + chipTone;

        const beforeMatch = text.substring(0, shortRangeMatch.index);
        const afterMatch = text.substring(shortRangeMatch.index! + shortRangeMatch[0].length);

        return (
          <>
            {beforeMatch}
            <span className={chip}>{formattedStartDate}</span>
            {rangeSep}
            <span className={chip}>{formattedEndDate}</span>
            {afterMatch}
          </>
        );
      }
    }

    // Fallback: Match ISO 8601 timestamps in the format: 2025-09-12T17:00 or 2025-09-12T17:00:00Z
    const isoRegex = /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z)?)/g;

    const timestamps = text.match(isoRegex);

    if (timestamps && timestamps.length === 1) {
      const match = isoRegex.exec(text);
      if (match) {
        try {
          const startDate = new Date(match[0]);

          let endDate: Date;
          const durationMatch = text.match(/(\d+)\s+(minute|hour)s?/i);
          if (durationMatch) {
            const duration = parseInt(durationMatch[1], 10);
            const unit = durationMatch[2].toLowerCase();
            endDate = new Date(startDate);
            if (unit === 'minute') {
              endDate.setMinutes(endDate.getMinutes() + duration);
            } else if (unit === 'hour') {
              endDate.setHours(endDate.getHours() + duration);
            }
          } else {
            // No duration found: the event lasts until the end of that day
            endDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 23, 59, 59);
          }

          const formattedStartDate = formatWhen(startDate, undefined, {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          });

          const formattedEndDate = formatWhen(endDate, undefined, {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          });

          const chip = chipBase + chipTone;
          const beforeMatch = text.substring(0, match.index);
          const afterMatch = text.substring(match.index + match[0].length);

          return (
            <>
              {beforeMatch}
              <span className={chip}>{formattedStartDate}</span>
              {rangeSep}
              <span className={chip}>{formattedEndDate}</span>
              {afterMatch}
            </>
          );
        } catch {
          // If parsing fails, fall through to normal text handling
        }
      }
    }

    const parts: (string | JSX.Element)[] = [];
    let lastIndex = 0;
    let match;
    let matchIndex = 0;

    isoRegex.lastIndex = 0; // Reset regex after previous exec

    while ((match = isoRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        const between = text.substring(lastIndex, match.index);
        if (matchIndex > 0 && /^\s*(?:[—–-]|to)\s*$/i.test(between)) {
          parts.push(
            compactWindow ? (
              <ArrowRight key={`sep-${match.index}`} size={12} weight="bold" className="text-textMuted shrink-0" aria-hidden />
            ) : (
              ' – '
            ),
          );
        } else {
          parts.push(between.replace(/—/g, '–'));
        }
      }

      try {
        const date = new Date(match[0]);
        const formattedDate = formatWhen(date, undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });

        const isStartDate = timestamps && matchIndex === 0;
        const isEndDate = timestamps && matchIndex === timestamps.length - 1;
        const hasRange = Boolean(timestamps && timestamps.length > 1 && (isStartDate || isEndDate));
        const className = compactWindow
          ? chipBase
          : chipBase + (hasRange ? chipTone : 'bg-accent/15 text-accent-on-surface');

        parts.push(
          <span key={match.index} className={className}>
            {formattedDate}
          </span>
        );
      } catch {
        parts.push(match[0]);
      }

      lastIndex = match.index + match[0].length;
      matchIndex++;
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex).replace(/—/g, '–'));
    }

    return <>{parts}</>;
  };

  return (
    <>
      <Heading>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-textPrimary">{badge.title}</h2>
            {isAvailable && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-success/20 border border-success/50 rounded-full">
                <span className="w-2 h-2 bg-success rounded-full animate-pulse sn-decor"></span>
                <span className="text-xs font-medium text-success">{t('badge-detail-overlay-available-now')}</span>
              </div>
            )}
            {isComingSoon && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-info/20 border border-info/50 rounded-full">
                <span className="w-2 h-2 bg-info rounded-full animate-pulse sn-decor"></span>
                <span className="text-xs font-medium text-info">{t('badge-detail-overlay-coming-soon')}</span>
              </div>
            )}
          </div>
          <p className="text-sm text-accent">{t('badge-detail-overlay-kind')}</p>
        </div>
      </Heading>
          <div className="max-w-4xl mx-auto space-y-5">
            {/* Elevated Hero Showcase Card */}
            <div className="relative overflow-hidden rounded-2xl border border-borderSubtle bg-surface/40 p-5 sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -left-10 h-52 w-52 rounded-full"
                style={{
                  background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 16%, transparent), transparent 68%)',
                }}
              />
              <div className="relative flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
                {/* Primary 4x display pedestal + tucked 2x/1x chat-scale strip */}
                <div className="flex flex-col items-center shrink-0">
                  <Tooltip content={t('badge-detail-overlay-view-image', { size: 72 })} side="top">
                    <ExternalAnchor
                      href={badge.image_url_4x}
                      className="flex h-24 w-24 items-center justify-center rounded-2xl border border-borderSubtle bg-tertiary/65 hover:bg-tertiary/90 hover:border-borderLight shadow-sm transition-colors cursor-pointer"
                    >
                      <SharpBadgeImg
                        src={badge.image_url_4x}
                        art={artMap?.[`${setId}/${badge.id}`]}
                        cssPx={72}
                        alt={badge.title}
                        className="w-18 h-18 object-contain"
                      />
                    </ExternalAnchor>
                  </Tooltip>
                  <div className="mt-2.5 flex items-center justify-center gap-2">
                    <Tooltip content={t('badge-detail-overlay-view-image', { size: 36 })} side="bottom">
                      <ExternalAnchor
                        href={badge.image_url_2x}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-borderSubtle bg-tertiary/50 hover:bg-tertiary/80 hover:border-borderLight transition-colors cursor-pointer"
                      >
                        <img
                          src={badge.image_url_2x}
                          alt={badge.title}
                          className="w-7 h-7 object-contain"
                        />
                      </ExternalAnchor>
                    </Tooltip>
                    <Tooltip content={t('badge-detail-overlay-view-image', { size: 18 })} side="bottom">
                      <ExternalAnchor
                        href={badge.image_url_1x}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-borderSubtle bg-tertiary/50 hover:bg-tertiary/80 hover:border-borderLight transition-colors cursor-pointer"
                      >
                        <img
                          src={badge.image_url_1x}
                          alt={badge.title}
                          className="w-[18px] h-[18px] object-contain"
                        />
                      </ExternalAnchor>
                    </Tooltip>
                  </div>
                </div>

                {/* Right column: lead summary, event window pill, and primary action(s) */}
                <div className="flex-1 min-w-0 flex flex-col justify-center gap-3.5 text-center sm:text-left">
                  {heroSummary && (
                    <p className="text-[14.5px] sm:text-[15px] font-medium leading-[1.6] text-textPrimary">
                      {heroSummary.kind === 'summary'
                        ? heroSummary.text
                        : renderMoreInfo(heroSummary.text)}
                    </p>
                  )}

                  {parsedBadge?.window && (
                    <div
                      className={`inline-flex flex-wrap items-center justify-center sm:justify-start gap-2 self-center sm:self-start rounded-xl border px-3 py-1.5 text-[12.5px] ${
                        isAvailable
                          ? 'border-success/30 bg-success/[0.09] text-textPrimary'
                          : isComingSoon
                            ? 'border-info/30 bg-info/[0.09] text-textPrimary'
                            : 'border-borderSubtle bg-tertiary/55 text-textSecondary'
                      }`}
                    >
                      <CalendarBlank
                        size={15}
                        weight="duotone"
                        className={`shrink-0 ${
                          isAvailable ? 'text-success' : isComingSoon ? 'text-info' : 'text-accent'
                        }`}
                        aria-hidden
                      />
                      {convertTimestampsToLocalJSX(parsedBadge.window, true)}
                    </div>
                  )}

                  {(isAvailable || isComingSoon) && (
                    <div className="flex flex-col items-center sm:items-start gap-2">
                      {reminderStatus && reminderStatus.covered_by_global ? (
                        <div className="inline-flex items-center gap-1.5 rounded-xl bg-accent/12 border border-accent/25 px-3.5 py-1.5 text-[12.5px] font-medium text-textPrimary">
                          <Bell size={14} weight="fill" className="text-accent shrink-0" />
                          <span>
                            {reminderStatus.next_fire_ms
                              ? t('badge-reminder-set-global', {
                                  time: formatReminderTime(reminderStatus.next_fire_ms),
                                })
                              : t('badge-reminder-remove')}
                          </span>
                        </div>
                      ) : reminderStatus && reminderStatus.tracked ? (
                        <button
                          type="button"
                          disabled={reminderBusy}
                          onClick={() => void handleToggleReminder()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-accent/15 border border-accent/35 hover:bg-accent/22 px-3.5 py-1.5 text-[12.5px] font-semibold text-textPrimary transition-colors cursor-pointer"
                        >
                          <Bell size={14} weight="fill" className="text-accent shrink-0" />
                          <span>
                            {reminderStatus.next_fire_ms
                              ? t('badge-reminder-set-time', {
                                  time: formatReminderTime(reminderStatus.next_fire_ms),
                                })
                              : t('badge-reminder-remove')}
                          </span>
                        </button>
                      ) : reminderStatus && reminderStatus.eligible ? (
                        <button
                          type="button"
                          disabled={reminderBusy}
                          onClick={() => void handleToggleReminder()}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-borderLight bg-tertiary/75 hover:bg-surface/80 px-3.5 py-1.5 text-[12.5px] font-semibold text-textPrimary shadow-sm transition-colors cursor-pointer"
                        >
                          <Bell size={14} weight="duotone" className="text-accent shrink-0" />
                          <span>
                            {reminderStatus.offer_2h_fallback
                              ? t('badge-reminder-remind-2h')
                              : t('badge-reminder-remind-me')}
                          </span>
                        </button>
                      ) : reminderStatus?.reason === 'too_late' ? (
                        <div className="inline-flex items-center gap-1.5 text-[12.5px] text-textSecondary">
                          <Clock size={14} className="text-warning shrink-0" />
                          <span>
                            {t('badge-reminder-ending-now', {
                              remaining: formatRemainingShort(
                                windowRuns?.[0]?.end_ms ?? Date.now() + 60_000,
                              ),
                            })}
                          </span>
                        </div>
                      ) : null}

                      {showMasterPrompt && (
                        <div className="w-full rounded-xl bg-tertiary/65 border border-borderSubtle p-3 flex flex-col gap-2 text-left">
                          <div className="flex items-center gap-2 text-[12.5px] font-medium text-textPrimary">
                            <BellSlash size={14} className="text-warning shrink-0" />
                            <span>{t('badge-reminder-notifications-off')}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={reminderBusy}
                              onClick={() => void handleTurnOnAndRemind()}
                              className="rounded-lg bg-accent hover:bg-accent/90 px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer"
                            >
                              {t('badge-reminder-turn-on')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowMasterPrompt(false);
                                openSettings?.('Notifications');
                              }}
                              className="glass-button rounded-lg px-3 py-1.5 text-[12px] font-medium text-textSecondary cursor-pointer"
                            >
                              {t('badge-reminder-open-settings')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Structured Guide: Overview, Bento Section Cards, and Callout Banners */}
            <div className="space-y-4">
              {(bodyOverviewBlocks.length > 0 || (guideLayout && guideLayout.sections.length > 0)) && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-0.5">
                    <Sparkle size={13} weight="duotone" className="text-accent shrink-0" aria-hidden />
                    <h4 className="text-[11px] font-semibold text-textSecondary uppercase tracking-[0.08em]">
                      {t('badge-detail-overlay-how-to-earn')}
                    </h4>
                  </div>

                  {bodyOverviewBlocks.length > 0 &&
                    (guideLayout && guideLayout.sections.length > 0 ? (
                      <div className="px-0.5">
                        {renderProseBlocks(bodyOverviewBlocks, 'text-[13.5px] leading-[1.6] text-textSecondary')}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-borderSubtle bg-surface/30 px-4 py-3.5">
                        {renderProseBlocks(bodyOverviewBlocks, 'text-[13.5px] leading-[1.6] text-textSecondary')}
                      </div>
                    ))}

                  {guideLayout && guideLayout.sections.length > 0 && (
                    <div
                      className={
                        guideLayout.sections.length >= 2
                          ? 'grid grid-cols-1 md:grid-cols-2 gap-3'
                          : 'grid grid-cols-1 gap-3'
                      }
                    >
                      {guideLayout.sections.map((section, idx) => {
                        const spanFull =
                          guideLayout.sections.length >= 3 &&
                          guideLayout.sections.length % 2 === 1 &&
                          idx === guideLayout.sections.length - 1;
                        return (
                          <section
                            key={`${section.title}-${idx}`}
                            className={`rounded-2xl border border-borderSubtle bg-surface/35 p-4 flex flex-col gap-2 ${
                              spanFull ? 'md:col-span-2' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <SectionIcon kind={section.icon} />
                              <h5 className="text-[13.5px] font-semibold text-textPrimary tracking-tight">
                                {decodeHtmlEntities(section.title)}
                              </h5>
                            </div>
                            {renderProseBlocks(section.blocks)}
                          </section>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {guideLayout && guideLayout.callouts.length > 0 && (
                <div className="space-y-2.5">
                  {guideLayout.callouts.map((callout, idx) => {
                    const isWarn = callout.tone === 'warning';
                    return (
                      <div
                        key={`${callout.label}-${idx}`}
                        className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 ${
                          isWarn
                            ? 'border-warning/30 bg-warning/[0.08]'
                            : 'border-accent/25 bg-accent/[0.07]'
                        }`}
                      >
                        {isWarn ? (
                          <WarningCircle size={17} weight="fill" className="text-warning mt-0.5 shrink-0" aria-hidden />
                        ) : (
                          <Info size={17} weight="fill" className="text-accent mt-0.5 shrink-0" aria-hidden />
                        )}
                        <p className="min-w-0 flex-1 text-[13px] leading-[1.6] text-textPrimary/90">
                          <strong className="font-semibold text-textPrimary">{callout.label}:</strong>{' '}
                          {renderMoreInfo(callout.text)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {badgeCaveats && (
                <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/[0.08] px-4 py-3.5 text-[13px] leading-[1.6] text-textPrimary/90">
                  <WarningCircle size={17} weight="fill" className="text-warning mt-0.5 shrink-0" aria-hidden />
                  <span>{badgeCaveats}</span>
                </div>
              )}

              {(displayLinks.length > 0 || channelLogins.length > 0 || aclCampaign) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {aclCampaign && (
                    <button
                      onClick={() => setShowChannelPicker(true)}
                      className="group flex items-center gap-3 w-full text-left p-3 rounded-xl bg-surface/40 hover:bg-surface/65 border border-borderSubtle hover:border-borderLight transition-colors sm:col-span-2"
                    >
                      <span className="w-[46px] h-[46px] rounded-xl bg-tertiary/60 border border-borderSubtle flex items-center justify-center shrink-0">
                        <Radio size={20} className="text-accent" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] text-textMuted uppercase tracking-wide">
                          {t('badge-detail-overlay-participating')}
                        </div>
                        <div className="text-[14.5px] font-semibold text-textPrimary truncate group-hover:text-accent transition-colors">
                          {t('badge-detail-overlay-channel-count', { count: aclCampaign.allowed_channels.length })}
                        </div>
                        <div className="text-[12px] text-textSecondary">
                          {aclNeedsSub
                            ? t('badge-detail-overlay-see-live-subscribe')
                            : t('badge-detail-overlay-see-live-watch')}
                        </div>
                      </div>
                      <ChevronRight
                        size={18}
                        className="text-textMuted group-hover:text-accent transition-colors shrink-0"
                      />
                    </button>
                  )}
                  {displayLinks.map((link, index) =>
                    link.type === 'category' ? (
                      <BadgeCategoryCard
                        key={`link-${index}`}
                        name={link.name}
                        boxArtUrl={link.boxArtUrl}
                        viewersLine={link.viewersLine}
                        onClick={() => handleLinkClick(link)}
                      />
                    ) : (
                      <button
                        key={`link-${index}`}
                        onClick={() => handleLinkClick(link)}
                        className="group flex items-center gap-3 w-full text-left p-3 rounded-xl bg-surface/40 hover:bg-surface/65 border border-borderSubtle hover:border-borderLight transition-colors"
                      >
                        <span className="w-[46px] h-[46px] rounded-xl bg-tertiary/60 border border-borderSubtle flex items-center justify-center shrink-0">
                          <Gift size={20} className="text-accent" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] text-textMuted uppercase tracking-wide">
                            {t('badge-detail-overlay-drops-event')}
                          </div>
                          <div className="text-[14.5px] font-semibold text-textPrimary truncate group-hover:text-accent transition-colors">
                            {link.name}
                          </div>
                          <div className="text-[12px] text-textSecondary">{t('badge-detail-overlay-view-campaign')}</div>
                        </div>
                        <ArrowUpRight
                          size={18}
                          className="text-textMuted group-hover:text-accent transition-colors shrink-0"
                        />
                      </button>
                    ),
                  )}
                  {channelLogins.map((login) => {
                    const place = placeFor(login);
                    return place ? (
                      <BadgeChannelCard key={`chan-${login}`} place={place} onWatch={handleWatchChannel} />
                    ) : null;
                  })}
                  {loadingCategories && (
                    <div className="text-xs text-textMuted px-1 sm:col-span-2">{t('badge-detail-overlay-finding-category')}</div>
                  )}
                </div>
              )}

              <BadgeEligibleCategories
                text={eligibleCategoryText}
                onOpen={(name) => handleLinkClick({ type: 'category', name, originalText: name })}
              />

              {parsedBadge?.siblingText && (
                <div className="rounded-2xl border border-borderSubtle bg-surface/35 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Trophy size={14} weight="duotone" className="text-accent shrink-0" aria-hidden />
                    <h4 className="text-[11px] font-semibold text-textSecondary uppercase tracking-[0.08em]">
                      {t('badge-detail-overlay-all-tiers')}
                    </h4>
                  </div>
                  <BadgeSiblingChips
                    related={parsedBadge.siblingText}
                    currentTitle={badge.title}
                    onSelect={onSelectBadge}
                  />
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-borderSubtle/70">
              {/* While the date map is still loading the row keeps its height, so a
                  label that lands late never pushes the details below it down. */}
              {(badgeBaseInfo?.usage_stats || addedLabel || isDrops || added === null) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-textMuted min-h-[18px]">
                  {badgeBaseInfo?.usage_stats && (
                    <span className="inline-flex items-center gap-1.5">
                      <Users size={13} className="shrink-0" />
                      {badgeBaseInfo.usage_stats}
                    </span>
                  )}
                  {addedLabel && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={13} className="shrink-0" />
                      {t('badge-detail-overlay-added', { when: addedLabel })}
                    </span>
                  )}
                  {isDrops && (
                    <span className="inline-flex items-center gap-1.5">
                      <Gift size={13} className="shrink-0" />
                      {t('badge-detail-overlay-twitch-drops')}
                    </span>
                  )}
                </div>
              )}
              <div>
                <button
                  type="button"
                  onClick={() => setTechOpen((o) => !o)}
                  className="inline-flex items-center gap-1 text-[12px] text-textMuted hover:text-textSecondary select-none cursor-pointer"
                >
                  <ChevronRight
                    size={13}
                    className={`transition-transform duration-200 ${techOpen ? 'rotate-90' : ''}`}
                  />
                  {t('badge-detail-overlay-technical')}
                </button>
                <AnimatePresence initial={false}>
                  {techOpen && (
                    <motion.div
                      key="tech"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2 rounded-xl border border-borderSubtle bg-tertiary/45 p-3 flex flex-col gap-1.5 text-[12.5px]">
                        <div className="flex gap-3">
                          <span className="text-textSecondary w-24 shrink-0">{t('badge-detail-overlay-id')}</span>
                          <span className="text-textPrimary break-all font-mono text-[12px]">{setId}</span>
                        </div>
                        <div className="flex gap-3">
                          <span className="text-textSecondary w-24 shrink-0">{t('badge-detail-overlay-version')}</span>
                          <span className="text-textPrimary font-mono text-[12px]">{badge.id}</span>
                        </div>
                        <div className="flex gap-3">
                          <span className="text-textSecondary w-24 shrink-0">{t('badge-detail-overlay-title')}</span>
                          <span className="text-textPrimary">{badge.title}</span>
                        </div>
                        {badge.click_action && (
                          <div className="flex gap-3">
                            <span className="text-textSecondary w-24 shrink-0">{t('badge-detail-overlay-click-action')}</span>
                            <span className="text-textPrimary">{badge.click_action}</span>
                          </div>
                        )}
                        {badge.click_url && (
                          <div className="flex gap-3">
                            <span className="text-textSecondary w-24 shrink-0">{t('badge-detail-overlay-click-url')}</span>
                            <ExternalAnchor
                              href={badge.click_url}
                              className="text-accent hover:underline break-all"
                            >
                              {badge.click_url}
                            </ExternalAnchor>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {loadingBadgeBase && (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-accent"></div>
                <span className="ml-3 text-textSecondary text-sm">{t('badge-detail-overlay-loading-more')}</span>
              </div>
            )}

          </div>

      {root && aclCampaign && showChannelPicker && createPortal(
        <ChannelPickerModal
          isOpen
          onClose={() => setShowChannelPicker(false)}
          campaignId={aclCampaign.id}
          campaignName={aclCampaign.name}
          gameName={aclCampaign.game_name}
          gameId={aclCampaign.game_id}
          categoryIds={
            aclCampaign.has_category === false || (aclCampaign.category_ids?.length ?? 0) > 1
              ? aclCampaign.category_ids
              : undefined
          }
          allowedChannels={aclCampaign.allowed_channels}
          isAclBased
          actionLabel={t('common-watch')}
          onPick={(c) => {
            setShowChannelPicker(false);
            handleWatchChannel(c.login, c.stream);
          }}
        />,
        root,
      )}
    </>
  );
};

export default BadgeDetailOverlay;
