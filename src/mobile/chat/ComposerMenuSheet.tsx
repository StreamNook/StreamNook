// The menu behind the composer's trailing button when there is nothing to send.
// Send and this share one slot, so the composer never carries a dead button.
import React, { useMemo, useRef, useState } from 'react';
import { ArrowsClockwise, ArrowsLeftRight, Bell, BellSlash, BookmarkSimple, Tray, CaretRight, ChatsCircle, Funnel, GearSix, Heart, HeartBreak, MagnifyingGlass, Palette, PencilSimpleLine, PushPin, ShieldCheck, SlidersHorizontal, Terminal, Translate, X } from 'phosphor-react';
import { translateWholeChat } from '../../utils/translateWholeChat';
import {
  Fingerprint as ModeUnique,
  Heart as ModeFollowers,
  Smile as ModeEmotes,
  Star as ModeSubs,
  Timer as ModeSlow,
  type LucideIcon,
} from 'lucide-react';
import { MobileSheet } from '../ui/MobileSheet';
import { fitCount } from '../../utils/fitNumber';
import { GroupCard, GroupFooter, GroupLabel, GroupRow } from '../ui/GroupedList';
import { useChannelSocial } from '../../hooks/useChannelSocial';
import { platformTerms } from '../../utils/platformTerms';
import { type ProviderId } from '../../types/providers';
import type { RoomModeKind, RoomModeView } from '../../stores/chatConnectionStore';
import { useChatTabsStore } from './chatTabsStore';
import { ChatFromSheet } from './ChatFromSheet';
import { ChatSettingsSheet } from './ChatSettingsSheet';
import { MobileChatFilterSheet } from './MobileChatFilterSheet';
import { MobileChatIdentitySheet } from './MobileChatIdentitySheet';
import { MobileChatSearchSheet } from './MobileChatSearchSheet';
import { useMobileNavStore } from '../navStore';
import {
  useActiveLocalViews,
  useSavedChatFilterId,
} from '../../stores/localChatViewStore';
import { sliceLookupKey } from '../../utils/providerKey';
import { normalizeAutoTranslateKey } from '../../utils/chatTranslation';
import { ProviderMark } from '../../components/ProviderLogo';
import { useAppStore } from '../../stores/AppStore';
import { mutedIncludes, setLiveAlert } from '../notifyChannels';
import { setFavoriteChannel, useIsFavorite, type FavoriteRef } from '../../utils/favoriteDoor';
import { GlassHeart, SubscribeBadge, favoriteLabel } from '../ui/menuIcons';
import { CharityMark } from '../../components/charity/DonateButton';
import { useUnbanRequests } from '../../components/chat/unbanRequests';
import { useChatProfileControl } from '../../components/chat/chatProfileContextStore';
import { ChatProfileIconGlyph } from '../../components/chat/ChatProfileIconGlyph';
import { chatProfileDisplayName } from '../../utils/chatProfiles';
import { useT } from '../../i18n';

// The same glyph per mode as the composer's room-mode icon, so the icon you
// tapped is the one you find named here.
const MODE_ICONS: Record<RoomModeKind, LucideIcon> = {
  subs_only: ModeSubs,
  emote_only: ModeEmotes,
  followers_only: ModeFollowers,
  slow: ModeSlow,
  unique: ModeUnique,
};

// Every action row's glyph: phosphor's outline weight, one size, centered in
// the same 24px box, so no row's icon out-pulls another.
const ICON = 22;

interface Props {
  open: boolean;
  onClose: () => void;
  /** Null when no chat is open. The bare login / slug the platform uses. */
  activeChannel: string | null;
  sliceKey?: string | null;
  provider: ProviderId;
  activeLabel: string | null;
  /** Broadcaster id, for follow/unfollow. Null when no chat is open. */
  channelId: string | null;
  isModerator: boolean;
  /** The room's modes in Rust's words, shown as context. Null when the room
   *  has none. */
  roomModes: RoomModeView | null;
  modToolsOn: boolean;
  onToggleModTools: () => void;
  onAddChat: () => void;
  onReload: () => void;
  /** Opens the chat command browser. Absent when no chat is open. */
  onBrowseCommands?: () => void;
  /** Opens the stream manager. Absent where there is nothing to manage
   *  (not a Twitch chat you moderate or own). */
  onManageChannel?: () => void;
  /** The room's moderation sheet (moderators, Twitch). */
  onModeration?: () => void;
  /** Opens the room's pin, folded away by Pinned Messages > Style: Hidden.
   *  Absent while no pin waits there. */
  onShowPinned?: () => void;
  /** Absent for the stream-following tab, which is not closable. */
  onCloseChat?: () => void;
  onOpenProfiles?: () => void;
  /** The inbox, while a narrow message bar has no room for its tray: its
   *  row and count live here instead. Absent while the tray is on the bar. */
  inbox?: { unread: number; open: () => void };
}

export const ComposerMenuSheet: React.FC<Props> = ({
  open,
  onClose,
  activeChannel,
  sliceKey,
  provider,
  activeLabel,
  channelId,
  isModerator,
  roomModes,
  modToolsOn,
  onToggleModTools,
  onAddChat,
  onReload,
  onBrowseCommands,
  onManageChannel,
  onModeration,
  onShowPinned,
  onCloseChat,
  onOpenProfiles,
  inbox,
}) => {
  // The stream's own chat closes with the player unless you keep it; every
  // other open chat is already one of yours.
  const t = useT();
  const streamTab = useChatTabsStore((s) => {
    const row = s.tabs.find((tab) => tab.channel === s.activeChannel);
    return row?.pinnedToStream ? row : null;
  });
  const keep = useChatTabsStore((s) => s.keep);
  const [chatFromOpen, setChatFromOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [identityOpen, setIdentityOpen] = useState(false);
  const pendingSheetRef = useRef<'filters' | 'search' | 'profiles' | 'identity' | null>(null);
  const currentUser = useAppStore((s) => s.currentUser);
  const { profile: activeProfile } = useChatProfileControl();

  const effectiveSliceKey =
    sliceKey ?? (activeChannel ? sliceLookupKey(provider, activeChannel) : null);
  const activeLocalViews = useActiveLocalViews(effectiveSliceKey);
  const savedFilterId = useSavedChatFilterId(effectiveSliceKey);
  const activeFilterCount =
    activeLocalViews.filter((v) => v !== 'r9k').length + (savedFilterId ? 1 : 0);
  const chatTranslation = useAppStore((s) => s.settings.chat_translation);
  const autoTranslateKey = normalizeAutoTranslateKey(effectiveSliceKey);
  const globalAutoTranslate = chatTranslation?.auto_translate_global === true;
  const channelAutoTranslate =
    autoTranslateKey !== null &&
    (chatTranslation?.auto_translate_channels ?? []).some(
      (ch) => normalizeAutoTranslateKey(ch) === autoTranslateKey,
    );
  const autoTranslateActive = globalAutoTranslate || channelAutoTranslate;

  // The desktop client's follow logic, ported rather than reimplemented: this
  // hook lives in hooks/ precisely so several surfaces can share it, and it
  // already backs the desktop player overlay and MultiNook tiles.
  //
  // `enabled: open` matters. The sheet is always mounted, and the hook also
  // checks subscription status on mount, so running it unconditionally would
  // fire those lookups for every chat all the time. That flag exists for exactly
  // this (MultiNook runs it only for the focused tile).
  //
  // Its subscribe half opens the platform's own checkout in the login overlay.
  // Follow stays Twitch-only here (it needs the Twitch channel id); subscribe
  // works for Kick rooms too, whose state comes from the Kick account sync.
  const {
    isFollowing,
    followLoading,
    handleFollowClick,
    unfollowArmed,
    isSubscribed,
    hasSubHistory,
    subscriberBadgeUrl,
    handleSubscribeClick,
    charity,
    handleDonateClick,
  } = useChannelSocial({
    provider,
    userId: channelId,
    userLogin: activeChannel,
    userName: activeLabel,
    enabled: open && !!activeChannel,
  });
  const terms = platformTerms(provider, t);
  // The Moderation row counts who is asking to be unbanned; the sheet it
  // opens lists them. Read only while this menu is open.
  const { rows: unbanRows } = useUnbanRequests(
    channelId ?? '',
    activeChannel ?? '',
    open && !!onModeration && !!channelId && !!activeChannel,
  );
  const canSubscribe = !!activeChannel && (provider === 'twitch' || provider === 'kick');

  // Favorite, for the room you are in: a Twitch room by its id when known (by
  // its login until then; Rust resolves it), a Kick room by its slug. The
  // row is there for every Twitch and Kick room when the menu opens.
  const roomAvatar = useChatTabsStore((s) => s.tabs.find((tab) => tab.channel === s.activeChannel)?.avatar ?? null);
  const favoriteRef = useMemo<FavoriteRef | null>(
    () =>
      activeChannel && (provider === 'twitch' || provider === 'kick')
        ? {
            provider,
            userId: provider === 'twitch' ? channelId : null,
            userLogin: activeChannel,
            userName: activeLabel,
            avatar: roomAvatar,
          }
        : null,
    [activeChannel, provider, channelId, activeLabel, roomAvatar],
  );
  const isFavorite = useIsFavorite(favoriteRef);
  // Until Rust's lists land the row holds its place and ignores a press, so
  // nothing appears or moves under the finger; its label settles in place.
  const followingApplied = useAppStore((s) => s.followingApplied);

  // Follow sits at the top; Unfollow at the bottom with the other row that
  // takes something away. Where the row sits is decided once per opening, so
  // a tap flips its label in place (the confirmation) instead of moving it.
  const [lastOpen, setLastOpen] = useState(open);
  const [followSlot, setFollowSlot] = useState<'top' | 'bottom' | null>(null);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setFollowSlot(null);
  }
  if (open && followSlot === null && isFollowing !== null) setFollowSlot(isFollowing ? 'bottom' : 'top');
  // Live alerts shows for every Twitch room, followed or not (PLAN 4.12): its
  // state is a local read, so the row is there when the sheet opens and never
  // appears under the finger. A mute on a channel you do not follow is
  // harmless and holds if you follow later.
  const alertsRow = provider === 'twitch' && !!activeChannel;
  // Subscribed, so a press here (or the player's bell) re-renders the value.
  const mutedChannels = useAppStore((s) => s.settings.live_notifications?.muted_live_channels);
  const alertsOn = !!activeChannel && !mutedIncludes(mutedChannels, activeChannel);
  // Held back until the status is known (`isFollowing` is null while
  // checking) rather than guessing a label and flipping it a moment later.
  // The sheet stays open on tap.
  const followRow =
    channelId && isFollowing !== null && followSlot !== null ? (
      <GroupRow
        onClick={() => void handleFollowClick()}
        disabled={followLoading}
        className={isFollowing ? '!text-error' : ''}
        icon={isFollowing ? <HeartBreak size={ICON} /> : <Heart size={ICON} className="text-success" />}
      >
        {/* A second tap unfollows (SN-264): the sheet stays open, so the
            row says what the next tap will do. */}
        {activeLabel
          ? unfollowArmed
            ? t('m-composer-menu-sheet-unfollow-again-named', { name: activeLabel })
            : isFollowing
              ? t('m-composer-menu-sheet-unfollow-named', { name: activeLabel })
              : t('m-composer-menu-sheet-follow-named', { name: activeLabel })
          : unfollowArmed
            ? t('m-composer-menu-sheet-unfollow-again')
            : isFollowing
              ? t('m-composer-menu-sheet-unfollow')
              : t('m-composer-menu-sheet-follow')}
      </GroupRow>
    ) : null;

  return (
    <>
    <MobileSheet
      open={open}
      onClose={onClose}
      onExited={() => {
        const next = pendingSheetRef.current;
        pendingSheetRef.current = null;
        if (next === 'filters') setFilterOpen(true);
        else if (next === 'search') setSearchOpen(true);
        else if (next === 'profiles') onOpenProfiles?.();
        else if (next === 'identity') setIdentityOpen(true);
      }}
      title={activeLabel ?? t('m-composer-menu-sheet-chat')}
      maxHeightFraction={0.5}
    >
      {/* The same grouped pieces as the settings pages, as the iPhone menu
          draws them: the room's modes above, the actions on one card. */}
        {/* Room state lives here rather than above the composer. Followers-only
            while you can still talk is context worth having, not a warning worth
            a permanent line over chat. Status, not actions: one quiet block, its
            lines closer together than the rows below, so it never reads as a
            set of buttons. Each mode carries the composer's glyph for it, its
            name and what it means; the footer says where you stand when every
            mode spares you. */}
        {roomModes && roomModes.modes.length > 0 && (
          <div className="px-4 pb-3">
            <GroupLabel className="mb-2">{t('m-composer-menu-sheet-modes')}</GroupLabel>
            <div className="flex flex-col gap-2">
              {roomModes.modes.map((mode) => {
                const Icon = MODE_ICONS[mode.kind];
                return (
                  <div key={mode.kind} className="flex items-start gap-3">
                    <span className="flex w-[19px] h-[19px] shrink-0 items-center justify-center" aria-hidden>
                      <Icon size={14} strokeWidth={2.2} className="text-textMuted" />
                    </span>
                    <p className="flex-1 min-w-0 text-[13px] leading-[19px]">
                      <span className="font-medium text-textSecondary">{mode.compact}</span>{' '}
                      <span className="text-textMuted">{mode.detail}</span>
                    </p>
                  </div>
                );
              })}
            </div>
            {roomModes.standing && (
              <div className="mt-2 pl-[31px] text-[12px] leading-snug text-textSecondary">
                {roomModes.standing}
              </div>
            )}
          </div>
        )}
      <GroupCard>
        {followRow && followSlot === 'top' && followRow}

        {/* Subscribe, or resubscribe, or gift once subscribed: the same three
            states the desktop control shows, in the platform's own words. The
            sheet closes because the checkout opens over it. */}
        {canSubscribe && (
          <GroupRow
            onClick={() => {
              onClose();
              void handleSubscribeClick();
            }}
            icon={<SubscribeBadge url={subscriberBadgeUrl ?? null} size={ICON} />}
            value={isSubscribed ? t('m-composer-menu-sheet-subscribed') : undefined}
          >
            {!isSubscribed && activeLabel
              ? t('m-composer-menu-sheet-paid-to', {
                  action: hasSubHistory ? terms.paidAgain : terms.paid,
                  name: activeLabel,
                })
              : isSubscribed
                ? terms.paidGift
                : hasSubHistory
                  ? terms.paidAgain
                  : terms.paid}
          </GroupRow>
        )}

        {/* Donate, while the channel runs a Twitch Charity fundraiser: the
            charity and how far it is, then Twitch's own Donate page in the
            login overlay, like Subscribe. The open chat's channel state already
            holds it, so the row is there when the sheet opens. */}
        {charity && (
          <GroupRow
            onClick={() => {
              onClose();
              void handleDonateClick();
            }}
            icon={<CharityMark campaign={charity} size={ICON} />}
            detail={charity.progress_text}
          >
            {t('m-composer-menu-sheet-donate', { name: charity.charity_name })}
          </GroupRow>
        )}

        {/* This channel's live alerts, an On/Off setting like Keep this chat.
            The sheet stays open, so the value flipping is the confirmation. */}
        {alertsRow && activeChannel && (
          <GroupRow
            onClick={() =>
              void setLiveAlert({ provider: 'twitch', userId: channelId ?? '', userLogin: activeChannel }, !alertsOn)
            }
            icon={
              alertsOn ? (
                <Bell size={ICON} weight="fill" className="text-accent" />
              ) : (
                <BellSlash size={ICON} className="text-textSecondary" />
              )
            }
            value={alertsOn ? t('common-on') : t('common-off')}
          >
            {t('m-composer-menu-sheet-live-alerts')}
          </GroupRow>
        )}

        {/* Favorite, right before Add a chat: after Live alerts on Twitch,
            after Subscribe on Kick. The sheet stays open; the heart and the
            words flipping are the confirmation. */}
        {favoriteRef && (
          <GroupRow
            onClick={() => {
              if (followingApplied) void setFavoriteChannel(favoriteRef, !isFavorite);
            }}
            aria-disabled={followingApplied ? undefined : true}
            icon={<GlassHeart on={isFavorite} size={ICON} />}
          >
            {favoriteLabel(isFavorite, t)}
          </GroupRow>
        )}

        <GroupRow
          onClick={() => {
            onAddChat();
            onClose();
          }}
          icon={<ChatsCircle size={ICON} className="text-textSecondary" />}
        >
          {t('m-composer-menu-sheet-add-chat')}
        </GroupRow>

        {/* The stream's chat from another of the streamer's platforms; only the
            stream's own tab, since the choice is per streamer. */}
        {streamTab && (
          <GroupRow
            onClick={() => {
              onClose();
              setChatFromOpen(true);
            }}
            icon={<ArrowsLeftRight size={ICON} className="text-textSecondary" />}
            trailing={<ProviderMark provider={streamTab.provider} size={16} />}
          >
            {t('m-composer-menu-sheet-chat-from')}
          </GroupRow>
        )}

        {inbox && (
          <GroupRow
            onClick={() => {
              onClose();
              inbox.open();
            }}
            icon={<Tray size={ICON} className="text-textSecondary" />}
            trailing={
              inbox.unread > 0 ? (
                <span className="sn-inbox-badge mr-1 min-w-[18px] h-[18px] px-[5px] rounded-full text-[11px] font-bold leading-[18px] text-center tabular-nums">
                  {fitCount(inbox.unread)}
                </span>
              ) : undefined
            }
          >
            {t('m-composer-menu-sheet-inbox')}
          </GroupRow>
        )}

        {onShowPinned && (
          <GroupRow
            onClick={() => {
              onClose();
              onShowPinned();
            }}
            icon={<PushPin size={ICON} className="text-textSecondary" />}
          >
            {t('m-composer-menu-sheet-pinned')}
          </GroupRow>
        )}

        <GroupRow
          onClick={() => {
            onReload();
            onClose();
          }}
          disabled={!activeChannel}
          icon={<ArrowsClockwise size={ICON} className="text-textSecondary" />}
        >
          {t('m-composer-menu-sheet-reload')}
        </GroupRow>

        {streamTab && (
          <GroupRow
            onClick={() => keep(streamTab.channel, !streamTab.kept)}
            icon={
              <BookmarkSimple
                size={ICON}
                weight={streamTab.kept ? 'fill' : 'regular'}
                className={streamTab.kept ? 'text-accent' : 'text-textSecondary'}
              />
            }
            value={streamTab.kept ? t('common-on') : t('common-off')}
          >
            {t('m-composer-menu-sheet-keep')}
          </GroupRow>
        )}

        {onBrowseCommands && (
          <GroupRow
            onClick={() => {
              onClose();
              onBrowseCommands();
            }}
            icon={<Terminal size={ICON} className="text-textSecondary" />}
          >
            {t('m-composer-menu-sheet-commands')}
          </GroupRow>
        )}

        {provider === 'twitch' && Boolean(currentUser?.user_id) && (
          <GroupRow
            onClick={() => {
              pendingSheetRef.current = 'identity';
              onClose();
            }}
            icon={<Palette size={ICON} className="text-textSecondary" />}
            trailing={<CaretRight size={16} className="text-textMuted" />}
          >
            {t('m-composer-menu-sheet-closet')}
          </GroupRow>
        )}

        {onOpenProfiles && (
          <GroupRow
            onClick={() => {
              pendingSheetRef.current = 'profiles';
              onClose();
            }}
            icon={
              activeProfile ? (
                <ChatProfileIconGlyph
                  icon={activeProfile.icon}
                  size={ICON}
                  weight="fill"
                  className="text-accent"
                  style={activeProfile.color ? { color: activeProfile.color } : undefined}
                />
              ) : (
                <SlidersHorizontal size={ICON} className="text-textSecondary" />
              )
            }
            value={activeProfile ? chatProfileDisplayName(activeProfile, t) : t('common-default')}
            trailing={<CaretRight size={16} className="text-textMuted" />}
          >
            {t('m-composer-menu-sheet-profile')}
          </GroupRow>
        )}

        <GroupRow
          disabled={!autoTranslateKey || globalAutoTranslate}
          onClick={() => {
            if (!autoTranslateKey || globalAutoTranslate) return;
            translateWholeChat(autoTranslateKey, !channelAutoTranslate);
          }}
          icon={
            <Translate
              size={ICON}
              weight={autoTranslateActive ? 'fill' : 'regular'}
              className={autoTranslateActive ? 'text-accent' : 'text-textSecondary'}
            />
          }
          value={
            globalAutoTranslate
              ? t('m-composer-menu-sheet-translate-all')
              : channelAutoTranslate
                ? t('common-on')
                : t('common-off')
          }
        >
          {t('m-composer-menu-sheet-translate')}
        </GroupRow>

        <GroupRow
          disabled={!effectiveSliceKey}
          onClick={() => {
            pendingSheetRef.current = 'filters';
            onClose();
          }}
          icon={
            <Funnel
              size={ICON}
              weight={activeFilterCount > 0 ? 'fill' : 'regular'}
              className={activeFilterCount > 0 ? 'text-accent' : 'text-textSecondary'}
            />
          }
          trailing={
            <span className="flex items-center gap-1.5">
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-accent">
                  {activeFilterCount}
                </span>
              )}
              <CaretRight size={16} className="text-textMuted" />
            </span>
          }
        >
          {t('m-composer-menu-sheet-filters')}
        </GroupRow>

        <GroupRow
          onClick={() => {
            pendingSheetRef.current = 'search';
            onClose();
          }}
          icon={<MagnifyingGlass size={ICON} className="text-textSecondary" />}
          trailing={<CaretRight size={16} className="text-textMuted" />}
        >
          {t('m-composer-menu-sheet-search')}
        </GroupRow>

        {/* The Chat settings page over the stream, Landscape Chat first, so the
            overlay and the chat can be tuned without leaving the watch screen. */}
        <GroupRow
          onClick={() => {
            onClose();
            setSettingsOpen(true);
          }}
          icon={<GearSix size={ICON} className="text-textSecondary" />}
          trailing={<CaretRight size={16} className="text-textMuted" />}
        >
          {t('m-chat-settings-sheet-title')}
        </GroupRow>

        {onModeration && (
          <GroupRow
            onClick={() => {
              onClose();
              onModeration();
            }}
            icon={<ShieldCheck size={ICON} className="text-textSecondary" />}
            value={unbanRows.length > 0 ? fitCount(unbanRows.length) : undefined}
            trailing={<CaretRight size={16} className="text-textMuted" />}
          >
            {t('m-composer-menu-sheet-moderation')}
          </GroupRow>
        )}

        {onManageChannel && (
          <GroupRow
            onClick={() => {
              onClose();
              onManageChannel();
            }}
            icon={<PencilSimpleLine size={ICON} className="text-textSecondary" />}
            trailing={<CaretRight size={16} className="text-textMuted" />}
          >
            {t('m-composer-menu-sheet-manage')}
          </GroupRow>
        )}

        {/* Only offered where the actions would actually succeed: Helix rejects
            them without mod powers in this specific channel. On or off reads
            from the color and the trailing word; the glyph keeps its weight. */}
        {isModerator && (
          <GroupRow
            onClick={onToggleModTools}
            icon={<ShieldCheck size={ICON} className={modToolsOn ? 'text-accent' : 'text-textSecondary'} />}
            value={modToolsOn ? t('common-on') : t('common-off')}
          >
            {t('m-composer-menu-sheet-mod-tools')}
          </GroupRow>
        )}

        {onCloseChat && (
          <GroupRow
            onClick={() => {
              onCloseChat();
              onClose();
            }}
            className="!text-error"
            icon={<X size={ICON} />}
          >
            {t('m-composer-menu-sheet-close')}
          </GroupRow>
        )}

        {followRow && followSlot === 'bottom' && followRow}
      </GroupCard>
      {isModerator && modToolsOn && (
        <GroupFooter className="px-4 pt-2">{t('m-composer-menu-sheet-mod-hint')}</GroupFooter>
      )}
    </MobileSheet>
    <ChatSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    <MobileChatFilterSheet
      open={filterOpen}
      onClose={() => setFilterOpen(false)}
      sliceKey={effectiveSliceKey}
      channelLabel={activeLabel}
    />
    <MobileChatSearchSheet
      open={searchOpen}
      onClose={() => setSearchOpen(false)}
      sliceKey={effectiveSliceKey}
      channelLabel={activeLabel}
    />
    <MobileChatIdentitySheet
      open={identityOpen}
      onClose={() => setIdentityOpen(false)}
      onManageInEditProfile={() => useMobileNavStore.getState().setCosmeticsOpen(true)}
    />
    {streamTab && (
      <ChatFromSheet
        open={chatFromOpen}
        onClose={() => setChatFromOpen(false)}
        provider={streamTab.provider}
        channel={streamTab.login}
      />
    )}
    </>
  );
};
