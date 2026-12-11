// Android bottom sheet for 1-click Closet look switching and quick cosmetic swaps in Twitch chat.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  ArrowSquareOut,
  Check,
  CircleNotch,
  FloppyDisk,
  MagnifyingGlass,
  Prohibit,
  Trash,
  WarningCircle,
} from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { useAppStore } from '../../stores/AppStore';
import {
  buildLookFromPickerState,
  buildQuickSeventvBadgeSelection,
  diagnoseLookIssues,
  ensureCosmeticsClosetStarted,
  formatClosetApplySummary,
  MAX_CLOSET_LOOKS,
  NAMED_TWITCH_CHAT_COLORS,
  normalizeTwitchChatColor,
  twitchChatColorHex,
  useCosmeticsClosetStore,
  type CosmeticLook,
} from '../../stores/cosmeticsClosetStore';
import { usePicksStore } from '../profile/picksStore';
import { applyLocalCosmeticSelection } from '../../services/cosmeticsCache';
import { computePaintStyle } from '../../services/seventvService';
import { isApprovalClosed } from '../../utils/twitchApproval';
import { FallbackImage } from '../../components/FallbackImage';
import { ProfilePreviewRow } from '../profile/IdentityParts';
import { chatAtmosphereId, wornPreviewBadges } from '../profile/identity';
import type { ChatIdentityBadge, ExternalPickerView, NamedChatColor } from '../../types/profileView';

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
  const [tab, setTab] = useState<'closet' | 'swap'>('closet');
  const [newLookName, setNewLookName] = useState('');
  const [saving, setSaving] = useState(false);
  const [swapQuery, setSwapQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const pendingManageRef = useRef(false);

  const currentUser = useAppStore((s) => s.currentUser);
  const shadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';
  const looks = useCosmeticsClosetStore((s) => s.looks);
  const applyingLookId = useCosmeticsClosetStore((s) => s.applyingLookId);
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

  const handleSaveCurrent = async () => {
    const trimmed = newLookName.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      const draft = buildLookFromPickerState(trimmed, ext, sn);
      await useCosmeticsClosetStore.getState().saveLook(draft);
      setNewLookName('');
      useAppStore.getState().addToast(`Saved "${draft.name}" to your Closet.`, 'success');
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyLook = async (look: CosmeticLook) => {
    if (!userId || applyingLookId) return;
    try {
      const res = await useCosmeticsClosetStore.getState().applyLook(look.id, userId, login);
      const summary = formatClosetApplySummary(res);
      useAppStore
        .getState()
        .addToast(
          summary.message,
          summary.kind === 'error' ? 'error' : summary.kind === 'warning' ? 'warning' : 'success',
        );
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    }
  };

  const handleDeleteLook = async (look: CosmeticLook) => {
    try {
      await useCosmeticsClosetStore.getState().deleteLook(look.id);
    } catch (err) {
      useAppStore.getState().addToast(String(err), 'error');
    }
  };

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
        useAppStore.getState().addToast('Could not equip that badge.', 'error');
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
      useAppStore.getState().addToast('Could not switch 7TV badge.', 'error');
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
      useAppStore.getState().addToast('Could not switch 7TV paint.', 'error');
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
      useAppStore.getState().addToast('Could not change your name color.', 'error');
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
      title="Chat identity & Closet"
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
          aria-label="Chat identity sections"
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
            Closet{looks.length > 0 ? ` (${looks.length})` : ''}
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
            Quick Swap
          </button>
        </div>

        {tab === 'closet' ? (
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveCurrent();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={newLookName}
                onChange={(e) => setNewLookName(e.target.value)}
                maxLength={40}
                placeholder="Save current look..."
                aria-label="New look name"
                disabled={looks.length >= MAX_CLOSET_LOOKS}
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-borderSubtle bg-textPrimary/[0.04] px-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newLookName.trim() || saving || looks.length >= MAX_CLOSET_LOOKS}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-accent/40 bg-accent/15 px-3.5 text-sm font-semibold text-accent-on-surface disabled:opacity-45"
              >
                {saving ? (
                  <CircleNotch size={16} className="animate-spin" aria-hidden />
                ) : (
                  <FloppyDisk size={16} weight="bold" aria-hidden />
                )}
                Save
              </button>
            </form>

            {looks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-borderSubtle px-4 py-6 text-center text-sm text-textMuted">
                Save your active badges, paint, and chat color as a 1-tap look.
              </p>
            ) : (
              <div className="space-y-2">
                {looks.map((look) => {
                  const issues = diagnoseLookIssues(look, ext, sn);
                  const uniqueWarnings = [...new Set(issues.map((i) => i.label))];
                  const busy = applyingLookId === look.id;
                  const paintVal = look.seventvPaint.mode === 'set' ? look.seventvPaint.value : null;
                  const lookPaint = paintVal
                    ? ext?.paints.find((p) => p.id === paintVal.id) ?? null
                    : null;
                  const lookColorHex =
                    look.chatColor.mode === 'set'
                      ? twitchChatColorHex(look.chatColor.value) ?? activeColorHex
                      : activeColorHex;
                  const twVal = look.twitchBadge.mode === 'set' ? look.twitchBadge.value : null;
                  const twUrl = twVal
                    ? twVal.imageUrl ||
                      ext?.twitch_selectable.find(
                        (b) => b.id === twVal.setId && b.version === twVal.version,
                      )?.image_url
                    : undefined;
                  const stvVal = look.seventvBadge.mode === 'set' ? look.seventvBadge.value : null;
                  const stvBadgeUrl = stvVal
                    ? stvVal.imageUrl ||
                      ext?.seventv_badges.find((b) => b.badge.id === stvVal.id)?.badge.url
                    : undefined;
                  const snSlug = look.streamnookBadge.mode === 'set' ? look.streamnookBadge.value : null;
                  const snBadgeUrl = snSlug
                    ? sn?.badges.find((b) => b.slug === snSlug)?.image_url
                    : undefined;

                  return (
                    <div
                      key={look.id}
                      className="flex items-center gap-2 rounded-xl border border-borderSubtle bg-textPrimary/[0.03] px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {twUrl && <img src={twUrl} alt="" className="h-4 w-4 shrink-0 object-contain" />}
                          {stvBadgeUrl && (
                            <img src={stvBadgeUrl} alt="" className="h-4 w-4 shrink-0 object-contain" />
                          )}
                          {snBadgeUrl && (
                            <img src={snBadgeUrl} alt="" className="h-4 w-4 shrink-0 object-contain" />
                          )}
                          <span
                            className="min-w-0 truncate text-sm font-semibold"
                            style={
                              lookPaint
                                ? computePaintStyle(lookPaint.def as never, lookColorHex, shadowMode)
                                : { color: lookColorHex }
                            }
                          >
                            {look.name}
                          </span>
                        </div>
                        {uniqueWarnings.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {uniqueWarnings.map((warn) => (
                              <span
                                key={warn}
                                className={`inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-warning ${LIGHT_WARN}`}
                              >
                                <WarningCircle size={11} weight="bold" aria-hidden />
                                {warn}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(applyingLookId)}
                        onClick={() => void handleApplyLook(look)}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-accent/40 bg-accent/15 px-3 text-xs font-semibold text-accent-on-surface disabled:opacity-50"
                      >
                        {busy ? (
                          <CircleNotch size={14} className="animate-spin" aria-hidden />
                        ) : (
                          <Check size={14} weight="bold" aria-hidden />
                        )}
                        Apply
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete ${look.name}`}
                        onClick={() => void handleDeleteLook(look)}
                        className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-xl text-textMuted active:bg-error/10 active:text-error"
                      >
                        <Trash size={17} aria-hidden />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {onManageInEditProfile && (
              <button
                type="button"
                onClick={() => {
                  pendingManageRef.current = true;
                  onClose();
                }}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-borderSubtle bg-textPrimary/[0.03] px-3.5 text-sm font-medium text-textSecondary"
              >
                <span>Manage in Edit profile</span>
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
                placeholder="Search badges and paints..."
                aria-label="Search badges and paints"
                className="min-h-[44px] w-full rounded-xl border border-borderSubtle bg-textPrimary/[0.04] pl-9 pr-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-textMuted">
                <span>Twitch badge</span>
                {!ext?.drops_signed_in && (
                  <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                    Drops sign-in needed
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
                <p className="text-xs text-textMuted">No matching Twitch badges.</p>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-textMuted">
                <span>7TV badge</span>
                {ext && !ext.seventv_signed_in && (
                  <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                    Connect 7TV
                  </span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-2">
                <button
                  type="button"
                  disabled={!ext?.seventv_signed_in || Boolean(busyKey)}
                  onClick={() => void handleQuickSeventvBadge(null)}
                  aria-label="No 7TV badge"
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
                <span>7TV paint</span>
                {ext && !ext.seventv_signed_in && (
                  <span className={`normal-case font-normal text-warning ${LIGHT_WARN}`}>
                    Connect 7TV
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
                  <span>None</span>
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
                <span>Chat color</span>
                {activeIsCustomHex && ext?.chat_color && (
                  <span className="inline-flex items-center gap-1.5 normal-case text-xs font-medium text-textSecondary">
                    <span
                      className="inline-block h-3 w-3 rounded-full border border-borderSubtle"
                      style={{ backgroundColor: ext.chat_color }}
                    />
                    Custom {ext.chat_color}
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
