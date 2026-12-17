import React, { useMemo, useRef, useState } from 'react';
import {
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
} from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { streamProvider } from '../../utils/streamProvider';
import { useMobileNavStore } from '../navStore';
import { MobileMissingNow } from './MobileMissingNow';
import { MobileCollectionTile } from './MobileCollectionTile';
import { MobileSheet } from '../ui/MobileSheet';
import { SearchField } from '../ui/SearchField';
import {
  emoteTileImage,
  type CatalogEmote,
  type EmoteKind,
  type EmoteStanding,
} from '../../services/emoteStanding';
import type { MissingRow } from './rewardsModel';
import { useT } from '../../i18n';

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

interface EmoteSheetTarget {
  emote: CatalogEmote;
  groupKind: EmoteKind;
  groupTitle: string;
  howTo: string;
}

export const MobileEmotes: React.FC<{
  standing: EmoteStanding | null;
  initialQuery?: string;
  onConnectDrops: () => void;
}> = ({ standing, initialQuery = '', onConnectDrops }) => {
  const t = useT();
  const openDropCampaign = useMobileNavStore((s) => s.openDropCampaign);
  const [query, setQuery] = useState(initialQuery);
  const [appliedInitialQuery, setAppliedInitialQuery] = useState(initialQuery);
  if (initialQuery && initialQuery !== appliedInitialQuery) {
    setAppliedInitialQuery(initialQuery);
    setQuery(initialQuery);
  }
  const [openKinds, setOpenKinds] = useState<Set<string>>(() => new Set());
  const [channelOpen, setChannelOpen] = useState(false);
  const [detail, setDetail] = useState<EmoteSheetTarget | null>(null);
  const legendaryRef = useRef<HTMLDivElement | null>(null);

  const toggleKind = (kind: string) =>
    setOpenKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });

  const q = query.trim().toLowerCase();
  const searching = q.length > 0;

  const filteredGroups = useMemo(() => {
    if (!standing) return [];
    if (!q) return standing.groups;
    return standing.groups
      .map((g) => ({
        ...g,
        tiles: g.tiles.filter((e) => e.name.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)),
      }))
      .filter((g) => g.tiles.length > 0);
  }, [standing, q]);

  const filteredChannels = useMemo(() => {
    if (!standing) return [];
    if (!q) return standing.channel_fold.channels;
    return standing.channel_fold.channels
      .map((ch) => {
        const nameMatch = ch.name.toLowerCase().includes(q);
        return {
          ...ch,
          tiles: nameMatch ? ch.tiles : ch.tiles.filter((e) => e.name.toLowerCase().includes(q)),
        };
      })
      .filter((ch) => ch.tiles.length > 0);
  }, [standing, q]);

  const currentStream = useAppStore((s) => s.currentStream);
  const hasTwitchChatOpen = Boolean(currentStream && streamProvider(currentStream) === 'twitch');
  const openChests = () => {
    void import('../../stores/legendaryStore').then((m) => m.openLegendaryCollection());
  };

  const handleOpenRow = (_key: string, row: MissingRow) => {
    const target = row.action?.target ?? row.category?.target ?? '';
    if (target.startsWith('campaign:')) {
      openDropCampaign(target.slice('campaign:'.length));
      return;
    }
    if (target === 'legendary') {
      setOpenKinds((prev) => new Set(prev).add('legendary'));
      requestAnimationFrame(() => {
        legendaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return;
    }
    if (target === 'connect_drops') {
      onConnectDrops();
    }
  };

  if (!standing) {
    return (
      <div className="px-4 pt-3 sn-tabbar-clearance space-y-2.5">
        <div className="h-[60px] rounded-xl glass-panel animate-pulse" />
        <div className="h-[54px] rounded-xl glass-panel animate-pulse" />
        <div className="h-[54px] rounded-xl glass-panel animate-pulse" />
      </div>
    );
  }

  if (!standing.signed_in) {
    return (
      <div className="px-4 pt-6 sn-tabbar-clearance">
        <div className="glass-panel flex flex-col items-center px-5 py-7 text-center">
          <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-white/[0.06] text-accent">
            <Smiley size={24} weight="duotone" aria-hidden />
          </span>
          <p className="text-[13.5px] font-medium text-textPrimary">{t('emote-catalog-signed-out')}</p>
          <button
            type="button"
            onClick={() => void useAppStore.getState().loginToTwitch()}
            className="glass-button mt-4 rounded-lg px-4 py-2 text-[13px] font-semibold text-textPrimary"
          >
            {t('emote-catalog-sign-in-cta')}
          </button>
        </div>
      </div>
    );
  }

  const foldOpen = channelOpen || (searching && filteredChannels.length > 0);
  const nothingMatches = searching && filteredGroups.length === 0 && filteredChannels.length === 0;

  return (
    <div className="px-4 pt-2 sn-tabbar-clearance space-y-3">
      <SearchField value={query} onChange={setQuery} placeholder={t('emote-catalog-search')} compact />

      {!searching && !standing.drops_signed_in && (
        <div className="glass-panel flex items-center justify-between gap-3 px-3.5 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Gift size={18} weight="duotone" className="shrink-0 text-emerald-400" aria-hidden />
            <p className="text-[12.5px] leading-snug text-textPrimary">{t('emote-catalog-connect-drops')}</p>
          </div>
          <button
            type="button"
            onClick={onConnectDrops}
            className="glass-button shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-semibold text-textPrimary"
          >
            {t('emote-catalog-connect-drops-cta')}
          </button>
        </div>
      )}

      {!searching && (
        <div>
          <MobileMissingNow
            title={standing.strip_title}
            missing={standing.strip}
            failedLine={t('reward-strip-failed-emotes')}
            emptyState={
              <div className="glass-panel flex items-center gap-3 px-3 py-2.5">
                <Timer size={18} weight="duotone" className="shrink-0 text-textSecondary" aria-hidden />
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-textPrimary">{t('emote-catalog-empty-title')}</p>
                  <p className="text-[11.5px] text-textMuted">{standing.empty_line || t('emote-catalog-none')}</p>
                </div>
              </div>
            }
            onOpen={handleOpenRow}
            renderImage={(row) => (
              <img
                src={row.image}
                alt=""
                className="w-9 h-9 object-contain shrink-0"
                loading="lazy"
                draggable={false}
              />
            )}
          />

          {standing.earned.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pb-2 text-[11.5px] text-textSecondary">
              <span className="inline-flex items-center gap-1 font-medium text-success">
                <Check size={12} weight="bold" aria-hidden />
                <span>{standing.earned_title}</span>
              </span>
              {standing.earned.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1 text-textPrimary">
                  <img src={item.image} alt="" className="h-4 w-4 object-contain" loading="lazy" draggable={false} />
                  <span>{item.title}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {standing.stale_note && <p className="text-[12px] text-textMuted">{standing.stale_note}</p>}

      {nothingMatches ? (
        <div className="py-10 text-center text-sm text-textMuted">{t('emote-catalog-no-match')}</div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {filteredGroups.map((group) => {
              const { icon: GroupIcon, tint } = KIND_ICON[group.kind] ?? KIND_ICON.drops;
              const expanded = searching || openKinds.has(group.kind);
              return (
                <div
                  key={group.kind}
                  ref={group.kind === 'legendary' ? legendaryRef : undefined}
                  className="glass-panel overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleKind(group.kind)}
                    aria-expanded={expanded}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:opacity-75 transition-opacity"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.06]">
                      <GroupIcon size={17} weight="duotone" className={tint} aria-hidden />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13.5px] font-semibold text-textPrimary truncate">{group.title}</div>
                      {group.how_to && (
                        <div className="text-[11.5px] text-textMuted truncate">{group.how_to}</div>
                      )}
                    </div>
                    <span className="shrink-0 text-[12px] font-medium tabular-nums text-textSecondary">
                      {group.owned_line}
                    </span>
                    <CaretRight
                      size={13}
                      weight="bold"
                      className={`shrink-0 text-textMuted transition-transform ${expanded ? 'rotate-90' : ''}`}
                      aria-hidden
                    />
                  </button>

                  {expanded && (
                    <div className="border-t border-white/[0.06] px-2.5 py-2.5 space-y-2.5">
                      {group.kind === 'legendary' && hasTwitchChatOpen && (
                        <button
                          type="button"
                          onClick={openChests}
                          className="glass-button w-full rounded-lg py-1.5 text-[12px] font-semibold text-textPrimary"
                        >
                          {t('emote-catalog-open-chests')}
                        </button>
                      )}
                      {group.tiles.length > 0 && (
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                          {group.tiles.map((emote) => {
                            const lit = emote.state !== 'locked';
                            const ring =
                              emote.state === 'yours'
                                ? 'ring-1 ring-accent/60'
                                : emote.state === 'earnable'
                                  ? 'ring-1 ring-success/70'
                                  : '';
                            return (
                              <MobileCollectionTile
                                key={`${group.kind}-${emote.id}`}
                                title={emote.name}
                                lit={lit}
                                ringClassName={ring}
                                onClick={() =>
                                  setDetail({
                                    emote,
                                    groupKind: group.kind,
                                    groupTitle: group.title,
                                    howTo: group.how_to,
                                  })
                                }
                                image={
                                  <img
                                    src={emoteTileImage(emote)}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    className={`w-11 h-11 object-contain ${lit ? '' : 'opacity-45 grayscale'}`}
                                    draggable={false}
                                  />
                                }
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {standing.channel_fold.count > 0 && (!searching || filteredChannels.length > 0) && (
            <div className="glass-panel overflow-hidden">
              <button
                type="button"
                onClick={() => setChannelOpen((v) => !v)}
                aria-expanded={foldOpen}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:opacity-75 transition-opacity"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-textSecondary">
                  <Star size={17} weight="duotone" aria-hidden />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-textPrimary truncate">
                    {standing.channel_fold.title}
                  </div>
                  <div className="text-[11.5px] text-textMuted truncate">
                    {standing.channel_fold.how_to || t('emote-catalog-channel-fold-hint')}
                  </div>
                </div>
                <span className="shrink-0 text-[12px] font-medium tabular-nums text-textSecondary">
                  {standing.channel_fold.count}
                </span>
                <CaretRight
                  size={13}
                  weight="bold"
                  className={`shrink-0 text-textMuted transition-transform ${foldOpen ? 'rotate-90' : ''}`}
                  aria-hidden
                />
              </button>

              {foldOpen && (
                <div className="border-t border-white/[0.06] px-2.5 py-2.5 space-y-3">
                  {filteredChannels.map((ch) => (
                    <div key={ch.owner_id} className="space-y-1.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[12px] font-semibold text-textPrimary truncate">{ch.name}</span>
                        <span className="text-[11px] tabular-nums text-textMuted">{ch.count}</span>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {ch.tiles.map((emote) => (
                          <MobileCollectionTile
                            key={`ch-${ch.owner_id}-${emote.id}`}
                            title={emote.name}
                            ringClassName="ring-1 ring-accent/60"
                            onClick={() =>
                              setDetail({
                                emote,
                                groupKind: 'channel',
                                groupTitle: ch.name,
                                howTo: standing.channel_fold.how_to,
                              })
                            }
                            image={
                              <img
                                src={emoteTileImage(emote)}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="w-11 h-11 object-contain"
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
            </div>
          )}
        </>
      )}

      <MobileSheet open={Boolean(detail)} onClose={() => setDetail(null)} maxHeightFraction={0.8}>
        {detail && (
          <div className="flex flex-col items-center pb-2 pt-1 text-center">
            <img
              src={emoteTileImage(detail.emote)}
              alt=""
              className="mb-2.5 h-20 w-20 object-contain"
              draggable={false}
            />
            <div className="text-[16px] font-semibold text-textPrimary">{detail.emote.name}</div>
            <div className="mt-0.5 text-[12.5px] text-textMuted">{detail.groupTitle}</div>
            {detail.howTo && (
              <p className="mt-3 text-[13px] leading-relaxed text-textSecondary">{detail.howTo}</p>
            )}
            {detail.groupKind === 'legendary' && hasTwitchChatOpen && (
              <button
                type="button"
                onClick={() => {
                  setDetail(null);
                  openChests();
                }}
                className="glass-button sn-touch mt-4 w-full text-[13.5px] font-semibold text-textPrimary"
              >
                {t('emote-catalog-open-chests')}
              </button>
            )}
          </div>
        )}
      </MobileSheet>
    </div>
  );
};
