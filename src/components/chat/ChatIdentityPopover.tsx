// In-chat popover for 1-click Closet look switching and quick cosmetic swaps on Twitch chats.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';
import { ArrowSquareOut, CoatHanger, MagnifyingGlass, Prohibit, X } from 'phosphor-react';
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
import { Tooltip } from '../ui/Tooltip';
import { FallbackImage } from '../FallbackImage';
import type { ChatIdentityBadge, ExternalPickerView, NamedChatColor } from '../../types/profileView';

const POPOVER_WIDTH = 336;
const LIGHT_WARN =
  '[html[data-theme-tone=light]_&]:text-[color-mix(in_srgb,var(--color-warning)_52%,black)]';

export interface ChatIdentityPopoverProps {
  /** Opened from another button, which it hangs from; it draws none of its own. */
  control?: PopoverControl;
  variant?: 'header' | 'bar';
}

interface PopoverCoords {
  top: number;
  left: number;
}

function computeCoords(el: HTMLElement | null): PopoverCoords {
  if (!el) return { top: 48, left: 8 };
  const r = el.getBoundingClientRect();
  const width = Math.min(POPOVER_WIDTH, Math.max(240, window.innerWidth - 24));
  const left = Math.max(12, Math.min(r.right - width, window.innerWidth - width - 12));
  const top = Math.min(Math.round(r.bottom + 6), Math.max(12, window.innerHeight - 420));
  return { top, left: Math.round(left) };
}

export default function ChatIdentityPopover({ variant = 'header', control }: ChatIdentityPopoverProps) {
  const [tab, setTab] = useState<'closet' | 'swap'>('closet');
  const [coords, setCoords] = useState<PopoverCoords>({ top: 48, left: 8 });
  const { open, setOpen, triggerRef } = usePopoverTrigger(control, (from) => setCoords(computeCoords(from)));
  const [swapQuery, setSwapQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const currentUser = useAppStore((s) => s.currentUser);
  const shadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';
  const looks = useCosmeticsClosetStore((s) => s.looks);
  const ext = usePicksStore((s) => s.ext);
  const sn = usePicksStore((s) => s.sn);

  const userId = currentUser?.user_id ?? '';
  const login = currentUser?.login || currentUser?.username || '';
  const displayName = currentUser?.display_name || login || 'You';

  useEffect(() => {
    ensureCosmeticsClosetStarted();
  }, []);

  useEffect(() => {
    if (!open || !userId) return;
    void usePicksStore.getState().loadPicks({ userId, login, displayName });
  }, [open, userId, login, displayName]);

  const close = useCallback(() => {
    setOpen(false);
    setSwapQuery('');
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
  const wornSnBadge = useMemo(
    () => (sn && !sn.badge_hidden ? sn.badges.find((b) => b.worn) ?? null : null),
    [sn],
  );
  const activeColorHex = useMemo(
    () => adjustNameColor(twitchChatColorHex(ext?.chat_color) ?? '#9146ff') ?? '#9146ff',
    [ext, adjustNameColor],
  );

  const namedColors = useMemo<readonly NamedChatColor[]>(
    () => (ext?.named_colors && ext.named_colors.length > 0 ? ext.named_colors : NAMED_TWITCH_CHAT_COLORS),
    [ext],
  );
  const activeIsCustomHex = useMemo(() => {
    const raw = ext?.chat_color?.toLowerCase();
    if (!raw || !/^#[0-9a-f]{6}$/.test(raw)) return false;
    return !namedColors.some((c) => c.hex.toLowerCase() === raw);
  }, [ext, namedColors]);

  const filterTerm = swapQuery.trim().toLowerCase();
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
      useAppStore.getState().addToast(`Could not switch Twitch badge: ${String(err)}`, 'error');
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
      useAppStore.getState().addToast(`Could not switch 7TV badge: ${String(err)}`, 'error');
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
      useAppStore.getState().addToast(`Could not switch 7TV paint: ${String(err)}`, 'error');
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
      useAppStore.getState().addToast(`Could not update chat color: ${String(err)}`, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleManageCustomize = () => {
    close();
    openProfileCustomizeInMain('customize-closet');
  };

  const triggerButton = (
    <Tooltip content="Closet: change your look" side="bottom" disabled={open} suppressPointerFocus>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleOpen}
        aria-label="Closet and badges"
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
                aria-label="Closet and badges"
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
                    <span className="truncate text-[13px] font-semibold text-textPrimary">Closet and badges</span>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close chat identity popover"
                    className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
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
                  {wornTwitchBadge && (
                    <img
                      src={wornTwitchBadge.image_url}
                      alt={wornTwitchBadge.title}
                      className="h-4 w-4 shrink-0 object-contain"
                    />
                  )}
                  {wornSeventvBadge && (
                    <FallbackImage
                      src={wornSeventvBadge.badge.url}
                      fallbackUrls={wornSeventvBadge.badge.fallbacks}
                      alt={wornSeventvBadge.badge.title}
                      className="h-4 w-4 shrink-0 object-contain"
                    />
                  )}
                  {wornSnBadge?.image_url && (
                    <img
                      src={wornSnBadge.image_url}
                      alt={wornSnBadge.name}
                      className="h-4 w-4 shrink-0 object-contain"
                    />
                  )}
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
                      : how you look in chat
                    </span>
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label="Change your look"
                  className="mb-2.5 grid grid-cols-2 gap-1 rounded-lg border border-borderSubtle bg-textPrimary/[0.04] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'closet'}
                    onClick={() => setTab('closet')}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                      tab === 'closet'
                        ? 'bg-accent/15 text-accent-on-surface'
                        : 'text-textSecondary hover:text-textPrimary'
                    }`}
                  >
                    Closet{looks.length > 0 ? ` (${looks.length})` : ''}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'swap'}
                    onClick={() => setTab('swap')}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                      tab === 'swap'
                        ? 'bg-accent/15 text-accent-on-surface'
                        : 'text-textSecondary hover:text-textPrimary'
                    }`}
                  >
                    One at a time
                  </button>
                </div>

                {tab === 'closet' ? (
                  <div className="space-y-2">
                    <ClosetLooks userId={userId} login={login} displayName={displayName} fallbackColor={activeColorHex} />

                    <div className="border-t border-borderSubtle pt-2">
                      <button
                        type="button"
                        onClick={handleManageCustomize}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary"
                      >
                        <span>Manage in Customize</span>
                        <ArrowSquareOut size={13} aria-hidden />
                      </button>
                    </div>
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
                        placeholder="Search badges and paints..."
                        aria-label="Search badges and paints"
                        className="w-full rounded-lg border border-borderSubtle bg-textPrimary/[0.04] py-1.5 pl-8 pr-7 text-xs text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
                      />
                      {swapQuery.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSwapQuery('')}
                          aria-label="Clear search"
                          className="absolute right-1.5 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-textMuted transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                        >
                          <X size={11} weight="bold" aria-hidden />
                        </button>
                      )}
                    </div>

                    <div className="custom-scrollbar max-h-72 space-y-3 overflow-y-auto pr-0.5">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                          <span>Twitch badge</span>
                          {!ext?.drops_signed_in && (
                            <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                              Drops sign-in needed
                            </span>
                          )}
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
                              ? 'Sign in to Drops to pick a Twitch badge.'
                              : 'No matching Twitch badges.'}
                          </p>
                        )}
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-textMuted">
                          <span>7TV badge</span>
                          {ext && !ext.seventv_signed_in && (
                            <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                              Connect 7TV
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-6 gap-1">
                          <Tooltip content="None" side="top">
                            <button
                              type="button"
                              disabled={!ext?.seventv_signed_in || Boolean(busyKey)}
                              onClick={() => void handleQuickSeventvBadge(null)}
                              aria-label="No 7TV badge"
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
                              content={entry.cannot_wear ? `${entry.badge.title} (7TV sub required)` : entry.badge.title}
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
                          <span>7TV paint</span>
                          {ext && !ext.seventv_signed_in && (
                            <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                              Connect 7TV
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
                            <span>None</span>
                          </button>
                          {filteredPaints.map((paint) => (
                            <Tooltip
                              key={paint.id}
                              content={paint.cannot_wear ? `${paint.name} (7TV sub required)` : paint.name}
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
                          <span>Chat color</span>
                          {activeIsCustomHex && ext?.chat_color && (
                            <span className="inline-flex items-center gap-1 normal-case text-[10.5px] font-medium text-textSecondary">
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-full border border-borderSubtle"
                                style={{ backgroundColor: ext.chat_color }}
                              />
                              Custom {ext.chat_color}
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
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
