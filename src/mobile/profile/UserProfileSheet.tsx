// Tap a name in chat, see who they are, in the same shape as your own card:
// their Atmosphere behind the whole sheet (their rank's aura when they wear
// none), their picture with no marks on it, their name in their paint, the
// badges they wear (their StreamNook badge last, as chat sets it), their paint and
// Atmosphere as chips, a plate linking to their StreamNook page, their sub in
// this room, every badge they have under its platform's mark, and what they
// said this session. Under their sub, the viewer's own note and name color, and
// in a room the viewer moderates, Moderate and History (ChatterTools).
//
// Rust builds the sheet (`user_profile_sheet`, services/profile_view.rs): the
// badge groups merged and deduped per provider, the worn paint, the Helix
// picture and StreamNook membership, cached per person and room. The same
// answer draws the iPhone's native sheet, so the two cannot drift; this lays it
// out.
import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { historyKey } from '../../utils/chatterIdentity';
import type { ProfileBadge, ProfileSheetView } from '../../types/profileView';
import { FallbackImage } from '../../components/FallbackImage';
import { useAppStore } from '../../stores/AppStore';
import { MobileSheet } from '../ui/MobileSheet';
import { SegmentedControl, type Segment } from '../ui/SegmentedControl';
import { useNameColorAdjust } from '../../hooks/useNameColor';
import { Logger } from '../../utils/logger';
import {
  getCosmeticsVersion,
  getStreamNookRegistryVersion,
  getStreamNookUserNumber,
  isStreamNookRegistryLoaded,
  subscribeCosmeticsVersion,
  subscribeStreamNookRegistryVersion,
} from '../../services/supabaseService';
import { SubStandingRow } from '../../components/profile/SubStandingRow';
import { wornSubBadgeArt, type WornBadge } from '../../utils/wornSubBadge';
import type { SubStanding } from '../../types';
import { BrandMark, CutoutAvatar, MemberRankMark, PaintedName, SectionHeader, TapPanelHost } from './IdentityParts';
import { badgeArt, brandFor, glowAtmosphere, identityNameSize } from './identity';
import { MemberSections } from './MemberSections';
import { ChatterTools } from './ChatterTools';
import { ProfileNameplate } from '../../components/profile/ProfileNameplate';
import { ProfileHeroRows } from './ProfileHeroRows';
import { RelicShowcase } from './RelicShowcase';
import { FrameOverlay, PaintWash, SheetBackdrop } from './SheetBackdrop';
import { accentBorder, auraFor, frameInsets, newOpenId, plateSlot, tzOffsetMin } from './profileSheetParts';
import { useHoldStill } from './useHoldStill';
import { useFlat, useLowPower } from '../../utils/lowPower';
import { WatchSection } from '../../components/profile/watch/WatchSection';
import { useWatchSection } from '../../components/profile/watch/useWatchSection';

const PROFILE_TABS: Segment<'profile' | 'messages'>[] = [
  { value: 'profile', label: 'Profile' },
  { value: 'messages', label: 'Messages' },
];

const SheetWatchSection: React.FC<{ userId: string; displayName: string; active: boolean }> = ({
  userId,
  displayName,
  active,
}) => {
  const flat = useFlat();
  const lowPower = useLowPower();
  const cheap = flat || lowPower;
  const { answer } = useWatchSection({ mode: 'public', userId, active });
  if (!active || !answer || answer.state !== 'shown') return null;
  return (
    <div className="mt-5">
      <WatchSection answer={answer} mode="public" name={displayName} skin="mobile" cheap={cheap} />
    </div>
  );
};

const AVATAR = 76;
/** The rank column at its tallest (its top gap, number, hairline, name and a
 *  two-line caption), held while a member's sheet has not answered. */
const RANK_COLUMN = 105;

export interface SheetUser {
  userId: string;
  username: string;
  displayName: string;
  color: string;
  /** The badges on the message the sheet was opened from, when there was one. */
  badges?: WornBadge[];
}

/** One row of what this person has said this session. */
interface HistoryRow {
  id: string;
  content: string;
  /** Unix ms, or null when the stamp could not be read. */
  at: number | null;
}

/** How many of a person's messages the sheet shows; the Rust store keeps more. */
const HISTORY_LIMIT = 50;

/** Rust stamps messages as unix milliseconds in a string; older rows and the
 *  push path can carry an RFC 3339 stamp instead. Read either. */
const toMillis = (ts: string | undefined): number | null => {
  if (!ts) return null;
  const n = Number(ts);
  if (Number.isFinite(n)) return n < 1e12 ? n * 1000 : n;
  const parsed = Date.parse(ts);
  return Number.isFinite(parsed) ? parsed : null;
};

const CLOCK = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' });

/** "7:59", the iPhone's stamp: the locale's own hours and minutes without the
 *  AM/PM, which wrapped the column onto a second line. */
const clock = (at: number | null): string =>
  at === null
    ? ''
    : CLOCK.formatToParts(at)
        .filter((p) => p.type !== 'dayPeriod')
        .map((p) => p.value)
        .join('')
        .trim();

/** Identifies one badge image for the failed-image set. The url is part of it
 *  because the cached sheet and the fresh one can name the same badge with
 *  different art. */
const badgeImageKey = (b: ProfileBadge): string => `${b.id}|${b.url}`;

/** The badges block while Rust has not answered yet: the heading and a row of
 *  tiles the size the badges land at, so the block arriving moves nothing. */
const BadgeGridPlaceholder: React.FC = () => (
  <div className="mt-5" aria-hidden="true">
    <SectionHeader title="Badges" className="mb-2" />
    <div className="flex gap-2">
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-8 h-8 flex items-center justify-center">
          {/* glass-exempt: a placeholder in the theme's raised surface, solid
              so it reads the same at any Glassiness. */}
          <span
            className="block w-7 h-7 rounded-md"
            style={{ background: 'linear-gradient(var(--color-surface), var(--color-surface)), var(--color-background)' }}
          />
        </span>
      ))}
    </div>
  </div>
);

/** Two rows of the sheet's eight-across grid; a group this size or smaller
 *  shows whole. */
const COLLAPSED_BADGES = 16;

/** One group: its first two rows, then "Show all N" opening the rest in place
 *  with "Show fewer" at the end. Rust serves every badge; the cap is only how
 *  many draw. A tapped badge's panel (`children`) opens under its own group,
 *  so the rows it came from stay in view. */
const BadgeGrid: React.FC<{
  title: string;
  /** Only the badges whose art has not failed; the caller drops a group once
   *  this is empty, so a heading never sits alone over nothing. */
  badges: ProfileBadge[];
  open: boolean;
  onToggle: () => void;
  onPick: (b: ProfileBadge) => void;
  onImageFailed: (b: ProfileBadge) => void;
  /** A badge's panel is open under this group. */
  panelOpen: boolean;
  /** A tap outside the group puts the panel away. */
  onPanelClose: () => void;
  children?: React.ReactNode;
}> = ({ title, badges, open, onToggle, onPick, onImageFailed, panelOpen, onPanelClose, children }) => {
  if (!badges.length) return null;
  // A platform's group sits under its real mark; "Relics" and "Chat clients"
  // keep their words.
  const brand = brandFor(title);
  const capped = badges.length > COLLAPSED_BADGES;
  const shown = capped && !open ? badges.slice(0, COLLAPSED_BADGES) : badges;
  return (
    <div className="mt-5">
      <SectionHeader title={brand ? 'Badges' : title} brand={brand} detail={String(badges.length)} className="mb-2" />
      <TapPanelHost open={panelOpen} onClose={onPanelClose}>
      {/* Eight across on every phone, so two rows are always the first 16. */}
      <div className="grid grid-cols-8 gap-2 justify-items-start">
        {shown.map((b, i) => (
          <button
            key={`${b.id}-${i}`}
            onClick={() => onPick(b)}
            className="w-8 h-8 flex items-center justify-center active:scale-90 transition-transform"
            aria-label={b.title || b.name || 'Badge'}
          >
            <FallbackImage
              src={b.url}
              fallbackUrls={b.fallbacks}
              alt={b.title || ''}
              className="w-7 h-7 object-contain"
              onAllFailed={() => onImageFailed(b)}
            />
          </button>
        ))}
      </div>
      {capped && (
        // Rewards' control: quiet accent words 8 px under the rows, on a 44 px
        // target that reaches into the gap below without taking layout room.
        <button
          type="button"
          onClick={onToggle}
          className="relative block w-full -mb-[22px] pt-2 pb-[22px] text-left text-[12px] leading-[14px] font-medium text-accent"
        >
          {open ? 'Show fewer' : `Show all ${badges.length}`}
        </button>
      )}
      {children}
      </TapPanelHost>
    </div>
  );
};

/** Tapping a badge names it here rather than in a tooltip, which does nothing
 *  under a thumb. */
const PickedPanel: React.FC<{ badge: ProfileBadge }> = ({ badge }) => {
  const brand = brandFor(badge.provider);
  return (
    <div className="mt-3 glass-panel p-3 flex items-start gap-2.5">
      <FallbackImage src={badge.url} fallbackUrls={badge.fallbacks} alt="" className="w-7 h-7 object-contain shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[14px] font-semibold text-textPrimary truncate">{badge.title || badge.name}</span>
          {brand ? (
            <BrandMark brand={brand} size={brand === 'seventv' ? 9 : 12} />
          ) : (
            badge.provider && <span className="text-[12.5px] text-textMuted shrink-0">{badge.provider}</span>
          )}
        </div>
        {badge.description && <div className="text-[12.5px] text-textSecondary mt-0.5">{badge.description}</div>}
      </div>
    </div>
  );
};

export const UserProfileSheet: React.FC<{
  user: SheetUser | null;
  /** Channel context, so channel-scoped Twitch badges resolve. */
  channelId?: string | null;
  channelName?: string | null;
  onClose: () => void;
}> = ({ user, channelId, channelName, onClose }) => {
  // Retained so the sheet still has someone to show while it slides OUT.
  // `user` is already null by then, and returning nothing on null unmounted
  // the sheet outright, so it vanished instead of animating away.
  // Adjust-state-during-render, the same idiom SettingsScreen uses.
  const [lastUser, setLastUser] = useState(user);
  if (user && user !== lastUser) setLastUser(user);
  if (!lastUser) return null;
  // Keyed on the user, so opening a different profile MOUNTS a fresh one with
  // that user's cached cosmetics already seeded. Clearing state in an effect
  // instead would paint the previous person's badges under the new name for a
  // frame, and react-hooks rightly treats it as an error.
  return (
    <ProfileBody
      key={lastUser.userId}
      user={lastUser}
      open={!!user}
      channelId={channelId}
      channelName={channelName}
      onClose={onClose}
    />
  );
};

const ProfileBody: React.FC<{
  user: SheetUser;
  open: boolean;
  channelId?: string | null;
  channelName?: string | null;
  onClose: () => void;
}> = ({ user, open, channelId, channelName, onClose }) => {
  // Rust's answer: its cached copy first (a reopen paints at once), then fresh.
  const [sheet, setSheet] = useState<ProfileSheetView | null>(null);
  // The badge whose name shows, and the group it was tapped in.
  const [picked, setPicked] = useState<{ badge: ProfileBadge; group: string } | null>(null);
  // Groups opened past their first two rows.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  // The body stays mounted through the slide-out, so a reopen of the same
  // person starts every group collapsed again here (adjust-state-in-render).
  // One id per presentation of this sheet (Rust keeps a member's roast line
  // steady for one id and rolls a new one for the next), and whether this
  // presentation has had its fresh answer yet (the page plate's slot waits on it).
  const opensMessages = useAppStore((s) => s.settings.chat_design?.user_card_opens_messages === true);
  const [pickedTab, setPickedTab] = useState<'profile' | 'messages' | null>(null);
  const [openId, setOpenId] = useState(newOpenId);
  const [freshAnswered, setFreshAnswered] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setExpanded(new Set());
      setPicked(null);
      setPickedTab(null);
      setOpenId(newOpenId());
      setFreshAnswered(false);
    }
  }
  const hasMessagesTab = Boolean(channelName);
  const activeTab: 'profile' | 'messages' = hasMessagesTab
    ? (pickedTab ?? (opensMessages ? 'messages' : 'profile'))
    : 'profile';
  // null until the store has answered, so "nothing yet" is never painted
  // over a list that is still on its way.
  const [history, setHistory] = useState<HistoryRow[] | null>(null);
  const [standing, setStanding] = useState<SubStanding | null>(null);
  // Badge art that failed every url it had. Those tiles are dropped, and a
  // group left with none is dropped with its heading.
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(() => new Set());
  const markImageFailed = useCallback((b: ProfileBadge) => {
    const key = badgeImageKey(b);
    setFailedImages((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
  }, []);

  const userId = user.userId;
  const username = user.username;

  // What this person has said this session, from the Rust history store the
  // desktop profile card reads: the same rows a moderator looks at before
  // deciding, now reachable from a thumb. Seeded once, then kept live by the
  // store's push for as long as the sheet is open. The phone's chat tabs are
  // Twitch rooms, so the key is the bare id. The body outlives the sheet's
  // close (it stays up for the slide out), so the watch ends on close rather
  // than on unmount, and a reopen of the same person starts it again.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const key = historyKey(userId, 'twitch');
    void invoke<{ id: string; content: string; timestamp?: string }[]>(
      'get_user_message_history_limited',
      { userId: key, limit: HISTORY_LIMIT },
    )
      .then((rows) => {
        if (cancelled) return;
        setHistory(
          (rows ?? []).map((r) => ({ id: r.id, content: r.content, at: toMillis(r.timestamp) })),
        );
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    void invoke('watch_user_history', { userKey: key }).catch(() => {});
    const unlisten = listen<{
      user_key: string;
      message: { id?: string; content?: string; timestamp?: string };
    }>('user-history-message', (event) => {
      if (cancelled || event.payload.user_key !== key) return;
      const m = event.payload.message;
      const id = m?.id;
      if (!id) return;
      setHistory((prev) => {
        const rows = prev ?? [];
        if (rows.some((r) => r.id === id)) return prev;
        const row: HistoryRow = { id, content: m.content ?? '', at: toMillis(m.timestamp) };
        const next = rows.concat(row);
        return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next;
      });
    });
    return () => {
      cancelled = true;
      unlisten.then((fn) => fn());
      void invoke('unwatch_user_history', { userKey: key }).catch(() => {});
    };
  }, [userId, open]);

  // Their sub in this room, with Rust's words for it. The sheet is keyed on the
  // user, so the badges it was opened with are fixed for its life.
  const wornBadges = user.badges;
  useEffect(() => {
    if (!channelName) return;
    let cancelled = false;
    void invoke<SubStanding | null>('get_sub_standing', {
      login: username,
      channel: channelName,
      wornBadges: (wornBadges ?? []).map((b) => b.key),
    })
      .then((s) => {
        if (!cancelled) setStanding(s);
      })
      .catch((err) => Logger.debug('[UserProfile] sub standing unavailable:', err));
    return () => {
      cancelled = true;
    };
  }, [username, channelName, wornBadges]);

  // The members and cosmetics registries arriving or changing (a badge just
  // worn, the member list read late) build the sheet again, as chat rows redraw.
  const registryVersion = useSyncExternalStore(subscribeStreamNookRegistryVersion, getStreamNookRegistryVersion);
  const cosmeticsVersion = useSyncExternalStore(subscribeCosmeticsVersion, getCosmeticsVersion);

  useEffect(() => {
    // The body outlives the sheet's slide out; nothing is read while it is closed.
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const cached = await invoke<ProfileSheetView | null>('user_profile_sheet_cached', {
          userId,
          channelId: channelId ?? null,
          openId,
        });
        if (!cancelled && cached) setSheet(cached);
        const fresh = await invoke<ProfileSheetView>('user_profile_sheet', {
          userId,
          login: username,
          displayName: user.displayName,
          color: user.color || null,
          channelId: channelId ?? null,
          channelLogin: channelName ?? null,
          tzOffsetMin: tzOffsetMin(),
          openId,
        });
        if (!cancelled) {
          setSheet(fresh);
          setFreshAnswered(true);
        }
      } catch (err) {
        Logger.debug('[UserProfile] profile unavailable:', err);
        // Nothing more is coming for this presentation; a held plate slot lets go.
        if (!cancelled) setFreshAnswered(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, openId, userId, username, user.displayName, user.color, channelId, channelName, registryVersion, cosmeticsVersion]);

  const paint = sheet?.paint_def ?? null;
  const adjustNameColor = useNameColorAdjust();
  const shownColor = sheet?.name_color ?? adjustNameColor(user.color || '#9147FF') ?? '#9147FF';
  // A member's StreamNook group can carry art the app ships
  // (`streamnook-house:<slug>`), drawn from the bundle; failed art drops out.
  const drawable = (list: ProfileBadge[]) =>
    list.map((b) => ({ ...b, url: badgeArt(b.url) })).filter((b) => !failedImages.has(badgeImageKey(b)));
  const groups = (sheet?.groups ?? [])
    .map((group) => ({ ...group, badges: drawable(group.badges) }))
    .filter((group) => group.badges.length > 0);
  const relics = drawable(sheet?.member_profile?.relics ?? []);
  // Closing a group drops a picked badge it no longer shows.
  const toggleGroup = (title: string, badges: ProfileBadge[]) => {
    const next = new Set(expanded);
    if (next.delete(title)) {
      if (picked?.group === title && !badges.slice(0, COLLAPSED_BADGES).some((b) => b.id === picked.badge.id)) {
        setPicked(null);
      }
    } else {
      next.add(title);
    }
    setExpanded(next);
  };
  const grid = (title: string, badges: ProfileBadge[]) => (
    <BadgeGrid
      key={title}
      title={title}
      badges={badges}
      open={expanded.has(title)}
      onToggle={() => toggleGroup(title, badges)}
      onPick={(badge) => setPicked({ badge, group: title })}
      panelOpen={picked?.group === title}
      onPanelClose={() => setPicked(null)}
      onImageFailed={markImageFailed}
    >
      {picked?.group === title && <PickedPanel badge={picked.badge} />}
    </BadgeGrid>
  );
  const name = sheet?.display_name || user.displayName;
  // Before Rust answers, the login line comes from what the row carried.
  const login =
    sheet?.shown_login ??
    (!sheet && user.username.toLowerCase() !== user.displayName.toLowerCase() ? user.username : null);
  // The badges they wear (bundled art drawn from the app, failed art dropped).
  const worn = drawable(sheet?.worn ?? []);
  // The look behind the whole sheet: their Atmosphere when the registry can
  // resolve it, else their rank's aura. A Frame wraps the hero.
  const atm = glowAtmosphere(sheet?.atmosphere?.id);
  const aura = auraFor(sheet?.theme, atm ? (sheet?.atmosphere ?? null) : null, sheet?.accent, sheet?.member ?? null);
  const holdStill = useHoldStill();
  const insets = sheet?.frame ? frameInsets(sheet.frame, 1) : null;
  const backdrop = aura.kind === 'none' ? undefined : <SheetBackdrop aura={aura} atm={atm} />;
  // Their StreamNook page: shown when Rust named it, held while it is still
  // coming for a member (or while the member list has not loaded).
  const pageLink = sheet?.page_link ?? null;
  const slot = plateSlot(isStreamNookRegistryLoaded(), getStreamNookUserNumber(userId) !== null, pageLink, freshAnswered);
  const member = sheet?.member_profile ?? null;
  // Every badge they have, by platform (StreamNook first), two rows each until
  // opened. A member always has a StreamNook badge (the last one they wear, and
  // their StreamNook group), so the empty line is for others.
  const badges = (
    <>
      {!sheet && <BadgeGridPlaceholder />}
      {groups.map((group) => grid(group.title, group.badges))}
      {sheet && groups.length === 0 && !sheet.streamnook && (
        <div className="mt-4 text-[12.5px] text-textMuted">No badges to show for this user.</div>
      )}
    </>
  );

  return (
    <MobileSheet open={open} onClose={onClose} maxHeightFraction={0.8} fill backdrop={backdrop}>
      {/* No scroll anchoring: opening a badge group grows the sheet below the
          tap, and Chromium would otherwise pin something under it and slide
          everything above out of place. */}
      <div className={`flex flex-col pb-2 [overflow-anchor:none]${aura.kind === 'atmosphere' ? ' sn-dark-ink' : ''}`}>
        {/* The hero: picture and rank, then the name, what they wear and the
            plate to their StreamNook page. A Frame wraps it as a nine-slice
            border (the padding keeps the content clear of it); a paint theme
            washes it; an accent-tinted hairline closes it without a Frame. */}
        <div
          className={insets ? 'relative' : 'relative border-b border-borderSubtle pb-4 pt-3'}
          style={
            insets
              ? { padding: `${insets.top + 12}px ${insets.right}px ${insets.bottom + 8}px ${insets.left}px` }
              : accentBorder(sheet?.accent, 0.14)
          }
        >
          {sheet?.theme === 'paint' && paint && <PaintWash paint={paint} holdStill={holdStill} />}
          <div className="relative z-[2]">
            {/* A known member's rank column (number, name, a caption of up to two
                lines) is held before the answer lands, so the name under it
                never moves down; a shorter column then closes upward. */}
            <div
              className="flex items-start gap-3"
              style={!sheet && getStreamNookUserNumber(userId) !== null ? { minHeight: RANK_COLUMN } : undefined}
            >
              <CutoutAvatar
                platformUrl={sheet?.avatar_url}
                picture={sheet?.picture}
                size={AVATAR}
              />
              <div className="flex-1" />
              {sheet?.member && (
                <div className="pt-1.5">
                  <MemberRankMark rank={sheet.member} caption={sheet.caption} />
                </div>
              )}
            </div>
            <div className="pt-3 min-w-0">
              <PaintedName
                text={name}
                paint={paint}
                color={shownColor}
                className="block font-bold leading-tight break-words"
                style={{ fontSize: identityNameSize(name) - 2 }}
              />
              <ProfileHeroRows
                login={login}
                worn={worn}
                views={sheet?.member_profile?.views ?? null}
                paint={paint}
                paintColor={shownColor}
                atmosphere={sheet?.atmosphere ?? null}
                seventvUserId={sheet?.seventv_user_id ?? null}
                holdStill={holdStill}
                holdChips={!freshAnswered && !sheet}
                onBadgeImageFailed={markImageFailed}
              />
              <ProfileNameplate slot={slot} link={pageLink} size="phone" />
            </div>
          </div>
          {sheet?.frame && <FrameOverlay frame={sheet.frame} />}
        </div>

        {hasMessagesTab && (
          <div className="mt-3">
            <SegmentedControl
              label="Profile sections"
              segments={PROFILE_TABS}
              value={activeTab}
              onChange={setPickedTab}
              fill
            />
          </div>
        )}

        {hasMessagesTab && activeTab === 'messages' && (
          <div className="mt-4">
            <SectionHeader
              title="Recent messages"
              detail={history && history.length > 0 ? String(history.length) : null}
              className="mb-2"
            />
            {history === null ? null : history.length === 0 ? (
              <div className="text-[12.5px] text-textMuted">Nothing from them in this chat yet.</div>
            ) : (
              <ul className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-2.5 gap-y-1.5">
                {[...history].reverse().map((row) => (
                  <li key={row.id} className="col-span-2 grid grid-cols-subgrid text-[14px] leading-snug">
                    <span className="whitespace-nowrap tabular-nums text-textMuted text-[12px] pt-[2px]">
                      {clock(row.at)}
                    </span>
                    <span className="min-w-0 break-words text-textPrimary">{row.content}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <>
            {member && (
              <>
                <RelicShowcase relics={relics} accent={sheet?.accent} onImageFailed={markImageFailed} />
                {badges}
                <MemberSections profile={member} accent={sheet?.accent} />
              </>
            )}

            {standing && (
              <div className="mt-4">
                <SubStandingRow standing={standing} badgeArt={wornSubBadgeArt(wornBadges)} size="sheet" />
              </div>
            )}

            {userId && (
              <ChatterTools
                userId={userId}
                login={username}
                displayName={user.displayName}
                channelId={channelId}
                channelName={channelName}
              />
            )}

            {!member && badges}

            <SheetWatchSection userId={userId} displayName={user.displayName} active={open} />
          </>
        )}
      </div>
    </MobileSheet>
  );
};
