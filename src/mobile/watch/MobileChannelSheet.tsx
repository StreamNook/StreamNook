// A channel's videos and clips, the iPhone's Channel sheet on Android: from the
// player's avatar and the offline room's Videos. Two tabs: Videos (past
// broadcasts, highlights or uploads, recent or popular) and Clips (by period).
// Rust `channel_media` words every row. A video plays in the watch layer (the
// shared `playMedia` start, with its chat replay); a clip opens the clip sheet.
// Holding a row offers Copy link, and on a clip "Watch full broadcast from here".
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { CaretDown, Check, LinkSimple, PlayCircle } from 'phosphor-react';
import type { TwitchStream } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import { MobileSheet } from '../ui/MobileSheet';
import { SegmentedControl, type Segment } from '../ui/SegmentedControl';
import { EmptyNote } from '../ui/EmptyNote';
import { MediaRowButton } from '../ui/MediaRowButton';
import { useMobileNavStore } from '../navStore';
import PenroseMarch from '../../components/PenroseMarch';
import { Logger } from '../../utils/logger';
import { t as translate, useT } from '../../i18n';
import {
  CLIP_PERIODS,
  VIDEO_KINDS,
  VIDEO_SORTS,
  emptyLine,
  mergePage,
  shelfArgs,
  shelfKey,
  type ClipPeriod,
  type MediaPage,
  type MediaRow,
  type MediaShelf,
  type MediaTab,
  type VideoKind,
  type VideoSort,
} from './channelMedia';

interface ChannelSheetState {
  channel: TwitchStream | null;
  open: (channel: TwitchStream) => void;
  close: () => void;
}

export const useChannelSheet = create<ChannelSheetState>((set) => ({
  channel: null,
  open: (channel) => set({ channel }),
  close: () => set({ channel: null }),
}));

/** Plays one of a channel's videos in the watch layer, full screen. `at` is a clip's
 *  moment in it, which wins over the saved position. */
export function openChannelVod(channel: TwitchStream, row: { id: string; title: string; thumbnailUrl: string }, at?: number) {
  useChannelSheet.getState().close();
  useMobileNavStore.getState().setPlayerMode('full');
  void useAppStore.getState().playMedia('video', `https://www.twitch.tv/videos/${row.id}`, {
    id: row.id,
    user_id: channel.user_id,
    user_login: channel.user_login,
    user_name: channel.user_name,
    title: row.title,
    thumbnail_url: row.thumbnailUrl,
    start_at: at,
  });
}

export const MobileChannelSheet: React.FC = () => {
  const channel = useChannelSheet((s) => s.channel);
  const close = useChannelSheet((s) => s.close);
  return (
    <MobileSheet open={!!channel} onClose={close} maxHeightFraction={0.92} fill>
      {channel && <ChannelMedia key={channel.user_id || channel.user_login} channel={channel} />}
    </MobileSheet>
  );
};

const ChannelMedia: React.FC<{ channel: TwitchStream }> = ({ channel }) => {
  const t = useT();
  const tabs: Segment<MediaTab>[] = [
    { value: 'videos', label: t('mobile-channel-sheet-videos') },
    { value: 'clips', label: t('mobile-channel-sheet-clips') },
  ];
  const kinds: Segment<VideoKind>[] = VIDEO_KINDS.map((k) => ({ value: k.value, label: t(k.labelKey) }));
  const periods: Segment<ClipPeriod>[] = CLIP_PERIODS.map((p) => ({ value: p.value, label: t(p.labelKey) }));
  const [tab, setTab] = useState<MediaTab>('videos');
  const [kind, setKind] = useState<VideoKind>('archive');
  const [sort, setSort] = useState<VideoSort>('recent');
  const [period, setPeriod] = useState<ClipPeriod>('30d');
  const [sortOpen, setSortOpen] = useState(false);
  const [rows, setRows] = useState<MediaRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [held, setHeld] = useState<MediaRow | null>(null);
  const sortLabelKey = VIDEO_SORTS.find((s) => s.value === sort)?.labelKey;
  const shelf: MediaShelf = tab === 'videos' ? { tab, kind, sort } : { tab, period };
  // The shelf a page was asked for; an answer for another one is dropped.
  const asked = useRef(shelfKey(shelf));
  const busy = useRef(false);

  const isLive = useAppStore(
    (s) =>
      s.currentMediaType === 'live' &&
      !!s.currentStream &&
      s.currentStream.user_login.toLowerCase() === channel.user_login.toLowerCase(),
  );

  const load = useCallback(
    async (reset: boolean, from: string | null) => {
      const shelf: MediaShelf = tab === 'videos' ? { tab, kind, sort } : { tab, period };
      const want = shelfKey(shelf);
      if (!reset && busy.current) return;
      if (!channel.user_id) {
        setFailed(true);
        return;
      }
      asked.current = want;
      busy.current = true;
      setLoading(true);
      setFailed(false);
      if (reset) {
        setRows([]);
        setCursor(null);
      }
      try {
        const page = await invoke<MediaPage>('channel_media', shelfArgs(shelf, channel.user_id, reset ? null : from));
        if (asked.current !== want) return;
        setRows((shown) => mergePage(reset ? [] : shown, page.rows));
        setCursor(page.cursor);
      } catch (e) {
        if (asked.current !== want) return;
        Logger.warn('[ChannelSheet] channel_media failed:', e);
        setFailed(true);
      } finally {
        if (asked.current === want) {
          busy.current = false;
          setLoading(false);
        }
      }
    },
    [tab, kind, sort, period, channel.user_id],
  );

  useEffect(() => {
    void load(true, null);
  }, [load]);

  const tailRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const tail = tailRef.current;
    if (!tail || !cursor) return;
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) void load(false, cursor);
    });
    seen.observe(tail);
    return () => seen.disconnect();
  }, [cursor, load]);

  const open = (row: MediaRow) => {
    if (row.kind === 'clip') {
      useChannelSheet.getState().close();
      useAppStore.getState().openClipModal(row.url, {
        id: row.id,
        title: row.title,
        thumbnail_url: row.thumbnailUrl,
        broadcaster_id: channel.user_id,
        broadcaster_name: channel.user_name,
      });
    } else {
      openChannelVod(channel, row);
    }
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 px-1 pb-3.5 pt-1">
        {channel.profile_image_url ? (
          <img src={channel.profile_image_url} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-base font-bold text-textPrimary">
            {(channel.user_name || channel.user_login).charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[20px] font-bold leading-6 text-textPrimary">
            {channel.user_name || channel.user_login}
          </div>
          <div className="text-[13px] leading-[18px] text-textSecondary">{isLive ? t('mobile-channel-sheet-live-now') : t('mobile-channel-sheet-offline')}</div>
        </div>
      </div>

      <SegmentedControl label={t('mobile-channel-sheet-show')} segments={tabs} value={tab} onChange={setTab} fill />

      {tab === 'videos' ? (
        <div className="flex flex-col items-start gap-1.5 pt-3">
          <SegmentedControl label={t('mobile-channel-sheet-kind')} segments={kinds} value={kind} onChange={setKind} />
          <button
            type="button"
            onClick={() => setSortOpen(true)}
            className="flex min-h-8 items-center gap-1 text-[13px] font-medium text-textSecondary"
          >
            {sortLabelKey ? t(sortLabelKey) : null}
            <CaretDown size={10} weight="bold" />
          </button>
        </div>
      ) : (
        // flex: the track hugs its segments, as Kind's does above.
        <div className="flex pb-2 pt-3">
          <SegmentedControl label={t('mobile-channel-sheet-period')} segments={periods} value={period} onChange={setPeriod} />
        </div>
      )}

      <div className="flex flex-col gap-2.5 py-2">
        {rows.map((row) => (
          <MediaRowButton
            key={row.id}
            thumbnailUrl={row.thumbnailUrl}
            title={row.title}
            kind={row.kind}
            durationLabel={row.lengthLabel}
            viewsLabel={row.viewsLabel}
            recording={row.recording}
            lines={[
              row.kind === 'clip'
                ? [row.byline, row.ageLabel].filter(Boolean).join(' · ')
                : [row.ageLabel, row.byline].filter(Boolean).join(' · '),
            ]}
            progress={row.progress}
            watched={row.watched}
            onOpen={() => open(row)}
            onHold={() => setHeld(row)}
          />
        ))}
        <div ref={tailRef} aria-hidden className="h-px" />
        {loading ? (
          <div className="flex justify-center py-4">
            <PenroseMarch size={28} />
          </div>
        ) : failed ? (
          <div className="flex flex-col items-center">
            <EmptyNote text={t('mobile-channel-sheet-load-failed')} hint={null} />
            <button
              type="button"
              onClick={() => void load(true, null)}
              className="-mt-14 min-h-11 px-4 text-[14px] font-semibold text-accent"
            >
              {t('common-try-again')}
            </button>
          </div>
        ) : rows.length === 0 ? (
          <EmptyNote text={emptyLine(shelf, t)} hint={null} />
        ) : null}
      </div>

      <MobileSheet open={sortOpen} onClose={() => setSortOpen(false)} title={t('mobile-channel-sheet-sort')}>
        <div className="flex flex-col">
          {VIDEO_SORTS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setSort(option.value);
                setSortOpen(false);
              }}
              className="flex min-h-12 items-center justify-between text-[15px] text-textPrimary"
            >
              {t(option.labelKey)}
              {option.value === sort && <Check size={16} weight="bold" className="text-accent" />}
            </button>
          ))}
        </div>
      </MobileSheet>

      <MobileSheet open={!!held} onClose={() => setHeld(null)} title={held?.title}>
        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => {
              if (held) void navigator.clipboard?.writeText(held.url).catch(() => {});
              useAppStore.getState().addToast(translate('mobile-channel-sheet-link-copied'), 'success', undefined, { notice: 'copied' });
              setHeld(null);
            }}
            className="flex min-h-12 items-center gap-3 text-[15px] text-textPrimary"
          >
            <LinkSimple size={18} />
            {t('common-copy-link')}
          </button>
          {held?.kind === 'clip' && held.vodId && (
            <button
              type="button"
              onClick={() => {
                const row = held;
                setHeld(null);
                if (row.vodId) {
                  openChannelVod(channel, { id: row.vodId, title: row.title, thumbnailUrl: row.thumbnailUrl }, row.vodOffset ?? undefined);
                }
              }}
              className="flex min-h-12 items-center gap-3 text-[15px] text-textPrimary"
            >
              <PlayCircle size={18} />
              {t('mobile-channel-sheet-watch-full')}
            </button>
          )}
        </div>
      </MobileSheet>
    </div>
  );
};
