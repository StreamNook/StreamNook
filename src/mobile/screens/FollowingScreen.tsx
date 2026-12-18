// Followed live channels: card feed or compact list, user's choice persisted.
// Live favorites sit on their own shelf above the rest, as on desktop.
import React, { useEffect, useMemo, useState } from 'react';
import { UsersThree } from 'phosphor-react';
import { invoke } from '@tauri-apps/api/core';
import { SettleIn, useSettleIn } from '../ui/SettleIn';
import { useAppStore } from '../../stores/AppStore';
import { bumpPreviewStamp } from '../followRefresh';
import { MobileStreamCard } from '../ui/MobileStreamCard';
import { PullToRefresh } from '../ui/PullToRefresh';
import { SkeletonCards } from '../ui/SkeletonCards';
import { AdaptiveGrid } from '../ui/AdaptiveGrid';
import type { TwitchStream } from '../../types';
import { isTwitchStream, streamKey } from '../../utils/streamProvider';
import { followingSections, followsKick } from '../followingMerge';
import { PROVIDERS } from '../../types/providers';
import { ALL_PLATFORMS, KICK_PLATFORM, PlatformMenu, TWITCH_PLATFORM } from '../ui/PlatformMenu';
import { EmptyNote } from '../ui/EmptyNote';
import { ScreenHeader } from '../ui/ScreenHeader';
import { useT } from '../../i18n';
import { TitleCapsule, ViewMenu } from '../ui/TitleControls';
import { MonitorPlay } from 'lucide-react';
import { openNook } from '../nook/MobileNook';
import { IS_ANDROID } from '../../utils/platform';
import { InboxTitleButton } from '../mentions/InboxTitleButton';
import { StreamQueueTitleButton } from '../ui/StreamQueueSheet';
import { GlassHeart } from '../ui/menuIcons';
import { RecapFollowingCard } from '../recap/RecapFollowingCard';

/** Which platform Following shows. null is everything. */
type PlatformFilter = 'twitch' | 'kick' | null;
const FILTER_KEY = 'sn-following-platform';
function readFilter(): PlatformFilter {
  try {
    const v = localStorage.getItem(FILTER_KEY);
    return v === 'twitch' || v === 'kick' ? v : null;
  } catch {
    return null;
  }
}
function writeFilter(v: PlatformFilter): void {
  try {
    if (v) localStorage.setItem(FILTER_KEY, v);
    else localStorage.removeItem(FILTER_KEY);
  } catch {
    /* a remembered filter is a convenience; losing it shows everything */
  }
}

export type StreamViewMode = 'cards' | 'list';
// One shared view preference for every stream list (Following + Browse).
const VIEW_KEY = 'sn-stream-view';
const LEGACY_VIEW_KEY = 'sn-following-view';

export function readStreamView(): StreamViewMode {
  const v = localStorage.getItem(VIEW_KEY) ?? localStorage.getItem(LEGACY_VIEW_KEY);
  return v === 'list' ? 'list' : 'cards';
}

export function writeStreamView(mode: StreamViewMode): void {
  localStorage.setItem(VIEW_KEY, mode);
}

export const FollowingScreen: React.FC = () => {
  const t = useT();
  const followedStreams = useAppStore((s) => s.followedStreams);
  // Live favorites, then every other live follow, merged and ranked in Rust.
  const following = useAppStore((s) => s.following);
  // The filter only exists once there is a second platform to filter by.
  const hasKick = followsKick(following);
  const [filter, setFilter] = useState<PlatformFilter>(readFilter);
  const activeFilter = hasKick ? filter : null;
  const sections = useMemo(() => followingSections(following, activeFilter), [following, activeFilter]);
  const favorites = sections.favorites;
  const rows = sections.rest;
  const total = favorites.length + rows.length;
  const chooseFilter = (choice: 'all' | 'twitch' | 'kick') => {
    const next = choice === 'all' ? null : choice;
    setFilter(next);
    writeFilter(next);
  };
  // Kick rows wear Kick's mark only where the screen mixes platforms (the
  // shelf and the list together); one platform needs no marks.
  const mixed = sections.mixed;
  const loadFollowedStreams = useAppStore((s) => s.loadFollowedStreams);
  const startStream = useAppStore((s) => s.startStream);
  const activeHypeTrainChannels = useAppStore((s) => s.activeHypeTrainChannels);
  const watchStreaks = useAppStore((s) => s.watchStreaks);
  const [firstLoad, setFirstLoad] = useState(followedStreams.length === 0);
  const [view, setView] = useState<StreamViewMode>(readStreamView);

  // Keyed on the view, so switching between cards and list re-settles. Every
  // row changes shape and size in that swap, which is a big enough visual
  // change to deserve being animated rather than snapping; a refresh, where the
  // same cards stay the same shape, still does not replay.
  const settled = useSettleIn(!firstLoad && total > 0, `${view}:${activeFilter ?? 'all'}`);

  const setViewPersisted = (mode: StreamViewMode) => {
    setView(mode);
    writeStreamView(mode);
  };

  useEffect(() => {
    const boot = async () => {
      if (useAppStore.getState().followedStreams.length === 0) {
        await loadFollowedStreams().catch(() => {});
        bumpPreviewStamp();
        setFirstLoad(false);
      }
      // Hype train badges are a section of the Rust-owned Home snapshot; the
      // followed list is polled for them on its own cadence, this just asks for
      // a fresh pass now that the list is on screen (floored at 15 s in Rust).
      void invoke('refresh_home_section', { section: 'hype_trains' }).catch(() => {});
    };
    void boot();
    // Loads once on mount. Staying fresh after that is the resume handler's job
    // (lifecycle.ts -> refreshFollowingIfStale), because this effect is guarded
    // on the list being EMPTY and the Android activity survives backgrounding,
    // so nothing here re-runs when the user comes back to a days-old list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = async () => {
    // One Rust call: Twitch's followed list (stamping the freshness the resume
    // path shares), a live re-check of Kick and the other platforms you follow,
    // and hype trains. The lists arrive as home-snapshot pushes.
    await invoke('refresh_following').catch(() => {});
    bumpPreviewStamp();
  };

  const onPress = (stream: TwitchStream) => {
    void startStream(stream.user_login, stream);
  };

  // One entrance order across the shelf and the list, so the two settle as one.
  const card = (s: TwitchStream, i: number) => (
    <SettleIn key={streamKey(s)} index={i} settled={settled}>
      <MobileStreamCard
        stream={s}
        hypeTrain={isTwitchStream(s) ? (activeHypeTrainChannels.get(s.user_id) ?? undefined) : undefined}
        watchStreak={isTwitchStream(s) ? watchStreaks[s.user_id] : undefined}
        onPress={onPress}
        variant={view === 'list' ? 'row' : 'card'}
        showPlatform={mixed}
      />
    </SettleIn>
  );
  const gridVariant = view === 'list' ? 'row' : 'card';
  const gridGap = view === 'list' ? 8 : 12;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* The filter only exists once you follow someone on Kick, and sits in
          the title row so it spends no row of its own. */}
      <ScreenHeader title={t('nav-tab-following')}>
        {hasKick && (
          <TitleCapsule>
            <PlatformMenu
              options={[ALL_PLATFORMS, TWITCH_PLATFORM, KICK_PLATFORM]}
              value={activeFilter ?? 'all'}
              onChange={chooseFilter}
            />
          </TitleCapsule>
        )}
        {IS_ANDROID && (
          <TitleCapsule>
            {/* Named, with its own icon: the view picker beside it is a grid of squares. */}
            <button onClick={() => void openNook()} className="flex h-10 items-center gap-1.5 px-3 text-[13px] font-semibold">
              <MonitorPlay size={20} />
              MultiNook
            </button>
          </TitleCapsule>
        )}
        <ViewMenu value={view} onChange={setViewPersisted} />
        <StreamQueueTitleButton />
        <InboxTitleButton />
      </ScreenHeader>
      <PullToRefresh
        onRefresh={refresh}
        className="px-0 [padding-left:var(--sn-safe-l)] [padding-right:var(--sn-safe-r)]"
      >
        {/* December's Twitch Recap: above the loading, empty and list states,
            so it shows when nobody followed is live. Twitch or All only. */}
        <RecapFollowingCard shown={activeFilter !== 'kick'} />
        {firstLoad ? (
          <SkeletonCards />
        ) : total === 0 ? (
          <EmptyNote
            text={
              activeFilter
                ? t('m-following-screen-none-live-platform', { platform: PROVIDERS[activeFilter].label })
                : t.or('home-following-empty', 'No followed channels are live right now.')
            }
          />
        ) : (
          <div className="sn-tabbar-clearance">
            {favorites.length > 0 && (
              // Desktop's open Favorites shelf: a soft radial tint fading out at
              // every edge, pink-tinted count beside the glass heart, and a
              // feathered hairline below instead of a boxed border rectangle.
              <section
                aria-label={t.or('nav-sidebar-favorites', 'Favorites')}
                className="relative isolate pt-1"
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 -top-4 -bottom-4 -z-10"
                  style={{
                    background:
                      'radial-gradient(ellipse 90% 70% at 50% 30%, color-mix(in srgb, var(--color-highlight-pink) 5%, transparent), transparent 78%)',
                  }}
                />
                <h2 className="flex items-center gap-1.5 px-[22px] pb-2.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-textSecondary">
                  <GlassHeart on size={14} />
                  <span>{t.or('nav-sidebar-favorites', 'Favorites')}</span>
                  <span
                    className="tabular-nums"
                    style={{
                      color: 'var(--sn-fav-count, color-mix(in srgb, var(--color-highlight-pink) 58%, var(--color-text-secondary)))',
                    }}
                  >
                    {favorites.length}
                  </span>
                </h2>
                <AdaptiveGrid variant={gridVariant} gap={gridGap} className="px-4">
                  {favorites.map((s, i) => card(s, i))}
                </AdaptiveGrid>
                {rows.length > 0 && (
                  <div
                    aria-hidden
                    className="mx-4 mt-5 h-px bg-borderSubtle/70 [html[data-theme-tone=light]_&]:bg-textPrimary/[0.14]"
                    style={{
                      WebkitMaskImage:
                        'linear-gradient(to right, transparent, black 20%, black 80%, transparent)',
                      maskImage:
                        'linear-gradient(to right, transparent, black 20%, black 80%, transparent)',
                    }}
                  />
                )}
              </section>
            )}
            {rows.length > 0 && (
              <section aria-label={t.or('nav-sidebar-followed', 'Followed')}>
                {/* Labeled only under a Favorites shelf, so the two groups read
                    as a pair; alone, the list is plainly the follows. */}
                {favorites.length > 0 && (
                  <h2 className="mt-4 flex items-center gap-1.5 px-[22px] pb-2.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-textSecondary">
                    <UsersThree size={14} weight="bold" className="shrink-0 text-textSecondary/80" aria-hidden />
                    <span>{t.or('nav-sidebar-followed', 'Followed')}</span>
                    <span className="tabular-nums text-textMuted">{rows.length}</span>
                  </h2>
                )}
                <AdaptiveGrid variant={gridVariant} gap={gridGap} className="px-4">
                  {rows.map((s, i) => card(s, favorites.length + i))}
                </AdaptiveGrid>
              </section>
            )}
          </div>
        )}
      </PullToRefresh>
    </div>
  );
};
