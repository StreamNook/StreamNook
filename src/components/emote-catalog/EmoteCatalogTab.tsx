import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { listen } from '@tauri-apps/api/event';
import {
  ArrowsClockwise,
  CaretDown,
  CaretRight,
  Check,
  Crown,
  Gift,
  Lightning,
  ShieldCheck,
  Smiley,
  Sparkle,
  Star,
  Timer,
  X,
} from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { LEGENDARY_UPDATED_EVENT } from '../../services/legendaryChests';
import { LegendaryChestsBanner, LegendaryCollectionModal } from './LegendaryChestsBanner';
import { refetchDelay } from '../../services/badgeStanding';
import {
  EMOTE_STANDING_CHANGED_EVENT,
  emoteTileImage,
  getEmoteStanding,
  getLastEmoteStanding,
  type CatalogEmote,
  type ChannelFold,
  type EmoteGroup,
  type EmoteKind,
  type EmoteRefresh,
  type EmoteStanding,
} from '../../services/emoteStanding';
import type { MissingRow, MissingRowAction } from '../../mobile/rewards/rewardsModel';
import { EarnableStrip } from '../badge/EarnableStrip';
import { CollectionTile, type CollectionTileState } from '../badge/CollectionTile';
import { Dropdown } from '../ui/Dropdown';
import { OverlayControls, OverlaySearch } from '../ui/OverlayPage';
import { Tooltip } from '../ui/Tooltip';
import { Toggle } from '../ui/Toggle';
import { useLocale, useT } from '../../i18n';
import { useSystemNotifyPermission } from '../../utils/systemNotifyPermission';
import { fieldsIn, setSettingsFields } from '../../utils/settingsFields';
import { Logger } from '../../utils/logger';

export type EmoteShowFilter = 'all' | 'yours' | 'not_yours' | 'channel';

const SHOW_OPTIONS: { value: EmoteShowFilter; labelKey: string }[] = [
  { value: 'all', labelKey: 'emote-catalog-show-all' },
  { value: 'yours', labelKey: 'emote-catalog-show-yours' },
  { value: 'not_yours', labelKey: 'emote-catalog-show-not-yours' },
  { value: 'channel', labelKey: 'emote-catalog-show-channel' },
];

const KIND_ICON: Record<EmoteKind, { icon: typeof Gift; tint: string }> = {
  drops: { icon: Gift, tint: 'text-emerald-400' },
  legendary: { icon: Sparkle, tint: 'text-amber-300' },
  hype_train: { icon: Lightning, tint: 'text-purple-400' },
  events: { icon: Timer, tint: 'text-rose-300' },
  two_factor: { icon: ShieldCheck, tint: 'text-sky-400' },
  prime: { icon: Crown, tint: 'text-blue-400' },
  turbo: { icon: Lightning, tint: 'text-violet-400' },
  channel: { icon: Star, tint: 'text-textSecondary' },
};

const DETAIL_CARD_SKIN =
  'bg-glass-ink [background-image:linear-gradient(var(--color-background-tertiary),var(--color-background-tertiary))] border border-white/10 rounded-xl shadow-2xl';

function tileStateOf(state: CatalogEmote['state']): CollectionTileState {
  if (state === 'yours') return 'owned';
  if (state === 'earnable') return 'available';
  return 'locked';
}

function matchesShow(tile: CatalogEmote, show: EmoteShowFilter): boolean {
  if (show === 'yours') return tile.state === 'yours';
  if (show === 'not_yours') return tile.state !== 'yours';
  return true;
}

export function filterEmoteGroups(groups: EmoteGroup[], show: EmoteShowFilter, query: string): EmoteGroup[] {
  if (show === 'channel') return [];
  const q = query.trim().toLowerCase();
  const out: EmoteGroup[] = [];
  for (const group of groups) {
    const tiles = group.tiles.filter((tile) => {
      if (!matchesShow(tile, show)) return false;
      if (!q) return true;
      return tile.name.toLowerCase().includes(q) || group.title.toLowerCase().includes(q);
    });
    if (q) {
      if (tiles.length > 0) out.push({ ...group, tiles });
    } else if (show === 'all' || tiles.length > 0) {
      out.push({ ...group, tiles });
    }
  }
  return out;
}

export function filterChannelFold(fold: ChannelFold, show: EmoteShowFilter, query: string): ChannelFold {
  if (show === 'not_yours') return { ...fold, channels: [] };
  const q = query.trim().toLowerCase();
  const channels = fold.channels
    .map((ch) => {
      const channelMatch = q ? ch.name.toLowerCase().includes(q) : false;
      const tiles = ch.tiles.filter((tile) => {
        if (!matchesShow(tile, show)) return false;
        if (!q || channelMatch) return true;
        return tile.name.toLowerCase().includes(q);
      });
      return { ...ch, tiles };
    })
    .filter((ch) => ch.tiles.length > 0);
  return { ...fold, channels };
}

interface SelectedCatalogEmote {
  emote: CatalogEmote;
  groupKind: EmoteKind;
  groupTitle: string;
  howTo: string;
}

export const EmoteCatalogTab = ({
  searchQuery,
  onSearchChange,
  onStandingCount,
}: {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onStandingCount?: (count: number | null) => void;
}) => {
  const t = useT();
  const { locale } = useLocale();
  const settings = useAppStore((s) => s.settings);
  const { permission } = useSystemNotifyPermission();
  const [standing, setStanding] = useState<EmoteStanding | null>(() => getLastEmoteStanding(locale));
  const [show, setShow] = useState<EmoteShowFilter>('all');
  const [channelOpen, setChannelOpen] = useState(false);
  const [selected, setSelected] = useState<SelectedCatalogEmote | null>(null);
  const [legendaryModalOpen, setLegendaryModalOpen] = useState(false);
  const [refreshingManual, setRefreshingManual] = useState(false);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [selected]);

  const load = useCallback(
    async (refresh: EmoteRefresh) => {
      if (refresh === 'now') setRefreshingManual(true);
      try {
        const next = await getEmoteStanding(refresh, locale);
        setStanding(next);
        onStandingCount?.(next.signed_in ? next.owned_total : null);
      } catch (err) {
        Logger.warn('[EmoteCatalog] get_emote_standing failed:', err);
      } finally {
        if (refresh === 'now') setRefreshingManual(false);
      }
    },
    [locale, onStandingCount],
  );

  useEffect(() => {
    void load('if_stale');
    const unlistenStanding = listen(EMOTE_STANDING_CHANGED_EVENT, () => void load('if_stale'));
    const unlistenLegendary = listen(LEGENDARY_UPDATED_EVENT, () => void load('if_stale'));
    return () => {
      void unlistenStanding.then((fn) => fn());
      void unlistenLegendary.then((fn) => fn());
    };
  }, [load]);

  const nextChangeMs = standing?.next_change_ms;
  useEffect(() => {
    const delay = refetchDelay(nextChangeMs);
    if (delay == null) return;
    const timer = setTimeout(() => void load('none'), delay);
    return () => clearTimeout(timer);
  }, [nextChangeMs, load]);

  const liveNotifs = settings.live_notifications;
  const masterOn = liveNotifs?.enabled ?? true;
  const emoteAlertsOn = masterOn && (liveNotifs?.show_emote_drop_notifications ?? true);
  const systemOn = (liveNotifs?.use_native_notifications ?? false) && permission === 'granted';

  const enableEmoteAlerts = () => {
    void setSettingsFields(
      fieldsIn('live_notifications', {
        enabled: true,
        show_emote_drop_notifications: true,
      }),
    ).catch((err) => Logger.warn('[EmoteCatalog] enable emote drop alerts failed:', err));
  };

  const handleAction = useCallback((action: MissingRowAction | null | undefined, row?: MissingRow) => {
    const target = action?.target ?? '';
    const store = useAppStore.getState();
    if (target === 'legendary') {
      setSelected(null);
      setLegendaryModalOpen(true);
      return;
    }
    if (target === 'connect_drops') {
      store.setShowBadgesOverlay(false);
      store.setShowDropsOverlay(true);
      return;
    }
    if (target.startsWith('category:')) {
      const name = target.slice('category:'.length);
      store.setShowBadgesOverlay(false);
      store.openDropsWithSearch(name);
      return;
    }
    if (target.startsWith('campaign:')) {
      store.setShowBadgesOverlay(false);
      store.openDropsWithSearch(row?.category?.label || row?.title || '');
    }
  }, []);

  const handleOpenRow = useCallback(
    (row: MissingRow) => {
      handleAction(row.action ?? row.category, row);
    },
    [handleAction],
  );

  const trimmedQuery = searchQuery.trim();
  const searching = trimmedQuery.length > 0;
  const visibleGroups = useMemo(
    () => (standing ? filterEmoteGroups(standing.groups, show, trimmedQuery) : []),
    [standing, show, trimmedQuery],
  );
  const visibleFold = useMemo(
    () =>
      standing
        ? filterChannelFold(standing.channel_fold, show, trimmedQuery)
        : { title: '', how_to: '', count: 0, channels: [] },
    [standing, show, trimmedQuery],
  );
  const foldExpanded = show === 'channel' || (searching && visibleFold.channels.length > 0) || channelOpen;
  const nothingMatches =
    Boolean(standing?.signed_in) &&
    visibleGroups.length === 0 &&
    visibleFold.channels.length === 0 &&
    (searching || show !== 'all');

  const renderTileTooltip = (emote: CatalogEmote) => {
    if (emote.state === 'yours') return t('emote-catalog-tile-yours', { name: emote.name });
    if (emote.state === 'earnable') return t('emote-catalog-tile-earnable', { name: emote.name });
    return t('emote-catalog-tile-locked', { name: emote.name });
  };

  const emptyStripCard: ReactNode = (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3">
      <div className="flex items-center gap-3 min-w-0">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-textSecondary">
          <Timer size={18} weight="duotone" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-textPrimary">{t('emote-catalog-empty-title')}</p>
          <p className="mt-0.5 text-[12px] text-textSecondary">
            {emoteAlertsOn
              ? systemOn
                ? t('emote-catalog-empty-will-tell')
                : t('emote-catalog-empty-while-open')
              : standing?.empty_line || t('emote-catalog-none')}
          </p>
        </div>
      </div>
      {!emoteAlertsOn && (
        <label className="flex shrink-0 items-center gap-2.5 text-[12px] font-medium text-textPrimary cursor-pointer">
          <span>{t('emote-catalog-empty-turn-on')}</span>
          <Toggle enabled={false} onChange={enableEmoteAlerts} />
        </label>
      )}
    </div>
  );

  const legendaryGroup = useMemo(
    () => standing?.groups.find((g) => g.kind === 'legendary') ?? null,
    [standing],
  );
  const legendaryRow = useMemo(
    () => standing?.strip.rows.find((r) => r.key === 'legendary') ?? null,
    [standing],
  );
  const legendaryProgress = legendaryRow?.progress?.line ?? legendaryGroup?.owned_line ?? null;

  const isBusy = refreshingManual || Boolean(standing?.refreshing);

  return (
    <>
      <OverlayControls>
        {standing?.signed_in && (
          <span className="whitespace-nowrap px-1 text-[13px] tabular-nums text-textSecondary">
            {standing.owned_line}
          </span>
        )}
        <Dropdown
          value={show}
          onChange={setShow}
          triggerPrefix={t('emote-catalog-show-prefix')}
          align="right"
          ariaLabel={t('emote-catalog-show-aria')}
          className="h-8 text-[13px]"
          options={SHOW_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
        />
        <Tooltip content={isBusy ? t('emote-catalog-refreshing') : t('emote-catalog-refresh')} side="bottom">
          <button
            type="button"
            onClick={() => void load('now')}
            disabled={isBusy}
            aria-label={t('emote-catalog-refresh')}
            className="grid h-8 w-8 place-items-center rounded-lg text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary disabled:opacity-50"
          >
            <ArrowsClockwise size={15} className={isBusy ? 'animate-spin' : ''} aria-hidden />
          </button>
        </Tooltip>
        <OverlaySearch
          value={searchQuery}
          onChange={onSearchChange}
          placeholder={t('emote-catalog-search')}
        />
      </OverlayControls>

      {!standing ? (
        <div className="space-y-4">
          <div className="h-16 rounded-xl border border-white/[0.05] bg-white/[0.03] animate-pulse" />
          <div className="grid grid-cols-8 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-28 rounded-xl border border-white/[0.05] bg-white/[0.03] animate-pulse" />
            ))}
          </div>
        </div>
      ) : !standing.signed_in ? (
        <div className="mx-auto my-14 flex max-w-md flex-col items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] px-6 py-8 text-center">
          <span className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-white/[0.06] text-accent">
            <Smiley size={26} weight="duotone" aria-hidden />
          </span>
          <p className="text-sm font-medium text-textPrimary">{t('emote-catalog-signed-out')}</p>
          <button
            type="button"
            onClick={() => void useAppStore.getState().loginToTwitch()}
            className="glass-button mt-4 rounded-lg px-4 py-2 text-xs font-semibold text-textPrimary"
          >
            {t('emote-catalog-sign-in-cta')}
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {!searching && show === 'all' && (
            <>
              <LegendaryChestsBanner
                seasonTitle={legendaryGroup?.title ?? null}
                progressLine={legendaryProgress}
                signedIn={standing.signed_in}
                onOpenModal={() => setLegendaryModalOpen(true)}
              />

              {!standing.drops_signed_in && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-emerald-400">
                      <Gift size={18} weight="duotone" aria-hidden />
                    </span>
                    <p className="text-[13px] text-textPrimary">{t('emote-catalog-connect-drops')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAction({ label: '', target: 'connect_drops' })}
                    className="glass-button shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-textPrimary"
                  >
                    {t('emote-catalog-connect-drops-cta')}
                  </button>
                </div>
              )}

              <EarnableStrip
                title={standing.strip_title}
                strip={standing.strip}
                failedLine={t('reward-strip-failed-emotes')}
                emptyState={emptyStripCard}
                onOpenRow={handleOpenRow}
                onAction={handleAction}
                renderImage={(row) => (
                  <img
                    src={row.image}
                    alt=""
                    className="h-10 w-10 object-contain drop-shadow-[0_0_10px_color-mix(in_srgb,var(--color-success)_35%,transparent)]"
                    loading="lazy"
                    draggable={false}
                  />
                )}
                afterGrid={
                  standing.earned.length > 0 ? (
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-textSecondary">
                      <span className="inline-flex items-center gap-1.5 font-medium text-success">
                        <Check size={13} weight="bold" aria-hidden />
                        <span>{standing.earned_title}</span>
                      </span>
                      {standing.earned.map((item) => (
                        <span key={item.key} className="inline-flex items-center gap-1.5 text-textPrimary">
                          <img
                            src={item.image}
                            alt=""
                            className="h-5 w-5 object-contain"
                            loading="lazy"
                            draggable={false}
                          />
                          <span>{item.title}</span>
                        </span>
                      ))}
                    </div>
                  ) : null
                }
              />
            </>
          )}

          {standing.stale_note && (
            <p className="text-xs text-textMuted">{standing.stale_note}</p>
          )}

          {nothingMatches ? (
            <div className="flex items-center justify-center py-20">
              <p className="text-sm text-textSecondary">{t('emote-catalog-no-match')}</p>
            </div>
          ) : (
            <>
              {visibleGroups.map((group) => {
                const { icon: GroupIcon, tint } = KIND_ICON[group.kind] ?? KIND_ICON.drops;
                return (
                  <section key={group.kind} className="space-y-3">
                    <header className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <GroupIcon size={16} weight="duotone" className={`shrink-0 ${tint}`} aria-hidden />
                          <h3 className="text-[13px] font-semibold tracking-wide text-textPrimary">
                            {group.title}
                          </h3>
                          <span className="text-[12px] tabular-nums text-textMuted">{group.owned_line}</span>
                        </div>
                        {group.how_to && (
                          <p className="mt-0.5 text-[12px] text-textSecondary">{group.how_to}</p>
                        )}
                      </div>
                      {group.kind === 'legendary' && (
                        <button
                          type="button"
                          onClick={() => handleAction({ label: '', target: 'legendary' })}
                          className="inline-flex items-center gap-1 text-xs font-medium text-textSecondary hover:text-accent transition-colors"
                        >
                          <span>{t('emote-catalog-open-collection')}</span>
                          <CaretRight size={12} weight="bold" aria-hidden />
                        </button>
                      )}
                    </header>

                    {group.tiles.length > 0 && (
                      <div className="grid grid-cols-8 gap-6">
                        {group.tiles.map((emote) => (
                          <CollectionTile
                            key={`${group.kind}-${emote.id}`}
                            tooltip={renderTileTooltip(emote)}
                            title={emote.name}
                            state={tileStateOf(emote.state)}
                            onClick={() =>
                              setSelected({
                                emote,
                                groupKind: group.kind,
                                groupTitle: group.title,
                                howTo: group.how_to,
                              })
                            }
                            image={
                              <img
                                src={emoteTileImage(emote)}
                                alt={emote.name}
                                className={`h-16 w-16 object-contain ${emote.state === 'locked' ? 'opacity-55 grayscale' : ''}`}
                                loading="lazy"
                                draggable={false}
                              />
                            }
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}

              {(standing.channel_fold.count > 0 && show !== 'not_yours' && (!searching || visibleFold.channels.length > 0)) && (
                <section className="rounded-xl border border-white/[0.06] bg-white/[0.025]">
                  <button
                    type="button"
                    onClick={() => setChannelOpen((v) => !v)}
                    aria-expanded={foldExpanded}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.03] rounded-xl"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-textSecondary">
                        <Star size={16} weight="duotone" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold text-textPrimary">
                            {standing.channel_fold.title}
                          </span>
                          <span className="text-[12px] tabular-nums text-textMuted">
                            {standing.channel_fold.count}
                          </span>
                        </div>
                        <p className="text-[12px] text-textSecondary truncate">
                          {standing.channel_fold.how_to || t('emote-catalog-channel-fold-hint')}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <div className="flex items-center -space-x-1.5" aria-hidden>
                        {standing.channel_fold.channels
                          .flatMap((ch) => ch.tiles.slice(0, 1))
                          .slice(0, 4)
                          .map((tile) => (
                            <img
                              key={tile.id}
                              src={emoteTileImage(tile)}
                              alt=""
                              className="h-6 w-6 rounded-full border border-black/40 bg-white/[0.06] object-contain"
                              loading="lazy"
                              draggable={false}
                            />
                          ))}
                      </div>
                      <CaretDown
                        size={14}
                        weight="bold"
                        className={`text-textSecondary transition-transform ${foldExpanded ? 'rotate-180' : ''}`}
                        aria-hidden
                      />
                    </div>
                  </button>

                  {foldExpanded && (
                    <div className="space-y-5 border-t border-white/[0.06] px-4 py-4">
                      {visibleFold.channels.map((ch) => (
                        <div key={ch.owner_id} className="space-y-2.5">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-semibold text-textPrimary">{ch.name}</h4>
                            <span className="text-[11px] tabular-nums text-textMuted">{ch.count}</span>
                          </div>
                          <div className="grid grid-cols-8 gap-6">
                            {ch.tiles.map((emote) => (
                              <CollectionTile
                                key={`ch-${ch.owner_id}-${emote.id}`}
                                tooltip={renderTileTooltip(emote)}
                                title={emote.name}
                                state={tileStateOf(emote.state)}
                                onClick={() =>
                                  setSelected({
                                    emote,
                                    groupKind: 'channel',
                                    groupTitle: ch.name,
                                    howTo: standing.channel_fold.how_to,
                                  })
                                }
                                image={
                                  <img
                                    src={emoteTileImage(emote)}
                                    alt={emote.name}
                                    className="h-16 w-16 object-contain"
                                    loading="lazy"
                                    draggable={false}
                                  />
                                }
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      )}

      {selected &&
        createPortal(
          <div
            className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/55 p-4"
            onClick={() => setSelected(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={selected.emote.name}
              className={`relative w-full max-w-sm p-6 text-center ${DETAIL_CARD_SKIN}`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t('common-close')}
                className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-lg text-textSecondary hover:bg-white/[0.08] hover:text-textPrimary"
              >
                <X size={15} weight="bold" aria-hidden />
              </button>
              <img
                src={emoteTileImage(selected.emote)}
                alt={selected.emote.name}
                className="mx-auto mb-3 h-20 w-20 object-contain"
                draggable={false}
              />
              <h4 className="text-base font-semibold text-textPrimary">{selected.emote.name}</h4>
              <p className="mt-1 text-xs font-medium text-textSecondary">{selected.groupTitle}</p>
              {selected.howTo && (
                <p className="mt-3 text-xs leading-relaxed text-textSecondary">{selected.howTo}</p>
              )}
              {selected.groupKind === 'legendary' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    handleAction({ label: '', target: 'legendary' });
                  }}
                  className="glass-button mt-4 rounded-lg px-4 py-2 text-xs font-semibold text-textPrimary"
                >
                  {t('emote-catalog-open-collection')}
                </button>
              )}
              {selected.groupKind === 'drops' && selected.emote.state === 'earnable' && (
                <button
                  type="button"
                  onClick={() => {
                    const name = selected.emote.name;
                    setSelected(null);
                    useAppStore.getState().setShowBadgesOverlay(false);
                    useAppStore.getState().openDropsWithSearch(name);
                  }}
                  className="glass-button mt-4 rounded-lg px-4 py-2 text-xs font-semibold text-textPrimary"
                >
                  {t('emote-catalog-open-campaign')}
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
      <LegendaryCollectionModal
        open={legendaryModalOpen}
        onClose={() => setLegendaryModalOpen(false)}
      />
    </>
  );
};
