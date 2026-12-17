// Edit profile: how you look, pinned at the top and redrawn with every pick,
// then every choice laid open. Pushed from the You tab's identity card; the
// iPhone's twin is You/CosmeticsScreen.swift. Every pick flips at once and is
// put back if the write is refused.
//
// 7TV paints and badges list whether or not you have connected 7TV (what you
// own is public); the first tap on a tile connects. Twitch's global badge needs
// the Drops sign-in; without it the earned badges still list, read-only.
import React, { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowLeft, CircleNotch, FloppyDisk, Lock, Plus, Prohibit, WarningCircle } from 'phosphor-react';
import {
  buildLookFromPickerState,
  diagnoseLookIssues,
  ensureCosmeticsClosetStarted,
  formatClosetApplySummary,
  MAX_CLOSET_LOOKS,
  twitchChatColorHex,
  useCosmeticsClosetStore,
  wornLookId,
} from '../../stores/cosmeticsClosetStore';
import { computePaintStyle } from '../../services/seventvService';
import { t as translate, useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { setOwnThemeHiddenInChat } from '../../stores/chatUserStore';
import { useMobileNavStore } from '../navStore';
import { DrillInScreen } from '../ui/DrillInScreen';
import { Button } from '../ui/Button';
import { FallbackImage } from '../../components/FallbackImage';
import { clearUserCache as clear7TVCache, wearLater } from '../../services/seventvService';
import { applyLocalCosmeticSelection } from '../../services/cosmeticsCache';
import { setActiveCosmetic, setProfileTheme, setChatAtmosphere } from '../../services/supabaseService';
import { getAtmosphere } from '../../services/atmospheres';
import { CosmeticArt } from '../../components/CosmeticArt';
import { BadgeProgressBar } from '../../components/badge/BadgeProgressBar';
import { useBadgeProgress } from '../../services/badgeProgress';
import { Logger } from '../../utils/logger';
import { isApprovalClosed } from '../../utils/twitchApproval';
import type {
  ChatIdentityBadge,
  ExternalPickerView,
  NamedChatColor,
  StreamNookPickerView,
} from '../../types/profileView';
import { usePicksStore, useOwnPicks } from '../profile/picksStore';
import {
  AtmosphereGlow,
  BrandTile,
  CutoutAvatar,
  PaintedName,
  ProfilePreviewRow,
  SectionHeader,
  WornBadge,
  WornMarks,
} from '../profile/IdentityParts';
import {
  chatAtmosphereId,
  glowAtmosphere,
  nameColorOr,
  SEVENTV_BLUE,
  SEVENTV_INK,
  wornPreviewBadges,
} from '../profile/identity';
import { ProfileEditSection } from '../profile/ProfileEditSection';

/** Paints and badges past this many wait behind "Show all". */
const SHORT = 8;

/** The first eight, with the one you wear swapped into the last place when it
 *  sits further down, so what you have on is always in view. */
function shortList<T>(items: T[], worn: (item: T) => boolean): T[] {
  const shown = items.slice(0, SHORT);
  if (!shown.some(worn)) {
    const wearing = items.find(worn);
    if (wearing && shown.length) shown[shown.length - 1] = wearing;
  }
  return shown;
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err ?? ''));

const Header: React.FC<React.ComponentProps<typeof SectionHeader>> = (props) => (
  <SectionHeader {...props} className="mt-6 mb-3" />
);

/** A StreamNook badge passes `cosmetic`, whose art comes from Rust's disk copy
 *  and never draws a broken image. */
const BadgeTile: React.FC<{
  url?: string | null;
  fallbacks?: string[];
  cosmetic?: React.ComponentProps<typeof CosmeticArt>['cosmetic'];
  worn: boolean;
  label: string;
  onClick: () => void;
  /** Owned but not wearable now: drawn faint, listed last. */
  dim?: boolean;
}> = ({ url, fallbacks, cosmetic, worn, label, onClick, dim }) => (
  <button
    onClick={onClick}
    aria-label={label}
    aria-pressed={worn}
    className={`relative w-full aspect-square rounded-xl bg-tertiary border border-borderSubtle flex items-center justify-center active:scale-90 transition-transform${dim ? ' opacity-40' : ''}`}
  >
    {cosmetic ? (
      <CosmeticArt cosmetic={cosmetic} className="w-9 h-9 object-contain" />
    ) : url ? (
      <FallbackImage src={url} fallbackUrls={fallbacks} alt="" draggable={false} className="w-9 h-9 object-contain" />
    ) : (
      <span className="w-9 h-9 rounded-md bg-surface" />
    )}
    {worn && <WornMarks radius={12} />}
  </button>
);

const WatchToEarn: React.FC = () => {
  const t = useT();
  const progress = useBadgeProgress();
  const watchItems = [...progress.values()].filter((p) => p.kind !== 'tenure');
  if (watchItems.length === 0) return null;
  return (
    <div className="mt-3 flex flex-col gap-2">
      <span className="px-1 text-[13px] font-semibold text-textSecondary">{t('m-cosmetics-screen-watch-to-earn')}</span>
      {watchItems.map((p) => (
        <div key={p.badge} className="glass-panel flex items-center gap-3 p-3">
          <CosmeticArt
            cosmetic={{ slug: p.badge, asset_path: p.art }}
            className={`h-10 w-10 shrink-0 object-contain ${p.reachable ? 'opacity-70' : 'opacity-40 grayscale'}`}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className={`truncate text-[15px] font-semibold ${p.reachable ? 'text-textPrimary' : 'text-textSecondary'}`}>{p.name}</span>
            <BadgeProgressBar progress={p} />
            <span className="flex items-baseline justify-between gap-2 text-[13px] tabular-nums">
              {p.reachable && <span className="text-textPrimary">{p.label}</span>}
              <span className="text-textSecondary">{p.detail}</span>
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

const NoneTile: React.FC<{ worn: boolean; onClick: () => void }> = ({ worn, onClick }) => {
  const t = useT();
  return (
    <button
      onClick={onClick}
      aria-label={t('common-none')}
      aria-pressed={worn}
      className="relative w-full aspect-square rounded-xl bg-tertiary border border-borderSubtle flex items-center justify-center active:scale-90 transition-transform"
    >
      <Prohibit size={24} weight="regular" className={worn ? 'text-textPrimary' : 'text-textMuted'} />
      {worn && <WornMarks radius={12} />}
    </button>
  );
};

function TileGrid<T>({
  items,
  open,
  worn,
  children,
}: {
  items: T[];
  open: boolean;
  worn: (item: T) => boolean;
  children: (item: T) => React.ReactNode;
}) {
  const shown = open || items.length <= SHORT + 2 ? items : shortList(items, worn);
  return <div className="grid grid-cols-5 gap-3">{shown.map((item) => children(item))}</div>;
}

const ShowAll: React.FC<{ count: number; open: boolean; onToggle: () => void }> = ({ count, open, onToggle }) => {
  const t = useT();
  return count > SHORT + 2 ? (
    <button
      onClick={onToggle}
      className="w-full min-h-[44px] mt-0.5 -mb-3 text-[14px] font-semibold text-accent active:opacity-70"
    >
      {open ? t('m-cosmetics-screen-show-fewer') : t('m-cosmetics-screen-show-all', { count })}
    </button>
  ) : null;
};

export const CosmeticsScreen: React.FC = () => {
  const t = useT();
  const open = useMobileNavStore((s) => s.cosmeticsOpen);
  const setCosmeticsOpen = useMobileNavStore((s) => s.setCosmeticsOpen);
  const currentUser = useAppStore((s) => s.currentUser);
  const addToast = useAppStore((s) => s.addToast);

  const userId = currentUser?.user_id ?? '';
  const login = currentUser?.login || currentUser?.username || '';
  const displayName = currentUser?.display_name || login;

  useOwnPicks(userId ? { userId, login, displayName } : null, open);
  const identity = usePicksStore((s) => (s.userId === userId ? s.identity : null));
  const sn = usePicksStore((s) => (s.userId === userId ? s.sn : null));
  const ext = usePicksStore((s) => (s.userId === userId ? s.ext : null));
  const sevenTv = usePicksStore((s) => (s.userId === userId ? s.sevenTv : null));
  const connecting = usePicksStore((s) => s.connecting);
  const { patchSn, patchExt, setSn, setExt } = usePicksStore.getState();

  const [localPicture, setLocalPicture] = useState<string | null>(null);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
  const [approvingBadge, setApprovingBadge] = useState(false);
  const approveTwitchBadge = async () => {
    if (approvingBadge || !userId) return;
    setApprovingBadge(true);
    try {
      if (await invoke<boolean>('connect_twitch_approval')) {
        await usePicksStore.getState().loadPicks({ userId, login, displayName });
      }
    } catch (err) {
      Logger.warn('[EditProfile] Twitch approval failed:', err);
    } finally {
      setApprovingBadge(false);
    }
  };
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) {
      setLocalPicture(null);
      setDraftName(null);
    }
  }

  const isOpen = (key: string) => openSections.has(key);
  const toggleSection = (key: string) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const sevenTvSignedIn = sevenTv?.signedIn ?? ext?.seventv_signed_in ?? false;
  const sevenTvUserId = sevenTv?.userId ?? ext?.seventv_user_id ?? null;
  const wornPaint = ext ? (ext.paints.find((p) => p.worn) ?? null) : null;
  // Once the 7TV half has answered it is the truth, a paint taken off included.
  const paintDef = ext ? (wornPaint?.def ?? null) : (identity?.paint_def ?? null);
  const shownName = draftName || displayName;

  const equipBadge = async (badge: StreamNookPickerView['badges'][number] | null) => {
    if (!sn) return;
    const before = sn;
    const next = badge && !badge.worn ? badge.slug : null;
    if (next === null && sn.badge_hidden) return;
    patchSn((s) => ({ ...s, badge_hidden: next === null, badges: s.badges.map((b) => ({ ...b, worn: b.slug === next })) }));
    const res = await setActiveCosmetic(userId, next, { off: next === null });
    if (!res.ok) {
      setSn(before);
      addToast(res.error || translate('m-cosmetics-screen-badge-failed'), 'error');
    }
  };

  const equipTheme = async (atm: StreamNookPickerView['atmospheres'][number]) => {
    if (!sn || !atm.allowed) return;
    const before = sn;
    patchSn((s) => ({
      ...s,
      theme: atm.id,
      atmospheres: s.atmospheres.map((a) => ({ ...a, worn: a.id === atm.id })),
      show_chat_toggle: !!getAtmosphere(atm.id),
    }));
    try {
      await setProfileTheme(userId, atm.id);
    } catch (err) {
      Logger.error('[EditProfile] theme write failed:', err);
      setSn(before);
      addToast(translate('m-cosmetics-screen-atmosphere-failed'), 'error');
    }
  };

  const toggleChatAtmosphere = async () => {
    if (!sn || !sn.show_chat_toggle) return;
    const next = !sn.chat_atmosphere;
    patchSn((s) => ({ ...s, chat_atmosphere: next }));
    setOwnThemeHiddenInChat(userId, !next);
    if (!(await setChatAtmosphere(userId, next))) {
      patchSn((s) => ({ ...s, chat_atmosphere: !next }));
      setOwnThemeHiddenInChat(userId, next);
      addToast(translate('m-cosmetics-screen-save-failed'), 'error');
    }
  };

  const withSevenTv = async (apply: (sevenTvId: string) => Promise<void>) => {
    let id = sevenTvUserId;
    if (!sevenTvSignedIn) {
      id = await usePicksStore.getState().connectSevenTv(userId);
      if (!id) return;
    }
    if (!id) {
      addToast(translate('m-cosmetics-screen-seventv-unknown'), 'error');
      return;
    }
    await apply(id);
  };

  const connectSevenTv = () => void withSevenTv(async () => {});

  /**
   * A refused write usually means the session lapsed, and the only way to find
   * out is to try. Dropping the connected flag sends the next tap back through
   * Connect instead of failing the same way forever.
   */
  const sevenTvWriteFailed = (err: unknown, what: 'paint' | 'badge') => {
    Logger.error(`[EditProfile] 7TV ${what} write failed:`, err);
    if (errorText(err).includes('SESSION_EXPIRED')) {
      usePicksStore.getState().sevenTvExpired();
      addToast(translate('m-cosmetics-screen-seventv-expired'), 'error');
    } else {
      addToast(
        translate(what === 'paint' ? 'm-cosmetics-screen-paint-failed' : 'm-cosmetics-screen-badge-failed'),
        'error',
      );
    }
  };

  // Both 7TV writes flip the pick locally rather than re-reading it: 7TV's read
  // lags its own write by a few seconds, so a re-read would show the PREVIOUS
  // pick. Clearing the lower-level 7TV cache keeps a later natural read fresh.
  const equipPaint = (paint: ExternalPickerView['paints'][number]) =>
    withSevenTv(async (sevenTvId) => {
      const before = usePicksStore.getState().ext;
      if (!before) return;
      const next = before.paints.find((p) => p.worn)?.id === paint.id ? null : paint.id;
      patchExt((e) => ({ ...e, paints: e.paints.map((p) => ({ ...p, worn: p.id === next })) }));
      try {
        const res = await invoke<{ success: boolean }>('set_seventv_paint', { userId: sevenTvId, paintId: next });
        if (!res.success) throw new Error('7TV refused the paint change');
        clear7TVCache();
        applyLocalCosmeticSelection(userId, { paintId: next, paint: paint.def });
      } catch (err) {
        setExt(before);
        sevenTvWriteFailed(err, 'paint');
      }
    });

  const equipSevenTvBadge = (entry: ExternalPickerView['seventv_badges'][number]) =>
    withSevenTv(async (sevenTvId) => {
      const before = usePicksStore.getState().ext;
      if (!before) return;
      const id = entry.badge.id;
      const next = before.seventv_badges.find((b) => b.worn)?.badge.id === id ? null : id;
      patchExt((e) => ({
        ...e,
        seventv_badges: e.seventv_badges.map((b) => ({ ...b, worn: b.badge.id === next })),
      }));
      try {
        const res = await invoke<{ success: boolean }>('set_seventv_badge', { userId: sevenTvId, badgeId: next });
        if (!res.success) throw new Error('7TV refused the badge change');
        clear7TVCache();
        applyLocalCosmeticSelection(userId, { badgeId: next });
      } catch (err) {
        setExt(before);
        sevenTvWriteFailed(err, 'badge');
      }
    });

  /** Wears a Twitch global badge. There is no taking one off: Twitch's editor
   *  only swaps which is worn, so tapping the worn one does nothing. */
  const equipTwitchBadge = async (badge: ChatIdentityBadge) => {
    if (badge.is_selected || !ext) return;
    const before = ext;
    patchExt((e) => ({
      ...e,
      twitch_selectable: e.twitch_selectable.map((b) => ({
        ...b,
        is_selected: b.id === badge.id && b.version === badge.version,
      })),
    }));
    try {
      await invoke('update_chat_identity_gql', { badgeId: badge.id, badgeVersion: badge.version });
    } catch (err) {
      setExt(before);
      // Rust asks Twitch for the approval itself; a closed sheet is a quiet cancel.
      if (isApprovalClosed(err)) return;
      Logger.error('[EditProfile] Twitch badge write failed:', err);
      addToast(translate('m-cosmetics-screen-badge-failed'), 'error');
    }
  };

  const setChatColor = async (named: NamedChatColor) => {
    if (!ext || ext.chat_color?.toLowerCase() === named.hex.toLowerCase()) return;
    const before = ext;
    patchExt((e) => ({ ...e, chat_color: named.hex }));
    try {
      await invoke('update_user_chat_color', { targetUserId: userId, color: named.value });
    } catch (err) {
      Logger.error('[EditProfile] name color write failed:', err);
      setExt(before);
      addToast(translate('m-cosmetics-screen-color-failed'), 'error');
    }
  };

  const snWornBadge = sn?.badges.find((b) => b.worn);
  const noAtmosphereWorn = !!sn && !sn.atmospheres.some((a) => a.worn);
  const color = nameColorOr(ext?.chat_color);
  const chatHex = ext?.chat_color?.toLowerCase();
  const currentColor = ext?.named_colors.find((c) => c.hex.toLowerCase() === chatHex);
  const previewBadges = wornPreviewBadges(sn, ext);
  const closetLooks = useCosmeticsClosetStore((s) => s.looks);
  const wornClosetId = wornLookId(closetLooks, ext, sn);
  const applyingLookId = useCosmeticsClosetStore((s) => s.applyingLookId);
  const shadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';
  const [savingClosetOpen, setSavingClosetOpen] = useState(false);
  const [closetDraftName, setClosetDraftName] = useState('');
  const [savingCloset, setSavingCloset] = useState(false);

  React.useEffect(() => {
    ensureCosmeticsClosetStarted();
  }, []);

  const handleSaveClosetLook = async () => {
    const trimmed = closetDraftName.trim();
    if (!trimmed || savingCloset) return;
    setSavingCloset(true);
    try {
      const draft = buildLookFromPickerState(trimmed, ext, sn);
      await useCosmeticsClosetStore.getState().saveLook(draft);
      setClosetDraftName('');
      setSavingClosetOpen(false);
      addToast(translate('m-cosmetics-screen-closet-saved', { name: draft.name }), 'success');
    } catch (err) {
      addToast(String(err), 'error');
    } finally {
      setSavingCloset(false);
    }
  };

  const handleApplyClosetLook = async (lookId: string) => {
    if (!userId || applyingLookId) return;
    try {
      const res = await useCosmeticsClosetStore.getState().applyLook(lookId, userId, login);
      const summary = formatClosetApplySummary(res, t);
      addToast(
        summary.message,
        summary.kind === 'error' ? 'error' : summary.kind === 'warning' ? 'warning' : 'success',
      );
    } catch (err) {
      addToast(String(err), 'error');
    }
  };

  return (
    <DrillInScreen
      open={open}
      layerKey="cosmetics"
      className="absolute inset-0 z-50 bg-background flex flex-col"
      style={{ paddingTop: 'var(--sn-safe-t, 0px)' }}
    >
      <div className="flex items-center gap-1 px-2 py-2 shrink-0">
        <button
          onClick={() => setCosmeticsOpen(false)}
          className="sn-touch flex items-center justify-center text-textSecondary"
          aria-label={t('common-back')}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-[17px] font-bold text-textPrimary">{t('m-cosmetics-screen-edit-profile')}</h1>
      </div>

      {/* Solid at any Glassiness: nothing passes through it. */}
      {userId && (
        <div className="relative shrink-0 px-4 pt-1 pb-3">
          {/* glass-exempt: the page's own background fading out just under the
              card, so the choices slide softly under it instead of being cut
              at its edge. Over the list, never in the way of a tap. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-full z-10 h-6"
            style={{ background: 'linear-gradient(var(--color-background), transparent)' }}
          />
          <div
            className="relative overflow-hidden rounded-[18px] bg-secondary pb-3"
            style={{ boxShadow: '0 8px 12px rgba(0,0,0,0.55)' }}
          >
            <AtmosphereGlow atm={glowAtmosphere(sn ? sn.theme : identity?.atmosphere?.id)} tint={color} height={120} />
            <div className="relative flex items-center gap-2.5 px-3 pt-3">
              <CutoutAvatar
                platformUrl={currentUser?.profile_image_url}
                picture={identity?.picture}
                size={56}
                localUrl={localPicture}
              />
              <div className="flex items-center gap-1.5 min-w-0">
                <PaintedName
                  text={shownName}
                  paint={paintDef}
                  color={color}
                  className="text-[19px] font-bold whitespace-nowrap overflow-hidden text-ellipsis min-w-0"
                />
                {previewBadges.map((url, i) => (
                  <WornBadge key={`${url}-${i}`} url={url} />
                ))}
              </div>
            </div>
            {(sn || ext) && (
              <div className="relative px-3 pt-3">
                <ProfilePreviewRow
                  name={shownName}
                  paint={paintDef}
                  colorHex={ext?.chat_color}
                  badges={previewBadges}
                  atmosphereId={chatAtmosphereId(sn)}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <div
        className="flex-1 min-h-0 overflow-y-auto px-4"
        style={{ paddingBottom: 'calc(var(--sn-safe-b, 0px) + 32px)' }}
      >
        {userId && (
          <div className="mb-3">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none -mx-4 px-4 py-1">
              <button
                type="button"
                disabled={closetLooks.length >= MAX_CLOSET_LOOKS}
                onClick={() => setSavingClosetOpen((v) => !v)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-accent/40 bg-accent/15 px-3 text-xs font-semibold text-accent-on-surface disabled:opacity-45"
              >
                <Plus size={14} weight="bold" aria-hidden />
                {t('m-cosmetics-screen-save-look')}
              </button>
              {closetLooks.map((look) => {
                const issues = diagnoseLookIssues(look, ext, sn, t);
                const uniqueWarnings = [...new Set(issues.map((i) => i.label))];
                const busy = applyingLookId === look.id;
                const paintVal = look.seventvPaint.mode === 'set' ? look.seventvPaint.value : null;
                const lookPaint = paintVal
                  ? ext?.paints.find((p) => p.id === paintVal.id) ?? null
                  : null;
                const lookColorHex =
                  look.chatColor.mode === 'set'
                    ? twitchChatColorHex(look.chatColor.value) ?? color
                    : color;
                const twVal = look.twitchBadge.mode === 'set' ? look.twitchBadge.value : null;
                const twUrl = twVal
                  ? twVal.imageUrl ||
                    ext?.twitch_selectable.find(
                      (b) => b.id === twVal.setId && b.version === twVal.version,
                    )?.image_url
                  : undefined;
                const stvVal = look.seventvBadge.mode === 'set' ? look.seventvBadge.value : null;
                const stvUrl = stvVal
                  ? stvVal.imageUrl ||
                    ext?.seventv_badges.find((b) => b.badge.id === stvVal.id)?.badge.url
                  : undefined;
                const snSlug = look.streamnookBadge.mode === 'set' ? look.streamnookBadge.value : null;
                const snBadgeUrl = snSlug
                  ? sn?.badges.find((b) => b.slug === snSlug)?.image_url
                  : undefined;
                return (
                  <button
                    key={look.id}
                    type="button"
                    disabled={Boolean(applyingLookId)}
                    onClick={() => void handleApplyClosetLook(look.id)}
                    aria-label={
                      uniqueWarnings.length > 0
                        ? `${look.name} (${uniqueWarnings.join(', ')})`
                        : look.name
                    }
                    aria-pressed={look.id === wornClosetId}
                    className={`inline-flex min-h-[44px] max-w-[180px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold disabled:opacity-50 ${
                      look.id === wornClosetId ? 'border-accent bg-accent/15' : 'border-borderSubtle bg-tertiary'
                    }`}
                  >
                    {busy ? (
                      <CircleNotch size={13} className="shrink-0 animate-spin text-accent-on-surface" aria-hidden />
                    ) : (
                      <>
                        {twUrl && <img src={twUrl} alt="" className="h-3.5 w-3.5 shrink-0 object-contain" />}
                        {stvUrl && <img src={stvUrl} alt="" className="h-3.5 w-3.5 shrink-0 object-contain" />}
                        {snBadgeUrl && <img src={snBadgeUrl} alt="" className="h-3.5 w-3.5 shrink-0 object-contain" />}
                      </>
                    )}
                    <span
                      className="min-w-0 truncate"
                      style={
                        lookPaint
                          ? computePaintStyle(lookPaint.def as never, lookColorHex, shadowMode)
                          : { color: lookColorHex }
                      }
                    >
                      {look.name}
                    </span>
                    {issues.length > 0 && (
                      <WarningCircle
                        size={13}
                        weight="bold"
                        className="shrink-0 text-warning [html[data-theme-tone=light]_&]:text-[color-mix(in_srgb,var(--color-warning)_52%,black)]"
                        aria-hidden
                      />
                    )}
                  </button>
                );
              })}
            </div>
            {savingClosetOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveClosetLook();
                }}
                className="mt-2 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={closetDraftName}
                  onChange={(e) => setClosetDraftName(e.target.value)}
                  maxLength={40}
                  placeholder={t('m-cosmetics-screen-look-name-placeholder')}
                  aria-label={t('m-cosmetics-screen-look-name-label')}
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-borderSubtle bg-tertiary px-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!closetDraftName.trim() || savingCloset}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-accent/40 bg-accent/15 px-3.5 text-xs font-semibold text-accent-on-surface disabled:opacity-45"
                >
                  {savingCloset ? (
                    <CircleNotch size={14} className="animate-spin" aria-hidden />
                  ) : (
                    <FloppyDisk size={14} weight="bold" aria-hidden />
                  )}
                  {t('common-save')}
                </button>
              </form>
            )}
          </div>
        )}
        {userId && (
          <>
            <SectionHeader title={t('m-cosmetics-screen-section-profile')} brand="twitch" className="mt-2 mb-3" />
            <ProfileEditSection
              userId={userId}
              login={login}
              displayName={displayName}
              platformUrl={currentUser?.profile_image_url}
              identity={identity}
              sevenTvSignedIn={sevenTvSignedIn}
              sevenTvUserId={sevenTvUserId}
              localPicture={localPicture}
              onLocalPicture={setLocalPicture}
              draftName={draftName}
              onDraftName={setDraftName}
              onConnectSevenTv={connectSevenTv}
            />
          </>
        )}

        {sn && sn.atmospheres.length > 0 && (
          <>
            <Header title={t('m-cosmetics-screen-section-atmosphere')} brand="streamnook" />
            <div className="flex gap-3 overflow-x-auto scrollbar-none mask-edges -mx-4 px-4 py-1.5">
              {sn.atmospheres.map((atm) => {
                const chosen = atm.worn || (atm.id === 'tier' && noAtmosphereWorn);
                const swatch = atm.id === 'tier' ? null : getAtmosphere(atm.id)?.swatch;
                return (
                  <button
                    key={atm.id}
                    onClick={() => void equipTheme(atm)}
                    disabled={!atm.allowed}
                    aria-pressed={chosen}
                    className="shrink-0 w-[116px] text-left active:scale-95 transition-transform disabled:opacity-45"
                  >
                    <span
                      className="relative block w-[116px] h-[66px] rounded-[10px] bg-surface"
                      style={swatch ? { background: swatch } : undefined}
                    >
                      {chosen && <WornMarks radius={10} />}
                    </span>
                    <span className="mt-1.5 flex items-center gap-1 min-w-0">
                      {!atm.allowed && <Lock size={10} weight="bold" className="text-textMuted shrink-0" />}
                      <span
                        className={`text-[12.5px] truncate ${
                          chosen ? 'font-semibold text-textPrimary' : 'font-medium text-textSecondary'
                        }`}
                      >
                        {atm.id === 'tier' ? t('common-none') : atm.name}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {/* Always here, so picking None never moves what is below; off and
                dimmed while nothing can show in chat. */}
            <div
              className={`glass-panel mt-3 flex items-center justify-between gap-3 px-3.5 min-h-[50px] ${
                sn.show_chat_toggle ? '' : 'opacity-40'
              }`}
            >
              <span className="text-[15px] font-medium text-textPrimary">{t('m-cosmetics-screen-show-in-chat')}</span>
              <button
                onClick={() => void toggleChatAtmosphere()}
                disabled={!sn.show_chat_toggle}
                role="switch"
                aria-checked={sn.show_chat_toggle && sn.chat_atmosphere}
                aria-label={t('m-cosmetics-screen-show-in-chat-aria')}
                className={`shrink-0 w-11 h-6 rounded-full relative transition-colors ${
                  sn.show_chat_toggle && sn.chat_atmosphere ? 'bg-accent' : 'bg-surface'
                }`}
              >
                <span
                  className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-[left] duration-200 ease-out"
                  style={{ left: sn.show_chat_toggle && sn.chat_atmosphere ? 22 : 2 }}
                />
              </button>
            </div>
          </>
        )}

        {sn && (
          <>
            <Header title={t('m-cosmetics-screen-section-badge')} brand="streamnook" detail={sn.badge_hidden ? t('common-none') : snWornBadge?.name} />
            {sn.badges.length === 0 ? (
            <div className="glass-panel p-3.5 text-[14px] text-textSecondary">
              {t('m-cosmetics-screen-no-badges')}
            </div>
          ) : (
            <>
              <TileGrid items={[null, ...sn.badges]} open={isOpen('snBadges')} worn={(b) => (b ? b.worn : !!sn.badge_hidden)}>
                {(badge) =>
                  badge ? (
                    <BadgeTile
                      key={badge.slug}
                      cosmetic={{ slug: badge.slug, asset_path: badge.image_url ?? null }}
                      worn={badge.worn}
                      label={badge.name}
                      onClick={() => void equipBadge(badge)}
                    />
                  ) : (
                    <NoneTile key="none" worn={!!sn.badge_hidden} onClick={() => void equipBadge(null)} />
                  )
                }
              </TileGrid>
              <ShowAll count={sn.badges.length + 1} open={isOpen('snBadges')} onToggle={() => toggleSection('snBadges')} />
            </>
          )}
          </>
        )}
        {sn && <WatchToEarn />}

        {ext && (ext.paints.length > 0 || ext.seventv_badges.length > 0 || !sevenTvSignedIn) && (
          <>
            <Header title={t('m-cosmetics-screen-section-paint')} brand="seventv" detail={wornPaint?.name} />
            {!sevenTvSignedIn && (
              <div className={`glass-panel p-3 flex items-center gap-3 ${ext.paints.length ? 'mb-2.5' : ''}`}>
                <BrandTile brand="seventv" size={40} color={SEVENTV_BLUE} />
                <span className="flex-1 min-w-0 text-[14px] text-textSecondary">
                  {ext.paints.length > 0
                    ? t('m-cosmetics-screen-connect-paints', { count: ext.paints.length })
                    : t('m-cosmetics-screen-connect-all')}
                </span>
                <Button
                  size="row"
                  kind="brand"
                  onClick={connectSevenTv}
                  disabled={connecting}
                  className="whitespace-nowrap"
                  style={{ backgroundColor: SEVENTV_BLUE, color: SEVENTV_INK }}
                >
                  {connecting ? t('m-cosmetics-screen-connecting') : t('common-connect')}
                </Button>
              </div>
            )}
            {ext.paints.length > 0 && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {(isOpen('paints') || ext.paints.length <= SHORT + 2
                    ? ext.paints
                    : shortList(ext.paints, (p) => p.worn)
                  ).map((paint) => (
                    <button
                      key={paint.id}
                      onClick={() => (paint.cannot_wear ? addToast(wearLater(paint.name, t), 'info') : void equipPaint(paint))}
                      aria-pressed={paint.worn}
                      className={`relative glass-panel h-[46px] px-3 flex items-center text-left active:scale-95 transition-transform${paint.cannot_wear ? ' opacity-40' : ''}`}
                    >
                      <PaintedName
                        text={paint.name}
                        paint={paint.def}
                        color="var(--color-text-primary)"
                        className="text-[15px] font-bold whitespace-nowrap overflow-hidden text-ellipsis min-w-0"
                      />
                      {paint.worn && <WornMarks radius={12} />}
                    </button>
                  ))}
                </div>
                <ShowAll count={ext.paints.length} open={isOpen('paints')} onToggle={() => toggleSection('paints')} />
              </>
            )}
            {ext.seventv_badges.length > 0 && (
              <>
                <Header
                  title={t('m-cosmetics-screen-section-badge')}
                  brand="seventv"
                  detail={ext.seventv_badges.find((b) => b.worn)?.badge.title || undefined}
                />
                <TileGrid items={ext.seventv_badges} open={isOpen('seventvBadges')} worn={(b) => b.worn}>
                  {(entry) => (
                    <BadgeTile
                      key={entry.badge.id}
                      url={entry.badge.url}
                      fallbacks={entry.badge.fallbacks}
                      worn={entry.worn}
                      label={entry.badge.name || entry.badge.title || t('m-cosmetics-screen-section-badge')}
                      dim={entry.cannot_wear}
                      onClick={() =>
                        entry.cannot_wear
                          ? addToast(wearLater(entry.badge.name || entry.badge.title, t), 'info')
                          : void equipSevenTvBadge(entry)
                      }
                    />
                  )}
                </TileGrid>
                <ShowAll
                  count={ext.seventv_badges.length}
                  open={isOpen('seventvBadges')}
                  onToggle={() => toggleSection('seventvBadges')}
                />
              </>
            )}
          </>
        )}

        {ext &&
          (ext.twitch_selectable.length > 0 ? (
            <>
              <Header title={t('m-cosmetics-screen-section-badge')} brand="twitch" detail={ext.twitch_selectable.find((b) => b.is_selected)?.title} />
              <TileGrid items={ext.twitch_selectable} open={isOpen('twitch')} worn={(b) => b.is_selected}>
                {(badge) => (
                  <BadgeTile
                    key={`${badge.id}-${badge.version}`}
                    url={badge.image_url}
                    worn={badge.is_selected}
                    label={badge.title}
                    onClick={() => void equipTwitchBadge(badge)}
                  />
                )}
              </TileGrid>
              <ShowAll
                count={ext.twitch_selectable.length}
                open={isOpen('twitch')}
                onToggle={() => toggleSection('twitch')}
              />
            </>
          ) : (
            ext.twitch_earned.length > 0 && (
              <>
                <Header title={t('m-cosmetics-screen-section-badges')} brand="twitch" />
                <div className="glass-panel p-3.5">
                  <div className="flex flex-wrap gap-2.5">
                    {ext.twitch_earned.map((badge, i) => (
                      <FallbackImage
                        key={`${badge.id}-${i}`}
                        src={badge.url}
                        fallbackUrls={badge.fallbacks}
                        alt={badge.title || ''}
                        title={badge.title}
                        className="w-7 h-7 object-contain"
                      />
                    ))}
                  </div>
                  {!ext.drops_signed_in && (
                    <button
                      type="button"
                      onClick={() => void approveTwitchBadge()}
                      disabled={approvingBadge}
                      className="sn-touch mt-2.5 text-[12.5px] font-semibold text-accent disabled:opacity-60"
                    >
                      {approvingBadge ? t('m-cosmetics-screen-waiting-twitch') : t('m-cosmetics-screen-choose-badge')}
                    </button>
                  )}
                </div>
              </>
            )
          ))}

        {ext && ext.named_colors.length > 0 && (
          <>
            <Header title={t('m-cosmetics-screen-section-name-color')} brand="twitch" detail={currentColor?.label} />
            <div className="glass-panel p-3 grid grid-cols-8 gap-x-1.5 gap-y-3">
              {ext.named_colors.map((c) => {
                const on = c.hex.toLowerCase() === chatHex;
                return (
                  <button
                    key={c.value}
                    onClick={() => void setChatColor(c)}
                    aria-label={c.label}
                    aria-pressed={on}
                    className="h-9 flex items-center justify-center active:scale-90 transition-transform"
                  >
                    <span
                      className="block w-[30px] h-[30px] rounded-full"
                      style={{
                        backgroundColor: c.hex,
                        boxShadow: on
                          ? '0 0 0 2.5px var(--color-background), 0 0 0 4.5px var(--color-accent)'
                          : undefined,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </DrillInScreen>
  );
};
