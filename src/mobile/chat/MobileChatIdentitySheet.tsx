// Android bottom sheet for 1-click Closet look switching and quick cosmetic swaps in Twitch chat.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowSquareOut, MagnifyingGlass, Prohibit } from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { useAppStore } from '../../stores/AppStore';
import {
  buildQuickSeventvBadgeSelection,
  ensureCosmeticsClosetStarted,
  NAMED_TWITCH_CHAT_COLORS,
  normalizeTwitchChatColor,
  twitchChatColorHex,
  useCosmeticsClosetStore,
} from '../../stores/cosmeticsClosetStore';
import { ClosetLooks } from '../../components/chat/ClosetLooks';
import { usePicksStore } from '../profile/picksStore';
import { applyLocalCosmeticSelection } from '../../services/cosmeticsCache';
import { computePaintStyle } from '../../services/seventvService';
import { isApprovalClosed } from '../../utils/twitchApproval';
import { FallbackImage } from '../../components/FallbackImage';
import { ProfilePreviewRow } from '../profile/IdentityParts';
import { chatAtmosphereId, wornPreviewBadges } from '../profile/identity';
import type { ChatIdentityBadge, ExternalPickerView, NamedChatColor } from '../../types/profileView';
import { t as translate, useT } from '../../i18n';

const LIGHT_WARN =
  '[html[data-theme-tone=light]_&]:text-[color-mix(in_srgb,var(--color-warning)_52%,black)]';

export interface MobileChatIdentitySheetProps {
  open: boolean;
  onClose: () => void;
  onManageInEditProfile?: () => void;
}

export const MobileChatIdentitySheet: React.FC<MobileChatIdentitySheetProps> = ({
  open,
  onClose,
  onManageInEditProfile,
}) => {
  const t = useT();
  const [tab, setTab] = useState<'closet' | 'swap'>('closet');
  const [swapQuery, setSwapQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const pendingManageRef = useRef(false);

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

  const wornPaint = useMemo(() => ext?.paints.find((p) => p.worn) ?? null, [ext]);
  const wornSeventvBadge = useMemo(() => ext?.seventv_badges.find((b) => b.worn) ?? null, [ext]);
  const previewBadges = useMemo(() => wornPreviewBadges(sn, ext), [sn, ext]);
  const activeColorHex = useMemo(() => twitchChatColorHex(ext?.chat_color) ?? '#9146ff', [ext]);

  const namedColors = useMemo<readonly NamedChatColor[]>(
    () =>
      ext?.named_colors && ext.named_colors.length > 0
        ? ext.named_colors
        : NAMED_TWITCH_CHAT_COLORS.map((c) => ({ label: t(c.labelKey), value: c.value, hex: c.hex })),
    [ext, t],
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
    if (!ext || badge.is_selected || busyKey) return;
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
      await invoke('update_chat_identity_gql', {
        badgeId: badge.id,
        badgeVersion: badge.version,
      });
    } catch (err) {
      usePicksStore.getState().setExt(before);
      if (!isApprovalClosed(err)) {
        useAppStore.getState().addToast(translate('m-chat-identity-sheet-equip-failed'), 'error');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickSeventvBadge = async (
    entry: ExternalPickerView['seventv_badges'][number] | null,
  ) => {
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
    } catch {
      usePicksStore.getState().setExt(before);
      useAppStore.getState().addToast(translate('m-chat-identity-sheet-badge-failed'), 'error');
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
    } catch {
      usePicksStore.getState().setExt(before);
      useAppStore.getState().addToast(translate('m-chat-identity-sheet-paint-failed'), 'error');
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
    } catch {
      usePicksStore.getState().setExt(before);
      useAppStore.getState().addToast(translate('m-chat-identity-sheet-color-failed'), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      onExited={() => {
        if (pendingManageRef.current) {
          pendingManageRef.current = false;
          onManageInEditProfile?.();
        }
      }}
      title={t('m-chat-identity-sheet-title')}
      maxHeightFraction={0.82}
    >
      <div className="space-y-3 px-4 pb-5">
        <ProfilePreviewRow
          name={displayName}
          paint={wornPaint?.def}
          colorHex={ext?.chat_color}
          badges={previewBadges}
          atmosphereId={chatAtmosphereId(sn)}
        />

        <div
          role="tablist"
          aria-label={t('m-chat-identity-sheet-look')}
          className="grid grid-cols-2 gap-1 rounded-xl border border-borderSubtle bg-textPrimary/[0.04] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'closet'}
            onClick={() => setTab('closet')}
            className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition-colors ${
              tab === 'closet'
                ? 'bg-accent/15 text-accent-on-surface'
                : 'text-textSecondary'
            }`}
          >
            {looks.length > 0
              ? t('m-chat-identity-sheet-closet-count', { count: looks.length })
              : t('m-chat-identity-sheet-closet')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'swap'}
            onClick={() => setTab('swap')}
            className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition-colors ${
              tab === 'swap'
                ? 'bg-accent/15 text-accent-on-surface'
                : 'text-textSecondary'
            }`}
          >
            {t('m-chat-identity-sheet-one-at-a-time')}
          </button>
        </div>

        {tab === 'closet' ? (
          <div className="space-y-3">
            <ClosetLooks userId={userId} login={login} displayName={displayName} fallbackColor={activeColorHex} size="touch" />

            {onManageInEditProfile && (
              <button
                type="button"
                onClick={() => {
                  pendingManageRef.current = true;
                  onClose();
                }}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-borderSubtle bg-textPrimary/[0.03] px-3.5 text-sm font-medium text-textSecondary"
              >
                <span>{t('m-chat-identity-sheet-manage')}</span>
                <ArrowSquareOut size={16} aria-hidden />
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative">
              <MagnifyingGlass
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textMuted"
                aria-hidden
              />
              <input
                type="text"
                value={swapQuery}
                onChange={(e) => setSwapQuery(e.target.value)}
                placeholder={t('m-chat-identity-sheet-search')}
                aria-label={t('m-chat-identity-sheet-search-label')}
                className="min-h-[44px] w-full rounded-xl border border-borderSubtle bg-textPrimary/[0.04] pl-9 pr-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-textMuted">
                <span>{t('m-chat-identity-sheet-twitch-badge')}</span>
                {!ext?.drops_signed_in && (
                  <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                    {t('m-chat-identity-sheet-drops-sign-in')}
                  </span>
                )}
              </div>
              {filteredTwitchBadges.length > 0 ? (
                <div className="grid grid-cols-5 gap-2">
                  {filteredTwitchBadges.map((badge) => (
                    <button
                      key={`${badge.id}/${badge.version}`}
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => void handleQuickTwitchBadge(badge)}
                      aria-label={badge.title}
                      aria-pressed={badge.is_selected}
                      className={`grid min-h-[44px] place-items-center rounded-xl border ${
                        badge.is_selected
                          ? 'border-accent/50 bg-accent/15'
                          : 'border-borderSubtle bg-textPrimary/[0.03]'
                      }`}
                    >
                      <img src={badge.image_url} alt={badge.title} className="h-6 w-6 object-contain" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-textMuted">{t('m-chat-identity-sheet-no-badges')}</p>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-textMuted">
                <span>{t('m-chat-identity-sheet-7tv-badge')}</span>
                {ext && !ext.seventv_signed_in && (
                  <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                    {t('m-chat-identity-sheet-connect-7tv')}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-2">
                <button
                  type="button"
                  disabled={!ext?.seventv_signed_in || Boolean(busyKey)}
                  onClick={() => void handleQuickSeventvBadge(null)}
                  aria-label={t('m-chat-identity-sheet-no-7tv-badge')}
                  aria-pressed={!wornSeventvBadge}
                  className={`grid min-h-[44px] place-items-center rounded-xl border disabled:opacity-40 ${
                    !wornSeventvBadge
                      ? 'border-accent/50 bg-accent/15 text-accent-on-surface'
                      : 'border-borderSubtle bg-textPrimary/[0.03] text-textMuted'
                  }`}
                >
                  <Prohibit size={18} aria-hidden />
                </button>
                {filteredSeventvBadges.map((entry) => (
                  <button
                    key={entry.badge.id}
                    type="button"
                    disabled={!ext?.seventv_signed_in || entry.cannot_wear || Boolean(busyKey)}
                    onClick={() => void handleQuickSeventvBadge(entry)}
                    aria-label={entry.badge.title}
                    aria-pressed={entry.worn}
                    className={`grid min-h-[44px] place-items-center rounded-xl border ${
                      entry.worn
                        ? 'border-accent/50 bg-accent/15'
                        : 'border-borderSubtle bg-textPrimary/[0.03]'
                    } ${entry.cannot_wear ? 'opacity-40' : ''}`}
                  >
                    <FallbackImage
                      src={entry.badge.url}
                      fallbackUrls={entry.badge.fallbacks}
                      alt={entry.badge.title}
                      className="h-6 w-6 object-contain"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-textMuted">
                <span>{t('m-chat-identity-sheet-7tv-paint')}</span>
                {ext && !ext.seventv_signed_in && (
                  <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                    {t('m-chat-identity-sheet-connect-7tv')}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!ext?.seventv_signed_in || Boolean(busyKey)}
                  onClick={() => void handleQuickPaint(null)}
                  aria-pressed={!wornPaint}
                  className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-sm font-medium disabled:opacity-40 ${
                    !wornPaint
                      ? 'border-accent/50 bg-accent/15 text-accent-on-surface'
                      : 'border-borderSubtle bg-textPrimary/[0.03] text-textSecondary'
                  }`}
                >
                  <Prohibit size={16} aria-hidden />
                  <span>{t('common-none')}</span>
                </button>
                {filteredPaints.map((paint) => (
                  <button
                    key={paint.id}
                    type="button"
                    disabled={!ext?.seventv_signed_in || paint.cannot_wear || Boolean(busyKey)}
                    onClick={() => void handleQuickPaint(paint)}
                    aria-pressed={paint.worn}
                    className={`min-h-[44px] min-w-0 truncate rounded-xl border px-3 text-left text-sm font-semibold ${
                      paint.worn
                        ? 'border-accent/50 bg-accent/15'
                        : 'border-borderSubtle bg-textPrimary/[0.03]'
                    } ${paint.cannot_wear ? 'opacity-40' : ''}`}
                  >
                    <span
                      className="block truncate"
                      style={computePaintStyle(paint.def as never, activeColorHex, shadowMode)}
                    >
                      {paint.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-textMuted">
                <span>{t('m-chat-identity-sheet-color')}</span>
                {activeIsCustomHex && ext?.chat_color && (
                  <span className="inline-flex items-center gap-1.5 normal-case text-xs font-medium text-textSecondary">
                    <span
                      className="inline-block h-3 w-3 rounded-full border border-borderSubtle"
                      style={{ backgroundColor: ext.chat_color }}
                    />
                    {t('m-chat-identity-sheet-custom-color', { color: ext.chat_color })}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {namedColors.map((c) => {
                  const selected = ext?.chat_color?.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.value}
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => void handleQuickColor(c)}
                      aria-label={c.label}
                      aria-pressed={selected}
                      className={`h-11 w-11 rounded-full border ${
                        selected ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'border-borderSubtle'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </MobileSheet>
  );
};
