import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../stores/AppStore';
import { Logger } from '../utils/logger';
import { streamProvider, followIdentifier } from '../utils/streamProvider';
import { useFollowsStore } from '../stores/followsStore';
import { useChatConnectionStore } from '../stores/chatConnectionStore';
import { useChannelState } from '../stores/channelStateStore';
import { parseKey, sliceLookupKey } from '../utils/providerKey';
import type { ProviderId } from '../types/providers';
import type { CharityCampaign } from '../types';
import { IS_MOBILE } from '../utils/platform';
import { isApprovalClosed } from '../utils/twitchApproval';
import { subscribeBadgePending } from '../utils/subscribeBadge';
import { onOwnSubSettled, stopOwnSubWatch, watchSubscribePage } from '../utils/ownSubWatch';
import { useConfirmPress } from './useConfirmPress';
import { t as translate } from '../i18n';

/** The USERNOTICE msg-ids that mean your own sub (or gift) went through. */
const OWN_SUB_NOTICE_IDS = new Set([
  'sub',
  'resub',
  'subgift',
  'submysterygift',
  'giftpaidupgrade',
  'primepaidupgrade',
  'anongiftpaidupgrade',
]);

interface ChannelSocialTarget {
  /** Which platform this channel is on. Pass it whenever the channel is NOT the
   *  app's current solo stream, which is any MultiNook tile: without it the hook
   *  falls back to `currentStream`'s platform and a Twitch tile can show, and
   *  write, a Kick channel's follow state. Absent means "use currentStream",
   *  preserving the solo player's behaviour exactly. */
  provider?: ProviderId;
  userId?: string | null;
  userLogin?: string | null;
  userName?: string | null;
  /** When false the hook stays idle — no follow/subscription lookups fire.
   *  Lets MultiNook run it only for the focused tile instead of every cell. */
  enabled?: boolean;
}

export function useChannelSocial({ provider: providerProp, userId, userLogin, userName, enabled = true }: ChannelSocialTarget) {
  const currentUser = useAppStore((s) => s.currentUser);

  const currentStream = useAppStore((s) => s.currentStream);
  // An explicit provider always wins: the caller knows which channel this is,
  // where currentStream only describes the solo player.
  const provider = providerProp ?? streamProvider(currentStream);
  const isTwitch = provider === 'twitch';
  const providerFollows = useFollowsStore((s) => s.follows);
  // Keyed by CHANNEL, not broadcast: see `followIdentifier`, shared with the
  // Home grid's heart so the two surfaces agree on what "follow this" means.
  // With an explicit provider the caller's own login is the identifier.
  const providerChannel: string =
    !isTwitch && !providerProp && currentStream
      ? followIdentifier(currentStream)
      : (userLogin ?? '');

  // Twitch: while a chat is open on the channel, Rust holds the viewer's
  // relationship in its channel state (services/channel_state.rs), read when
  // the chat opened and set at once by a follow, unfollow or sub. A menu then
  // opens with it known and nothing here asks again; only a channel no chat
  // is watching falls back to the lookup below.
  const watchedState = useChannelState(isTwitch ? userLogin : null);
  const pushed = watchedState?.relationship ?? null;
  const hasPushed = pushed !== null;

  const [isFollowing, setIsFollowing] = useState<boolean | null>(null);
  const [followLoading, setFollowLoading] = useState(false);
  const [checkingFollowStatus, setCheckingFollowStatus] = useState(true);
  const [heartDropAnimation, setHeartDropAnimation] = useState(false);

  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [hasSubHistory, setHasSubHistory] = useState<boolean>(false);
  const [cumulativeMonths, setCumulativeMonths] = useState<number>(0);
  const [subscriberBadgeUrl, setSubscriberBadgeUrl] = useState<string | null>(null);
  // Bumped when your sub to this channel may have changed (the subscribe page
  // closed, or Twitch confirmed the sub), so an unwatched channel reads again.
  const [subReadTick, setSubReadTick] = useState(0);
  useEffect(() => {
    if (!enabled || !isTwitch) return;
    return onOwnSubSettled(userLogin, () => setSubReadTick((t) => t + 1));
  }, [enabled, isTwitch, userLogin]);
  // Whether this channel sells the paid tier at all. Twitch/Kick always do; on
  // YouTube most channels have no memberships, so the Join button should not be
  // offered there. Defaults to true so nothing is hidden before the answer lands.
  const [offersMembership, setOffersMembership] = useState<boolean>(true);
  const [membershipTier, setMembershipTier] = useState<string | null>(null);
  const [membershipDuration, setMembershipDuration] = useState<string | null>(null);

  // The channel's member badge, taken from CHAT.
  //
  // Chat already carries the real per-tier art: the adapter reads YouTube's
  // `customThumbnail` off each author's badges, which is why chat renders tiers
  // correctly. Those messages are already flowing over the open connection, so this
  // costs no request at all, and it is the only source that works for someone who
  // is NOT a member (the offers endpoint 400s, and the join page renders its dialog
  // client-side).
  //
  // The LOWEST month count wins: the adapter stores a member badge's tier in
  // `version` as its month count, so the smallest is the badge a new member gets,
  // which is what the Join button should be previewing.
  const chatRevision = useChatConnectionStore((s) => s.revision);
  const chatBadgeRef = useRef<{ key: string; url: string; months: number } | null>(null);
  const badgeTraceRef = useRef<string | null>(null);
  const chatMemberBadge = useMemo(() => {
    void chatRevision;
    if (isTwitch || !userLogin) return null;
    const key = sliceLookupKey(provider, userLogin);
    if (chatBadgeRef.current && chatBadgeRef.current.key !== key) chatBadgeRef.current = null;
    const slice = useChatConnectionStore.getState().channels.get(key);
    for (const raw of slice?.messages ?? []) {
      const badges = (raw as { badges?: { name?: string; version?: string;
        image_url_1x?: string; image_url_2x?: string; image_url_4x?: string }[] })?.badges;
      if (!Array.isArray(badges)) continue;
      for (const b of badges) {
        if (b?.name !== 'subscriber') continue;
        const url = b.image_url_4x || b.image_url_2x || b.image_url_1x;
        if (!url) continue;
        const months = Number(b.version) || 0;
        const held = chatBadgeRef.current;
        if (!held || months < held.months) chatBadgeRef.current = { key, url, months };
      }
    }
    const found = chatBadgeRef.current?.url ?? 'none';
    const stamp = `${key}|${found}|${!!slice}`;
    if (badgeTraceRef.current !== stamp) {
      badgeTraceRef.current = stamp;
      // The backend log on purpose: Logger's info level is off by default, so a
      // trace there never reaches the log file that gets read.
      void invoke('log_frontend_diag', {
        message:
          `[badge] key=${key} slice=${!!slice} messages=${slice?.messages?.length ?? 0} ` +
          `found=${found} months=${chatBadgeRef.current?.months ?? '-'}` +
          (slice
            ? ''
            : ` have=[${[...useChatConnectionStore.getState().channels.keys()].join(',')}]`),
      }).catch(() => { /* diagnostics must never break the render path */ });
    }
    return chatBadgeRef.current?.url ?? null;
  },[isTwitch, provider, userLogin, chatRevision]);

  useEffect(() => {
    if (!enabled) {
      setIsFollowing(null);
      setCheckingFollowStatus(false);
      return;
    }
    if (!isTwitch) {
      setIsFollowing(
        !!providerChannel && useFollowsStore.getState().isFollowed(provider, providerChannel),
      );
      setCheckingFollowStatus(false);
      return;
    }
    // Twitch: Rust answers the follow together with the subscription (below).
    // `providerFollows` is a dep so the state re-derives when the list changes
    // (an import, or a follow made from another surface).
  }, [enabled, isTwitch, provider, providerChannel, providerFollows]);

  useEffect(() => {
    if (!enabled) {
      setIsSubscribed(false);
      setHasSubHistory(false);
      setCumulativeMonths(0);
      setSubscriberBadgeUrl(null);
      setOffersMembership(true);
      setMembershipTier(null);
      setMembershipDuration(null);
      return;
    }
    // Kick: the account sync already imports which channels the user subscribes
    // to, so the answer is in the follow list. No lookup, and it stays right
    // through a re-sync.
    if (provider === 'kick') {
      setIsSubscribed(
        !!providerChannel && useFollowsStore.getState().isSubscribed(provider, providerChannel),
      );
      setHasSubHistory(false);
      setCumulativeMonths(0);
      setSubscriberBadgeUrl(null);
      setOffersMembership(true);
      return;
    }
    if (provider === 'youtube') {
      setHasSubHistory(false);
      setCumulativeMonths(0);
      setSubscriberBadgeUrl(null);
      if (!providerChannel) {
        setIsSubscribed(false);
        setOffersMembership(false);
        return;
      }
      let cancelled = false;
      void invoke<{
        offers: boolean;
        is_member: boolean;
        badge_url?: string | null;
        tier?: string | null;
        duration?: string | null;
      }>('provider_membership', { provider, channel: providerChannel })
        .then((state) => {
          if (cancelled) return;
          setIsSubscribed(!!state?.is_member);
          setOffersMembership(!!state?.offers);
          setSubscriberBadgeUrl(state?.badge_url || null);
          setMembershipTier(state?.tier || null);
          setMembershipDuration(state?.duration || null);
        })
        .catch(() => {
          if (cancelled) return;
          setIsSubscribed(false);
          // Unknown is treated as "offers", so a lookup failure never hides a
          // control the channel may genuinely have.
          setOffersMembership(true);
        });
      return () => {
        cancelled = true;
      };
    }
    if (!userId || !userLogin || !currentUser?.login) {
      setIsFollowing(null);
      setCheckingFollowStatus(false);
      setIsSubscribed(false);
      setHasSubHistory(false);
      setCumulativeMonths(0);
      setSubscriberBadgeUrl(null);
      return;
    }

    if (hasPushed) {
      setCheckingFollowStatus(false);
      return;
    }
    let cancelled = false;
    setCheckingFollowStatus(true);
    void invoke<{
      following: boolean | null;
      subscribed: boolean;
      has_sub_history: boolean;
      cumulative_months: number;
      badge_url: string | null;
    }>('channel_relationship', { channelId: userId, channelLogin: userLogin })
      .then((rel) => {
        if (cancelled) return;
        setIsFollowing(rel.following);
        setIsSubscribed(rel.subscribed);
        setHasSubHistory(rel.has_sub_history);
        setCumulativeMonths(rel.cumulative_months);
        setSubscriberBadgeUrl(rel.badge_url);
      })
      .catch((err) => {
        if (cancelled) return;
        Logger.error('[useChannelSocial] Failed to read the channel relationship:', err);
        setIsFollowing(null);
        setIsSubscribed(false);
        setHasSubHistory(false);
        setSubscriberBadgeUrl(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingFollowStatus(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, userId, userLogin, currentUser?.login, provider, providerChannel, providerFollows, hasPushed, subReadTick]);

  // The channel's own subscriber art, from Rust (`channel_sub_badge`), for
  // Twitch and Kick: the channel's badge, else the platform's standard one,
  // signed in or not. Used when the relationship and chat have none, so the
  // control never shows a placeholder.
  // Art already known (the relationship's or a chatter's badge) needs no ask.
  const knownArt = (pushed ? pushed.badge_url : subscriberBadgeUrl) || chatMemberBadge;
  const artKey = !knownArt && enabled && userLogin && (provider === 'twitch' || provider === 'kick')
    ? `${provider}:${userLogin.toLowerCase()}`
    : '';
  const [channelArt, setChannelArt] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (!artKey) return;
    let cancelled = false;
    void invoke<string>('channel_sub_badge', { provider, channelId: userId ?? null, login: userLogin, months: null })
      .then((url) => {
        if (!cancelled && url) setChannelArt({ key: artKey, url });
      })
      .catch((err) => Logger.warn('[useChannelSocial] channel sub badge:', err));
    return () => {
      cancelled = true;
    };
  }, [artKey, provider, userId, userLogin]);
  const channelArtUrl = channelArt && channelArt.key === artKey ? channelArt.url : null;

  const following = pushed ? pushed.following : isFollowing;

  // An unfollow asks for a second press (SN-264): one stray click must not end
  // a follow someone has kept for years. Following stays one press.
  const unfollowConfirm = useConfirmPress();
  const { press: pressUnfollow, disarm: disarmUnfollow } = unfollowConfirm;

  const handleFollowClick = useCallback(async () => {
    if (followLoading || (isTwitch ? !userId : !providerChannel)) return;
    if (following && !pressUnfollow()) return;

    const action = following ? 'unfollow' : 'follow';

    if (following) {
      setHeartDropAnimation(true);
      await new Promise((resolve) => setTimeout(resolve, 600));
      setHeartDropAnimation(false);
    }

    setFollowLoading(true);
    Logger.debug(`[useChannelSocial] Initiating ${action} for ${userLogin} (ID: ${userId})`);

    try {
      if (isTwitch) {
        const command = following ? 'unfollow_channel' : 'follow_channel';
        await invoke(command, { targetUserId: userId });
      } else {
        const store = useFollowsStore.getState();
        if (following) await store.unfollow(provider, providerChannel);
        else await store.follow(provider, providerChannel, userName ?? undefined);
      }
      const nowFollowing = !following;
      setIsFollowing(nowFollowing);
      Logger.debug(`[useChannelSocial] Successfully ${action}ed ${userLogin}`);
    } catch (err) {
      if (isApprovalClosed(err)) return;
      Logger.error(`[useChannelSocial] ${action} error:`, err);
      useAppStore.getState().addToast(
        translate(
          following ? 'use-channel-social-unfollow-error' : 'use-channel-social-follow-error',
          { name: userName || userLogin || '' },
        ),
        'error',
      );
    } finally {
      setFollowLoading(false);
    }
  }, [userLogin, userId, following, followLoading, isTwitch, provider, providerChannel, userName, pressUnfollow]);

  const subscribeWindowLabelRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const onOwnSubNotice = async (login: string | undefined, msgId: string | undefined) => {
      const currentUserLogin = currentUser?.login?.toLowerCase();

      if (
        currentUserLogin &&
        login?.toLowerCase() === currentUserLogin &&
        msgId &&
        OWN_SUB_NOTICE_IDS.has(msgId) &&
        subscribeWindowLabelRef.current
      ) {
        if (userLogin) stopOwnSubWatch(userLogin);
        useAppStore.getState().addToast(
          translate(
            msgId === 'subgift'
              ? 'use-channel-social-sub-gift-success'
              : 'use-channel-social-sub-success',
          ),
          'success'
        );

        try {
          if (IS_MOBILE) await invoke('close_mobile_login');
          else await invoke('close_login_overlay', { label: subscribeWindowLabelRef.current });
        } catch (e) {
          Logger.warn('[useChannelSocial] Failed to close subscribe overlay:', e);
        }

        subscribeWindowLabelRef.current = null;
      }
    };

    // Rust hands every Twitch USERNOTICE to the chat store already parsed, and
    // the store announces a sub as `provider-activity-detected` (channel key,
    // msg-id, the subscriber's login). `twitch-subscription-detected` comes
    // only from the raw-line fallback when a notice fails to parse; listening
    // to it alone left the subscribe page open after every sub.
    const handleActivity = (event: Event) => {
      const d = (event as CustomEvent<{ provider?: string; channelKey?: string; msgId?: string; username?: string }>).detail;
      if (!d || d.provider !== 'twitch' || !d.channelKey || !userLogin) return;
      if (parseKey(d.channelKey).channel.toLowerCase() !== userLogin.toLowerCase()) return;
      void onOwnSubNotice(d.username, d.msgId);
    };
    const handleRawSub = (event: Event) => {
      const d = (event as CustomEvent<{ login?: string; msgId?: string }>).detail;
      void onOwnSubNotice(d?.login, d?.msgId);
    };

    window.addEventListener('provider-activity-detected', handleActivity);
    window.addEventListener('twitch-subscription-detected', handleRawSub);
    return () => {
      window.removeEventListener('provider-activity-detected', handleActivity);
      window.removeEventListener('twitch-subscription-detected', handleRawSub);
    };
  }, [enabled, currentUser?.login, userLogin]);

  useEffect(() => {
    if (!enabled || !isTwitch || !userLogin) return;
    return onOwnSubSettled(userLogin, () => {
      subscribeWindowLabelRef.current = null;
    });
  }, [enabled, isTwitch, userLogin]);

  const handleSubscribeClick = useCallback(async () => {
    if (!userLogin) return;
    try {
      const label = await invoke<string>('open_subscribe_window', {
        channelLogin: userLogin,
        title: translate('use-channel-social-subscribe-window-title', { name: userName || userLogin }),
        provider,
      });
      subscribeWindowLabelRef.current = label;
      // Twitch posts a resub (Prime included) in chat only once it is shared,
      // so the chat notice may never come: ask Twitch itself while the page is
      // open. Only from "not subscribed", so an upgrade never reads as done.
      const wasSubscribed = pushed ? pushed.subscribed : isSubscribed;
      if (isTwitch && userId && !wasSubscribed) watchSubscribePage(userLogin, userId, label);
    } catch (e) {
      Logger.error('[useChannelSocial] Error opening subscribe window:', e);
      subscribeWindowLabelRef.current = null;
    }
  }, [userLogin, userName, provider, isTwitch, userId, pushed, isSubscribed]);

  // The channel's Twitch Charity fundraiser (Twitch's "Together for Good" runs
  // on it). Rust holds it in the channel state for a chat that is open; a
  // channel no chat watches is asked of Rust once (cached there).
  const charityHeld = isTwitch && watchedState?.charity_at != null;
  const charityKey = enabled && isTwitch && userLogin && !charityHeld ? userLogin.toLowerCase() : '';
  const [lookedUpCharity, setLookedUpCharity] = useState<{ key: string; campaign: CharityCampaign | null } | null>(null);
  useEffect(() => {
    if (!charityKey) return;
    let cancelled = false;
    void invoke<CharityCampaign | null>('channel_charity_campaign', { channelLogin: charityKey })
      .then((campaign) => {
        if (!cancelled) setLookedUpCharity({ key: charityKey, campaign: campaign ?? null });
      })
      .catch((err) => Logger.debug('[useChannelSocial] charity campaign:', err));
    return () => {
      cancelled = true;
    };
  }, [charityKey]);
  const charity: CharityCampaign | null = !enabled || !isTwitch
    ? null
    : charityHeld
      ? (watchedState?.charity ?? null)
      : lookedUpCharity?.key === charityKey
        ? lookedUpCharity.campaign
        : null;

  const handleDonateClick = useCallback(async () => {
    if (!userLogin || !isTwitch) return;
    try {
      await invoke<string>('open_charity_window', { channelLogin: userLogin });
    } catch (e) {
      Logger.error('[useChannelSocial] Error opening the donate page:', e);
      useAppStore.getState().addToast(translate('use-channel-social-donate-error'), 'error');
    }
  }, [userLogin, isTwitch]);

  const badgeUrl = (pushed ? pushed.badge_url : subscriberBadgeUrl) || chatMemberBadge || channelArtUrl;

  return {
    isFollowing: following,
    followLoading,
    checkingFollowStatus: pushed ? false : checkingFollowStatus,
    heartDropAnimation,
    handleFollowClick,
    /** The first unfollow press landed: the next press within a few seconds unfollows. */
    unfollowArmed: unfollowConfirm.armed,
    /** Call when the pointer leaves the control, so it never stays armed. */
    disarmUnfollow,
    isSubscribed: pushed ? pushed.subscribed : isSubscribed,
    // A member's OWN badge when we have it, else the channel's base-tier badge
    // seen in chat, else the channel's art from Rust, so the control is never a
    // bare placeholder.
    subscriberBadgeUrl: badgeUrl,
    /** Twitch or Kick art still on its way: the control keeps an empty slot. */
    subscriberBadgePending: subscribeBadgePending(provider, badgeUrl),
    offersMembership,
    membershipTier,
    membershipDuration,
    hasSubHistory: pushed ? pushed.has_sub_history : hasSubHistory,
    cumulativeMonths: pushed ? pushed.cumulative_months : cumulativeMonths,
    handleSubscribeClick,
    charity,
    handleDonateClick,
  };
}
