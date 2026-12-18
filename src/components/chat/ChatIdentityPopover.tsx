// In-chat popover for 1-click Closet look switching and quick cosmetic swaps on Twitch chats.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  CaretDown,
  CaretUp,
  CoatHanger,
  Globe,
  MagnifyingGlass,
  Prohibit,
  UserCircle,
  X,
} from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import {
  buildQuickSeventvBadgeSelection,
  ensureCosmeticsClosetStarted,
  NAMED_TWITCH_CHAT_COLORS,
  normalizeTwitchChatColor,
  twitchChatColorHex,
  useCosmeticsClosetStore,
} from '../../stores/cosmeticsClosetStore';
import { ClosetLooks } from './ClosetLooks';
import { usePicksStore } from '../../mobile/profile/picksStore';
import { applyLocalCosmeticSelection } from '../../services/cosmeticsCache';
import { computePaintStyle } from '../../services/seventvService';
import { useNameColorAdjust } from '../../hooks/useNameColor';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { usePopoverTrigger, type PopoverControl } from './usePopoverTrigger';
import { useTooltipStore } from '../../stores/TooltipStore';
import { openProfileCustomizeInMain } from '../../utils/openProfileCustomizeInMain';
import { exitPlayerFullscreen } from '../../utils/windowFullscreen';
import { rankForStored, sortByTier } from '../../utils/badgeOrder';
import { Tooltip } from '../ui/Tooltip';
import { FallbackImage } from '../FallbackImage';
import type { ChatIdentityBadge, ExternalPickerView, NamedChatColor } from '../../types/profileView';
import {
  applyOptimisticAuthorityBadge,
  applyOptimisticChannelBadge,
  formatChannelBadgeError,
  getCachedChannelBadges,
  isApprovalClosedError,
  isChannelBadgesResult,
  normalizeChannelLogin,
  setCachedChannelBadges,
  type ChannelBadgesResult,
} from '../../utils/channelBadgesCache';
import { computeCoords, POPOVER_WIDTH, type PopoverCoords } from './identityPopoverPlacement';
import { t as translate, useT } from '../../i18n';

const LIGHT_WARN =
  '[html[data-theme-tone=light]_&]:text-[color-mix(in_srgb,var(--color-warning)_52%,black)]';

export interface ChatIdentityPopoverProps {
  /** Opened from another button, which it hangs from; it draws none of its own. */
  control?: PopoverControl;
  variant?: 'header' | 'bar';
  /** Active Twitch channel login when opened inside a channel chat. */
  channelLogin?: string | null;
  /** Active Twitch channel numeric ID when already known. */
  channelId?: string | null;
  /** Optional display label for the active channel (defaults to channelLogin). */
  channelDisplayName?: string | null;
}

export default function ChatIdentityPopover({
  variant = 'header',
  control,
  channelLogin,
  channelId,
  channelDisplayName,
}: ChatIdentityPopoverProps) {
  const t = useT();
  const [tab, setTab] = useState<'closet' | 'swap'>('closet');
  const [coords, setCoords] = useState<PopoverCoords>({ top: 48, left: 8 });
  const { open, setOpen, triggerRef } = usePopoverTrigger(control, (from) => setCoords(computeCoords(from)));
  const [swapQuery, setSwapQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [showAllChannelOverrides, setShowAllChannelOverrides] = useState(false);
  const [channelReloadSeq, setChannelReloadSeq] = useState(0);
  const normalizedChannel = normalizeChannelLogin(channelLogin);
  const channelLabel = (channelDisplayName || channelLogin || '').trim().replace(/^#+/, '');
  const [channelState, setChannelState] = useState<{
    userId: string;
    login: string;
    settledKey: string;
    error: string | null;
    data: ChannelBadgesResult | null;
  }>({
    userId: '',
    login: '',
    settledKey: '',
    error: null,
    data: null,
  });
  const channelMutationSeqRef = useRef(0);
  const popoverRef = useRef<HTMLDivElement>(null);

  const currentUser = useAppStore((s) => s.currentUser);
  const shadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';
  const storedBadgeOrder = useAppStore((s) => s.settings.chat_design?.badge_order);
  const looks = useCosmeticsClosetStore((s) => s.looks);
  const ext = usePicksStore((s) => s.ext);
  const sn = usePicksStore((s) => s.sn);

  const userId = currentUser?.user_id ?? '';
  const login = currentUser?.login || currentUser?.username || '';
  const displayName = currentUser?.display_name || login || 'You';
  const channelFetchKey =
    open && userId && normalizedChannel ? `${userId}:${normalizedChannel}:${channelReloadSeq}` : '';

  useEffect(() => {
    ensureCosmeticsClosetStarted();
  }, []);

  useEffect(() => {
    if (!open || !userId) return;
    void usePicksStore.getState().loadPicks({ userId, login, displayName });
  }, [open, userId, login, displayName]);

  useEffect(() => {
    if (!channelFetchKey || !normalizedChannel || !userId) return;
    let cancelled = false;
    const mutationSeq = channelMutationSeqRef.current;
    const cached = getCachedChannelBadges(userId, normalizedChannel);
    void invoke<unknown>('fetch_channel_identity_badges', {
      channelLogin: normalizedChannel,
    })
      .then((res) => {
        if (cancelled || channelMutationSeqRef.current !== mutationSeq) return;
        if (isChannelBadgesResult(res)) {
          setCachedChannelBadges(userId, normalizedChannel, res);
          setChannelState({
            userId,
            login: normalizedChannel,
            settledKey: channelFetchKey,
            error: null,
            data: res,
          });
        } else {
          setChannelState((prev) => ({
            userId,
            login: normalizedChannel,
            settledKey: channelFetchKey,
            error: null,
            data: prev.userId === userId && prev.login === normalizedChannel ? prev.data : cached,
          }));
        }
      })
      .catch((err) => {
        if (cancelled || channelMutationSeqRef.current !== mutationSeq) return;
        setChannelState((prev) => ({
          userId,
          login: normalizedChannel,
          settledKey: channelFetchKey,
          error: String(err),
          data: prev.userId === userId && prev.login === normalizedChannel ? prev.data : cached,
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [channelFetchKey, normalizedChannel, userId]);

  const close = useCallback(() => {
    setOpen(false);
    setSwapQuery('');
    setShowAllChannelOverrides(false);
  }, []);

  const markInside = useOutsidePress(open, [triggerRef, popoverRef], close);

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => {
      const el = popoverRef.current;
      if (el && !el.contains(document.activeElement)) {
        el.focus();
      }
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
        queueMicrotask(() => triggerRef.current?.focus());
      }
    };
    const updateCoords = () => {
      const next = computeCoords(triggerRef.current);
      setCoords((prev) => (prev.top === next.top && prev.left === next.left ? prev : next));
    };
    const onScroll = (e: Event) => {
      const target = e.target;
      const trigger = triggerRef.current;
      if (
        target !== document &&
        target !== window &&
        target instanceof Node &&
        (!trigger || !target.contains(trigger))
      ) {
        return;
      }
      updateCoords();
    };
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, close]);

  const handleToggleOpen = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!open) {
      useTooltipStore.getState().hideTooltip();
      setCoords(computeCoords(e.currentTarget));
      setOpen(true);
    } else {
      close();
    }
  };

  const adjustNameColor = useNameColorAdjust();
  const wornPaint = useMemo(() => ext?.paints.find((p) => p.worn) ?? null, [ext]);
  const wornSeventvBadge = useMemo(() => ext?.seventv_badges.find((b) => b.worn) ?? null, [ext]);
  const wornTwitchBadge = useMemo(
    () => ext?.twitch_selectable.find((b) => b.is_selected) ?? null,
    [ext],
  );
  const channelData =
    normalizedChannel && userId
      ? (channelState.userId === userId && channelState.login === normalizedChannel
          ? channelState.data
          : null) ?? getCachedChannelBadges(userId, normalizedChannel)
      : null;
  const channelError =
    channelState.userId === userId &&
    channelState.login === normalizedChannel &&
    channelState.settledKey === channelFetchKey
      ? channelState.error
      : null;
  const channelLoading = Boolean(
    channelFetchKey && !channelData && !channelError && channelState.settledKey !== channelFetchKey,
  );
  const wornChannelBadge = useMemo(
    () => channelData?.badges.find((b) => b.is_selected) ?? null,
    [channelData],
  );
  const wornAuthorityBadge = useMemo(
    () => channelData?.authority_badges.find((b) => b.is_selected) ?? null,
    [channelData],
  );
  const previewTwitchBadge = wornChannelBadge ?? wornTwitchBadge;
  const wornSnBadge = useMemo(
    () => (sn && !sn.badge_hidden ? sn.badges.find((b) => b.worn) ?? null : null),
    [sn],
  );
  const activeColorHex = useMemo(
    () => adjustNameColor(twitchChatColorHex(ext?.chat_color) ?? '#9146ff') ?? '#9146ff',
    [ext, adjustNameColor],
  );

  const namedColors = useMemo<readonly NamedChatColor[]>(
    () =>
      ext?.named_colors && ext.named_colors.length > 0
        ? ext.named_colors
        : NAMED_TWITCH_CHAT_COLORS.map(({ labelKey, value, hex }) => ({
            label: t(labelKey),
            value,
            hex,
          })),
    [ext, t],
  );
  const activeIsCustomHex = useMemo(() => {
    const raw = ext?.chat_color?.toLowerCase();
    if (!raw || !/^#[0-9a-f]{6}$/.test(raw)) return false;
    return !namedColors.some((c) => c.hex.toLowerCase() === raw);
  }, [ext, namedColors]);

  const filterTerm = swapQuery.trim().toLowerCase();
  const channelExclusiveSet = useMemo(
    () => new Set(channelData?.channel_exclusive_ids ?? []),
    [channelData],
  );
  const filteredChannelBadges = useMemo(() => {
    const list = channelData?.badges ?? [];
    if (!filterTerm) return list;
    return list.filter(
      (b) => b.title.toLowerCase().includes(filterTerm) || b.id.toLowerCase().includes(filterTerm),
    );
  }, [channelData, filterTerm]);
  const channelPrimaryBadges = useMemo(
    () =>
      filteredChannelBadges.filter(
        (b) => b.is_selected || channelExclusiveSet.has(b.id),
      ),
    [filteredChannelBadges, channelExclusiveSet],
  );
  const channelOverrideBadges = useMemo(
    () =>
      filteredChannelBadges.filter(
        (b) => !b.is_selected && !channelExclusiveSet.has(b.id),
      ),
    [filteredChannelBadges, channelExclusiveSet],
  );
  const filteredAuthorityBadges = useMemo(() => {
    const list = channelData?.authority_badges ?? [];
    if (!filterTerm) return list;
    return list.filter(
      (b) => b.title.toLowerCase().includes(filterTerm) || b.id.toLowerCase().includes(filterTerm),
    );
  }, [channelData, filterTerm]);

  const filteredTwitchBadges = useMemo(() => {
    const list = ext?.twitch_selectable ?? [];
    if (!filterTerm) return list;
    return list.filter(
      (b) => b.title.toLowerCase().includes(filterTerm) || b.id.toLowerCase().includes(filterTerm),
    );
  }, [ext, filterTerm]);

  const filteredSeventvBadges = useMemo(() => {
    const list = ext?.seventv_badges ?? [];
    if (!filterTerm) return list;
    return list.filter((b) =>
      `${b.badge.title || ''} ${b.badge.name || ''}`.toLowerCase().includes(filterTerm),
    );
  }, [ext, filterTerm]);

  const filteredPaints = useMemo(() => {
    const list = ext?.paints ?? [];
    if (!filterTerm) return list;
    return list.filter((p) => p.name.toLowerCase().includes(filterTerm));
  }, [ext, filterTerm]);

  const handleQuickTwitchBadge = async (badge: ChatIdentityBadge) => {
    if (!login || !ext || badge.is_selected || busyKey) return;
    const before = ext;
    setBusyKey(`tw:${badge.id}/${badge.version}`);
    usePicksStore.getState().patchExt((e) => ({
      ...e,
      twitch_selectable: e.twitch_selectable.map((b) => ({
        ...b,
        is_selected: b.id === badge.id && b.version === badge.version,
      })),
    }));
    try {
      await invoke('update_chat_identity', {
        channelName: login,
        badgeId: badge.id,
        badgeVersion: badge.version,
      });
    } catch (err) {
      usePicksStore.getState().setExt(before);
      useAppStore.getState().addToast(translate('chat-identity-popover-twitch-badge-failed', { error: String(err) }), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickSeventvBadge = async (entry: ExternalPickerView['seventv_badges'][number] | null) => {
    if (!userId || !ext?.seventv_signed_in || !ext.seventv_user_id || busyKey) return;
    if (entry?.cannot_wear) return;
    const nextId = entry ? (entry.worn ? null : entry.badge.id) : null;
    const before = ext;
    setBusyKey(`7b:${nextId ?? 'none'}`);
    usePicksStore.getState().patchExt((e) => ({
      ...e,
      seventv_badges: e.seventv_badges.map((b) => ({ ...b, worn: b.badge.id === nextId })),
    }));
    try {
      const res = await invoke<{ success: boolean }>('set_seventv_badge', {
        userId: ext.seventv_user_id,
        badgeId: nextId,
      });
      if (!res?.success) throw new Error('7TV refused the badge update');
      applyLocalCosmeticSelection(userId, buildQuickSeventvBadgeSelection(nextId, entry));
    } catch (err) {
      usePicksStore.getState().setExt(before);
      useAppStore.getState().addToast(translate('chat-identity-popover-seventv-badge-failed', { error: String(err) }), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickPaint = async (entry: ExternalPickerView['paints'][number] | null) => {
    if (!userId || !ext?.seventv_signed_in || !ext.seventv_user_id || busyKey) return;
    if (entry?.cannot_wear) return;
    const nextId = entry ? (entry.worn ? null : entry.id) : null;
    const before = ext;
    setBusyKey(`7p:${nextId ?? 'none'}`);
    usePicksStore.getState().patchExt((e) => ({
      ...e,
      paints: e.paints.map((p) => ({ ...p, worn: p.id === nextId })),
    }));
    try {
      const res = await invoke<{ success: boolean }>('set_seventv_paint', {
        userId: ext.seventv_user_id,
        paintId: nextId,
      });
      if (!res?.success) throw new Error('7TV refused the paint update');
      applyLocalCosmeticSelection(
        userId,
        nextId ? { paintId: nextId, paint: entry?.def } : { paintId: null, paint: null },
      );
    } catch (err) {
      usePicksStore.getState().setExt(before);
      useAppStore.getState().addToast(translate('chat-identity-popover-seventv-paint-failed', { error: String(err) }), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickColor = async (named: NamedChatColor) => {
    if (!userId || !ext || busyKey) return;
    if (ext.chat_color?.toLowerCase() === named.hex.toLowerCase()) return;
    const before = ext;
    setBusyKey(`color:${named.value}`);
    usePicksStore.getState().patchExt((e) => ({ ...e, chat_color: named.hex }));
    try {
      await invoke('update_user_chat_color', {
        targetUserId: userId,
        color: normalizeTwitchChatColor(named.value),
      });
    } catch (err) {
      usePicksStore.getState().setExt(before);
      useAppStore.getState().addToast(translate('chat-identity-popover-color-failed', { error: String(err) }), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickChannelBadge = async (badge: ChatIdentityBadge | null) => {
    const targetChannelId = channelData?.channel_id || channelId || '';
    const targetLogin = normalizedChannel;
    const targetUserId = userId;
    if (!targetLogin || !targetUserId || !channelData || !targetChannelId || busyKey) return;
    if (badge === null && !channelData.has_override) return;
    if (badge !== null && badge.is_selected) return;

    const before = channelData;
    const optimistic = applyOptimisticChannelBadge(before, badge);
    const myBusyKey = badge ? `ch:${badge.id}/${badge.version}` : 'ch:global';
    channelMutationSeqRef.current += 1;
    setBusyKey(myBusyKey);
    setCachedChannelBadges(targetUserId, targetLogin, optimistic);
    setChannelState({
      userId: targetUserId,
      login: targetLogin,
      settledKey: channelFetchKey,
      error: null,
      data: optimistic,
    });
    try {
      await invoke('update_channel_chat_identity', {
        channelId: targetChannelId,
        badgeId: badge ? badge.id : '',
        badgeVersion: badge ? badge.version : '',
        authority: false,
      });
    } catch (err) {
      setCachedChannelBadges(targetUserId, targetLogin, before);
      setChannelState((prev) =>
        prev.userId === targetUserId && prev.login === targetLogin
          ? { ...prev, data: before }
          : prev,
      );
      if (!isApprovalClosedError(err)) {
        useAppStore
          .getState()
          .addToast(formatChannelBadgeError(err, translate('chat-identity-popover-channel-badge-failed'), translate), 'error');
      }
    } finally {
      setBusyKey((cur) => (cur === myBusyKey ? null : cur));
    }
  };

  const handleQuickAuthorityBadge = async (badge: ChatIdentityBadge) => {
    const targetChannelId = channelData?.channel_id || channelId || '';
    const targetLogin = normalizedChannel;
    const targetUserId = userId;
    if (!targetLogin || !targetUserId || !channelData || !targetChannelId || badge.is_selected || busyKey) return;

    const before = channelData;
    const optimistic = applyOptimisticAuthorityBadge(before, badge);
    const myBusyKey = `auth:${badge.id}/${badge.version}`;
    channelMutationSeqRef.current += 1;
    setBusyKey(myBusyKey);
    setCachedChannelBadges(targetUserId, targetLogin, optimistic);
    setChannelState({
      userId: targetUserId,
      login: targetLogin,
      settledKey: channelFetchKey,
      error: null,
      data: optimistic,
    });
    try {
      await invoke('update_channel_chat_identity', {
        channelId: targetChannelId,
        badgeId: badge.id,
        badgeVersion: badge.version,
        authority: true,
      });
    } catch (err) {
      setCachedChannelBadges(targetUserId, targetLogin, before);
      setChannelState((prev) =>
        prev.userId === targetUserId && prev.login === targetLogin
          ? { ...prev, data: before }
          : prev,
      );
      if (!isApprovalClosedError(err)) {
        useAppStore
          .getState()
          .addToast(formatChannelBadgeError(err, translate('chat-identity-popover-role-badge-failed'), translate), 'error');
      }
    } finally {
      setBusyKey((cur) => (cur === myBusyKey ? null : cur));
    }
  };

  const handleConnectDrops = () => {
    close();
    if (useAppStore.getState().isPlayerFullscreen) {
      exitPlayerFullscreen();
    }
    useAppStore.getState().openDrops({ tab: 'settings' });
  };

  const handleManageCustomize = () => {
    close();
    openProfileCustomizeInMain('customize-closet');
  };

  const handleEditProfile = () => {
    close();
    openProfileCustomizeInMain('customize');
  };

  const orderedPreviewBadges = useMemo(() => {
    const items: Array<{ tier: string; key: string; node: React.ReactNode }> = [];
    if (wornAuthorityBadge) {
      items.push({
        tier: 'platform',
        key: `auth:${wornAuthorityBadge.id}/${wornAuthorityBadge.version}`,
        node: (
          <img
            src={wornAuthorityBadge.image_url}
            alt={wornAuthorityBadge.title}
            className="h-4 w-4 shrink-0 object-contain"
          />
        ),
      });
    }
    if (previewTwitchBadge) {
      items.push({
        tier: 'platform',
        key: `tw:${previewTwitchBadge.id}/${previewTwitchBadge.version}`,
        node: (
          <img
            src={previewTwitchBadge.image_url}
            alt={previewTwitchBadge.title}
            className="h-4 w-4 shrink-0 object-contain"
          />
        ),
      });
    }
    if (wornSeventvBadge) {
      items.push({
        tier: '7tv',
        key: `7tv:${wornSeventvBadge.badge.id}`,
        node: (
          <FallbackImage
            src={wornSeventvBadge.badge.url}
            fallbackUrls={wornSeventvBadge.badge.fallbacks}
            alt={wornSeventvBadge.badge.title}
            className="h-4 w-4 shrink-0 object-contain"
          />
        ),
      });
    }
    if (wornSnBadge?.image_url) {
      items.push({
        tier: 'streamnook',
        key: `sn:${wornSnBadge.name}`,
        node: (
          <img
            src={wornSnBadge.image_url}
            alt={wornSnBadge.name}
            className="h-4 w-4 shrink-0 object-contain"
          />
        ),
      });
    }
    return sortByTier(items, rankForStored(storedBadgeOrder));
  }, [wornAuthorityBadge, previewTwitchBadge, wornSeventvBadge, wornSnBadge, storedBadgeOrder]);

  const triggerButton = (
    <Tooltip content={t('chat-identity-popover-closet-tooltip')} side="bottom" disabled={open} suppressPointerFocus>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleOpen}
        aria-label={t('chat-identity-popover-title')}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={
          variant === 'header'
            ? `chat-header-pill inline-flex items-center justify-center transition-colors ${
                open ? 'text-accent-on-surface' : 'text-textSecondary hover:text-textPrimary'
              }`
            : `inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors ${
                open
                  ? 'border-accent/40 bg-accent/10 text-accent-on-surface'
                  : 'border-borderSubtle bg-surface/50 text-textSecondary hover:bg-textPrimary/[0.06] hover:text-textPrimary'
              }`
        }
      >
        <CoatHanger size={variant === 'header' ? 14 : 13} weight="bold" aria-hidden />
      </button>
    </Tooltip>
  );

  return (
    <>
      {control ? null : variant === 'header' ? (
        <div className="chat-header-identity">
          {triggerButton}
        </div>
      ) : (
        triggerButton
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={popoverRef}
                role="dialog"
                aria-label={t('chat-identity-popover-title')}
                tabIndex={-1}
                data-keeps-player-fullscreen=""
                data-sn-owns-keys=""
                onPointerDownCapture={markInside}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: POPOVER_WIDTH,
                  maxWidth: 'calc(100vw - 24px)',
                  zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)',
                }}
                initial={{ opacity: 0, y: -4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                className="glass-flyout rounded-xl border border-borderSubtle p-2.5 shadow-xl outline-none"
              >
                <div className="flex items-center justify-between gap-2 pb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CoatHanger size={15} weight="bold" className="shrink-0 text-accent-on-surface" aria-hidden />
                    <span className="truncate text-[13px] font-semibold text-textPrimary">{t('chat-identity-popover-title')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={t('chat-identity-popover-close')}
                    className="-mr-1 grid h-5 w-5 shrink-0 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                  >
                    <X size={11} weight="bold" aria-hidden />
                  </button>
                </div>

                <div
                  className={`mb-2.5 flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs ${
                    wornPaint
                      ? 'border-borderSubtle bg-textPrimary/[0.04] [html[data-theme-tone=light]_&]:border-white/10 [html[data-theme-tone=light]_&]:bg-[#141418]'
                      : 'border-borderSubtle bg-textPrimary/[0.04]'
                  }`}
                >
                  {orderedPreviewBadges.map((item) => (
                    <span key={item.key} className="inline-flex shrink-0 items-center">
                      {item.node}
                    </span>
                  ))}
                  <span className="min-w-0 truncate">
                    <span
                      className="font-semibold"
                      style={
                        wornPaint
                          ? computePaintStyle(wornPaint.def as never, activeColorHex, shadowMode)
                          : { color: activeColorHex }
                      }
                    >
                      {displayName}
                    </span>
                    <span
                      className={
                        wornPaint
                          ? 'text-textSecondary [html[data-theme-tone=light]_&]:text-white/80'
                          : 'text-textSecondary'
                      }
                    >
                      {t('chat-identity-popover-preview-note')}
                    </span>
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label={t('chat-identity-popover-tabs-label')}
                  className="mb-2.5 grid grid-cols-2 gap-1 rounded-lg border border-borderSubtle bg-textPrimary/[0.04] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'closet'}
                    onClick={() => setTab('closet')}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                      tab === 'closet'
                        ? 'bg-accent/15 text-textPrimary'
                        : 'text-textSecondary hover:text-textPrimary'
                    }`}
                  >
                    {looks.length > 0
                      ? t('chat-identity-popover-closet-tab-count', { count: looks.length })
                      : t('chat-identity-popover-closet-tab')}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'swap'}
                    onClick={() => setTab('swap')}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                      tab === 'swap'
                        ? 'bg-accent/15 text-textPrimary'
                        : 'text-textSecondary hover:text-textPrimary'
                    }`}
                  >
                    {t('chat-identity-popover-one-at-a-time')}
                  </button>
                </div>

                {tab === 'closet' ? (
                  <div className="space-y-2">
                    <ClosetLooks userId={userId} login={login} displayName={displayName} fallbackColor={activeColorHex} />
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <MagnifyingGlass
                        size={13}
                        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-textMuted"
                        aria-hidden
                      />
                      <input
                        type="text"
                        value={swapQuery}
                        onChange={(e) => setSwapQuery(e.target.value)}
                        placeholder={t('chat-identity-popover-search-placeholder')}
                        aria-label={t('chat-identity-popover-search-label')}
                        className="w-full rounded-lg border border-borderSubtle bg-textPrimary/[0.04] py-1.5 pl-8 pr-7 text-xs text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
                      />
                      {swapQuery.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSwapQuery('')}
                          aria-label={t('common-clear-search')}
                          className="absolute right-1.5 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-textMuted transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                        >
                          <X size={11} weight="bold" aria-hidden />
                        </button>
                      )}
                    </div>

                    <div className="custom-scrollbar max-h-72 space-y-3 overflow-y-auto pr-0.5">
                      {normalizedChannel && (
                        <div
                          data-testid="channel-badges-section"
                        >
                          <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px] font-semibold tracking-wider text-textMuted">
                            <span className="truncate">
                              <span className="uppercase">{t('chat-identity-popover-this-channel')}</span>
                              <span className="normal-case font-medium tracking-normal text-textSecondary">
                                {' '}· #{channelLabel}
                              </span>
                            </span>
                            {channelData && !channelData.drops_signed_in ? (
                              <span className={`shrink-0 normal-case font-normal tracking-normal text-warning ${LIGHT_WARN}`}>
                                {t('chat-identity-popover-drops-sign-in')}
                              </span>
                            ) : channelData?.has_override ? (
                              <span className="shrink-0 rounded border border-accent/35 bg-accent/10 px-1.5 py-[1px] text-[10px] font-medium leading-tight normal-case tracking-normal text-textPrimary">
                                {t('common-custom')}
                              </span>
                            ) : channelData ? (
                              <span className="shrink-0 text-[10px] font-normal normal-case tracking-normal text-textMuted">
                                {t('chat-identity-popover-using-global')}
                              </span>
                            ) : null}
                          </div>

                          {channelLoading ? (
                            <div className="grid grid-cols-6 gap-1" aria-label={t('chat-identity-popover-loading-channel')}>
                              {Array.from({ length: 6 }).map((_, idx) => (
                                <div
                                  key={idx}
                                  className="h-9 rounded-lg border border-borderSubtle bg-textPrimary/[0.04]"
                                />
                              ))}
                            </div>
                          ) : channelError && !channelData ? (
                            <div className="flex items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-textPrimary/[0.03] px-2.5 py-2 text-[11px] text-textSecondary">
                              <span className="truncate">{t('chat-identity-popover-channel-load-failed', { channel: channelLabel })}</span>
                              <button
                                type="button"
                                onClick={() => setChannelReloadSeq((n) => n + 1)}
                                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-borderSubtle px-2 py-0.5 text-[11px] font-medium text-textPrimary transition-colors hover:bg-textPrimary/[0.08]"
                              >
                                <ArrowCounterClockwise size={11} aria-hidden />
                                <span>{t('common-retry')}</span>
                              </button>
                            </div>
                          ) : channelData && !channelData.drops_signed_in ? (
                            <div className="flex items-center justify-between gap-2 text-[11px] text-textMuted">
                              <span className="min-w-0">{t('chat-identity-popover-channel-sign-in', { channel: channelLabel })}</span>
                              <button
                                type="button"
                                onClick={handleConnectDrops}
                                className="shrink-0 rounded-md border border-borderSubtle bg-textPrimary/[0.04] px-2 py-1 text-[11px] font-medium text-textPrimary transition-colors hover:bg-textPrimary/[0.10]"
                              >
                                {t('common-connect')}
                              </button>
                            </div>
                          ) : channelData ? (
                            <div className="space-y-2">
                              {filteredAuthorityBadges.length > 0 && (
                                <div>
                                  <div className="mb-1 text-[10px] font-medium text-textMuted">
                                    {t('chat-identity-popover-channel-role')}
                                  </div>
                                  <div className="grid grid-cols-6 gap-1">
                                    {filteredAuthorityBadges.map((badge) => (
                                      <Tooltip
                                        key={`auth:${badge.id}/${badge.version}`}
                                        content={badge.title}
                                        side="top"
                                      >
                                        <button
                                          type="button"
                                          disabled={Boolean(busyKey)}
                                          onClick={() => void handleQuickAuthorityBadge(badge)}
                                          aria-label={t('chat-identity-popover-role-badge-label', { name: badge.title })}
                                          aria-pressed={badge.is_selected}
                                          className={`grid h-9 place-items-center rounded-lg border transition-colors ${
                                            badge.is_selected
                                              ? 'border-accent/50 bg-accent/15'
                                              : 'border-borderSubtle bg-textPrimary/[0.03] hover:bg-textPrimary/[0.07]'
                                          }`}
                                        >
                                          <img
                                            src={badge.image_url}
                                            alt={badge.title}
                                            className="h-5 w-5 object-contain"
                                          />
                                        </button>
                                      </Tooltip>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {filteredChannelBadges.length > 0 ? (
                                <div className="space-y-1.5">
                                  {filteredAuthorityBadges.length > 0 && (
                                    <div className="text-[10px] font-medium text-textMuted">
                                      {t('chat-identity-popover-channel-badge')}
                                    </div>
                                  )}
                                  {(filterTerm || showAllChannelOverrides || channelPrimaryBadges.length > 0) ? (
                                    <div className="grid grid-cols-6 gap-1">
                                      <Tooltip
                                        content={t('chat-identity-popover-use-global-tooltip', { channel: channelLabel })}
                                        side="top"
                                      >
                                        <button
                                          type="button"
                                          disabled={Boolean(busyKey)}
                                          onClick={() => void handleQuickChannelBadge(null)}
                                          aria-label={t('chat-identity-popover-use-global-label', { channel: channelLabel })}
                                          aria-pressed={!channelData.has_override}
                                          className={`flex h-9 flex-col items-center justify-center gap-0.5 rounded-lg border transition-colors ${
                                            !channelData.has_override
                                              ? 'border-accent/50 bg-accent/15 text-textPrimary'
                                              : 'border-borderSubtle bg-textPrimary/[0.03] text-textMuted hover:bg-textPrimary/[0.07] hover:text-textPrimary'
                                          }`}
                                        >
                                          <Globe size={13} aria-hidden />
                                          <span className="text-[8.5px] font-medium leading-none">{t('chat-identity-popover-global')}</span>
                                        </button>
                                      </Tooltip>

                                      {(filterTerm || showAllChannelOverrides
                                        ? filteredChannelBadges
                                        : channelPrimaryBadges
                                      ).map((badge) => {
                                        const isChannelOnly = channelExclusiveSet.has(badge.id);
                                        return (
                                          <Tooltip
                                            key={`ch:${badge.id}/${badge.version}`}
                                            content={
                                              isChannelOnly
                                                ? t('chat-identity-popover-badge-channel-only', { title: badge.title, channel: channelLabel })
                                                : t('chat-identity-popover-badge-override', { title: badge.title, channel: channelLabel })
                                            }
                                            side="top"
                                          >
                                            <button
                                              type="button"
                                              disabled={Boolean(busyKey)}
                                              onClick={() => void handleQuickChannelBadge(badge)}
                                              aria-label={t('chat-identity-popover-badge-in-channel-label', { title: badge.title, channel: channelLabel })}
                                              aria-pressed={badge.is_selected}
                                              className={`grid h-9 place-items-center rounded-lg border transition-colors ${
                                                badge.is_selected
                                                  ? 'border-accent/50 bg-accent/15'
                                                  : 'border-borderSubtle bg-textPrimary/[0.03] hover:bg-textPrimary/[0.07]'
                                              }`}
                                            >
                                              <img
                                                src={badge.image_url}
                                                alt={badge.title}
                                                className="h-5 w-5 object-contain"
                                              />
                                            </button>
                                          </Tooltip>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-textMuted">
                                      {t('chat-identity-popover-using-global-note', { channel: channelLabel })}
                                    </p>
                                  )}

                                  {!filterTerm && channelOverrideBadges.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setShowAllChannelOverrides((v) => !v)}
                                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-textPrimary/[0.03] px-2.5 py-1.5 text-left text-[11px] font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.07] hover:text-textPrimary"
                                    >
                                      <span className="min-w-0 truncate">
                                        {showAllChannelOverrides
                                          ? t('chat-identity-popover-hide-overrides', { channel: channelLabel })
                                          : t('chat-identity-popover-show-overrides', { count: channelOverrideBadges.length })}
                                      </span>
                                      {showAllChannelOverrides ? (
                                        <CaretUp size={12} className="shrink-0" aria-hidden />
                                      ) : (
                                        <CaretDown size={12} className="shrink-0" aria-hidden />
                                      )}
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <p className="text-[11px] text-textMuted">
                                  {filterTerm
                                    ? t('chat-identity-popover-no-matching-channel', { channel: channelLabel })
                                    : t('chat-identity-popover-no-channel-badges', { channel: channelLabel })}
                                </p>
                              )}
                            </div>
                          ) : null}
                        </div>
                      )}

                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                          <span className="truncate">
                            {normalizedChannel ? t('chat-identity-popover-global-twitch-badge') : t('chat-identity-popover-twitch-badge')}
                          </span>
                          {!ext?.drops_signed_in ? (
                            <span className={`shrink-0 normal-case font-normal tracking-normal text-warning ${LIGHT_WARN}`}>
                              {t('chat-identity-popover-drops-sign-in')}
                            </span>
                          ) : normalizedChannel && channelData?.has_override ? (
                            <span className="max-w-[55%] shrink-0 truncate text-[10px] font-normal normal-case tracking-normal text-textMuted">
                              {t('chat-identity-popover-overridden', { channel: channelLabel })}
                            </span>
                          ) : null}
                        </div>
                        {filteredTwitchBadges.length > 0 ? (
                          <div className="grid grid-cols-6 gap-1">
                            {filteredTwitchBadges.map((badge) => (
                              <Tooltip key={`${badge.id}/${badge.version}`} content={badge.title} side="top">
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() => void handleQuickTwitchBadge(badge)}
                                  aria-label={badge.title}
                                  aria-pressed={badge.is_selected}
                                  className={`grid h-9 place-items-center rounded-lg border transition-colors ${
                                    badge.is_selected
                                      ? 'border-accent/50 bg-accent/15'
                                      : 'border-borderSubtle bg-textPrimary/[0.03] hover:bg-textPrimary/[0.07]'
                                  }`}
                                >
                                  <img src={badge.image_url} alt={badge.title} className="h-5 w-5 object-contain" />
                                </button>
                              </Tooltip>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-textMuted">
                            {filterTerm === '' && !ext?.drops_signed_in
                              ? t('chat-identity-popover-twitch-sign-in')
                              : t('chat-identity-popover-no-matching-twitch')}
                          </p>
                        )}
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                          <span>{t('chat-identity-popover-seventv-badge')}</span>
                          {ext && !ext.seventv_signed_in && (
                            <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                              {t('chat-identity-popover-connect-seventv')}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-6 gap-1">
                          <Tooltip content={t('common-none')} side="top">
                            <button
                              type="button"
                              disabled={!ext?.seventv_signed_in || Boolean(busyKey)}
                              onClick={() => void handleQuickSeventvBadge(null)}
                              aria-label={t('chat-identity-popover-no-seventv-badge')}
                              aria-pressed={!wornSeventvBadge}
                              className={`grid h-9 place-items-center rounded-lg border transition-colors disabled:opacity-40 ${
                                !wornSeventvBadge
                                  ? 'border-accent/50 bg-accent/15 text-accent-on-surface'
                                  : 'border-borderSubtle bg-textPrimary/[0.03] text-textMuted hover:bg-textPrimary/[0.07]'
                              }`}
                            >
                              <Prohibit size={15} aria-hidden />
                            </button>
                          </Tooltip>
                          {filteredSeventvBadges.map((entry) => (
                            <Tooltip
                              key={entry.badge.id}
                              content={entry.cannot_wear ? t('chat-identity-popover-seventv-sub-required', { title: entry.badge.title ?? '' }) : entry.badge.title}
                              side="top"
                            >
                              <button
                                type="button"
                                disabled={!ext?.seventv_signed_in || entry.cannot_wear || Boolean(busyKey)}
                                onClick={() => void handleQuickSeventvBadge(entry)}
                                aria-label={entry.badge.title}
                                aria-pressed={entry.worn}
                                className={`grid h-9 place-items-center rounded-lg border transition-colors ${
                                  entry.worn
                                    ? 'border-accent/50 bg-accent/15'
                                    : 'border-borderSubtle bg-textPrimary/[0.03] hover:bg-textPrimary/[0.07]'
                                } ${entry.cannot_wear ? 'opacity-40' : ''}`}
                              >
                                <FallbackImage
                                  src={entry.badge.url}
                                  fallbackUrls={entry.badge.fallbacks}
                                  alt={entry.badge.title}
                                  className="h-5 w-5 object-contain"
                                />
                              </button>
                            </Tooltip>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                          <span>{t('chat-identity-popover-seventv-paint')}</span>
                          {ext && !ext.seventv_signed_in && (
                            <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                              {t('chat-identity-popover-connect-seventv')}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          <button
                            type="button"
                            disabled={!ext?.seventv_signed_in || Boolean(busyKey)}
                            onClick={() => void handleQuickPaint(null)}
                            aria-pressed={!wornPaint}
                            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                              !wornPaint
                                ? 'border-accent/50 bg-accent/15 text-accent-on-surface'
                                : 'border-borderSubtle bg-textPrimary/[0.03] text-textSecondary hover:bg-textPrimary/[0.07]'
                            }`}
                          >
                            <Prohibit size={13} aria-hidden />
                            <span>{t('common-none')}</span>
                          </button>
                          {filteredPaints.map((paint) => (
                            <Tooltip
                              key={paint.id}
                              content={paint.cannot_wear ? t('chat-identity-popover-seventv-sub-required', { title: paint.name }) : paint.name}
                              side="top"
                            >
                              <button
                                type="button"
                                disabled={!ext?.seventv_signed_in || paint.cannot_wear || Boolean(busyKey)}
                                onClick={() => void handleQuickPaint(paint)}
                                aria-pressed={paint.worn}
                                className={`truncate rounded-lg border px-2 py-1.5 text-left text-xs font-semibold transition-colors ${
                                  paint.worn
                                    ? 'border-accent/50 bg-accent/15'
                                    : 'border-borderSubtle bg-textPrimary/[0.03] hover:bg-textPrimary/[0.07]'
                                } ${paint.cannot_wear ? 'opacity-40' : ''}`}
                              >
                                <span
                                  className="block truncate"
                                  style={computePaintStyle(paint.def as never, activeColorHex, shadowMode)}
                                >
                                  {paint.name}
                                </span>
                              </button>
                            </Tooltip>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                          <span>{t('chat-identity-popover-chat-color')}</span>
                          {activeIsCustomHex && ext?.chat_color && (
                            <span className="inline-flex items-center gap-1 normal-case text-[10.5px] font-medium text-textSecondary">
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-full border border-borderSubtle"
                                style={{ backgroundColor: ext.chat_color }}
                              />
                              {t('chat-identity-popover-custom-color', { color: ext.chat_color })}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {namedColors.map((c) => {
                            const selected = ext?.chat_color?.toLowerCase() === c.hex.toLowerCase();
                            return (
                              <Tooltip key={c.value} content={c.label} side="top">
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() => void handleQuickColor(c)}
                                  aria-label={c.label}
                                  aria-pressed={selected}
                                  className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
                                    selected ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : 'border-borderSubtle'
                                  }`}
                                  style={{ backgroundColor: c.hex }}
                                />
                              </Tooltip>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-borderSubtle pt-2">
                  <button
                    type="button"
                    onClick={handleEditProfile}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-borderSubtle bg-textPrimary/[0.03] px-2 py-1.5 text-xs font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                  >
                    <UserCircle size={14} aria-hidden />
                    <span>{t('chat-identity-popover-customize-profile')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleManageCustomize}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-borderSubtle bg-textPrimary/[0.03] px-2 py-1.5 text-xs font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                  >
                    <span>{t('chat-identity-popover-manage-closet')}</span>
                    <ArrowSquareOut size={14} aria-hidden />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
