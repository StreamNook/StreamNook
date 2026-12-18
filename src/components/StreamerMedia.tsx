import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Heart, Loader2, Search, X } from 'lucide-react';

import { useAppStore, clipSourceOf } from '../stores/AppStore';
import type { TwitchClip, TwitchVideo } from '../types';
import { GlassSelect } from './ui/GlassSelect';
import { MediaCard } from './MediaCard';
import { sevenTvIdForStream } from '../services/sevenTvPictures';
import { formatCardDate, mediaKindOfVideo, videoDurationLabel, vodThumbUrl, VOD_FALLBACK_THUMB } from '../utils/vodProgress';
import { Logger } from '../utils/logger';
import { useT } from '../i18n';
import { useFormat } from '../i18n/format';

// One streamer's Clips or Videos, rendered like the category browser's grid.
// Clicking a clip opens the centered clip modal (you stay in the browser);
// clicking a VOD closes the profile and plays it in the main player.
export default function StreamerMedia({
  broadcasterId,
  kind,
  channelAvatarUrl,
  channelPartner,
}: {
  broadcasterId: string;
  kind: 'clips' | 'videos';
  channelAvatarUrl?: string;
  channelPartner?: boolean;
}) {
  const t = useT();
  const fmt = useFormat();
  const openClipModal = useAppStore((s) => s.openClipModal);
  const playMedia = useAppStore((s) => s.playMedia);
  const setProfileModalUser = useAppStore((s) => s.setProfileModalUser);

  const [clips, setClips] = useState<TwitchClip[]>([]);
  const [videos, setVideos] = useState<TwitchVideo[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  // Default to all-time so a streamer's clips always surface (their best ones
  // are often older); the filter lets you narrow to recent.
  const [period, setPeriod] = useState('all'); // clips only
  // Videos have no time-window filter on Twitch (Helix can't do it for a user,
  // and the website doesn't offer one); instead they get Sort (Recent/Popular)
  // + broadcast Type, mirroring twitch.tv's Videos tab.
  const [videoSort, setVideoSort] = useState('time'); // 'time' | 'views', videos only
  const [videoType, setVideoType] = useState(''); // '' = all | archive | highlight | upload
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // game_id → category name, resolved lazily for clips (clips carry game_id, not the name).
  const [gameNames, setGameNames] = useState<Record<string, string>>({});
  const requestedGamesRef = useRef<Set<string>>(new Set());

  // clip slug → reaction ("likes") counts. Reactions aren't in the clip list
  // query — Twitch loads them per-clip on the clip page — so we batch-fetch them
  // for the loaded grid and fill them in after. The ref dedupes requests.
  const [reactions, setReactions] = useState<Record<string, { total: number; like: number }>>({});
  const requestedReactionsRef = useRef<Set<string>>(new Set());
  // Clips come view-sorted from Twitch; "likes" sorts the loaded grid client-side
  // (reactions arrive after the list, and Twitch won't sort the list by them).
  const [clipSort, setClipSort] = useState<'views' | 'likes'>('views');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        if (kind === 'clips') {
          const [items, next] = await invoke<[TwitchClip[], string | null]>('get_clips_by_broadcaster', {
            broadcasterId,
            limit: 40,
            cursor: null,
            period,
          });
          if (cancelled) return;
          setClips(items);
          setCursor(next);
        } else {
          const [items, next] = await invoke<[TwitchVideo[], string | null]>('get_user_videos', {
            userId: broadcasterId,
            sort: videoSort,
            videoType: videoType || null,
            limit: 40,
            cursor: null,
          });
          if (cancelled) return;
          setVideos(items);
          setCursor(next);
        }
      } catch (e) {
        if (cancelled) return;
        Logger.error('[StreamerMedia] load failed:', e);
        setErrorMsg(String(e).replace(/^Error:\s*/, '') || 'unknown error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [broadcasterId, kind, period, videoSort, videoType]);

  // Resolve clip categories → names. The GQL clip path returns game_name inline,
  // so seed from that first and only fall back to a batched lookup for any clip
  // still missing one (deduped via the ref).
  useEffect(() => {
    if (kind !== 'clips') return;
    const inline: Record<string, string> = {};
    for (const c of clips) {
      if (c.game_id && c.game_name && !requestedGamesRef.current.has(c.game_id)) {
        inline[c.game_id] = c.game_name;
        requestedGamesRef.current.add(c.game_id);
      }
    }
    if (Object.keys(inline).length > 0) {
      setGameNames((prev) => ({ ...prev, ...inline }));
    }
    const missing = [
      ...new Set(
        clips
          .map((c) => c.game_id)
          .filter((id): id is string => !!id && !requestedGamesRef.current.has(id)),
      ),
    ];
    if (missing.length === 0) return;
    missing.forEach((id) => requestedGamesRef.current.add(id));
    let cancelled = false;
    invoke<Array<{ id?: string; name?: string }>>('get_games_by_ids', { ids: missing })
      .then((games) => {
        if (cancelled) return;
        setGameNames((prev) => {
          const next = { ...prev };
          for (const g of games) if (g?.id) next[g.id] = g.name || '';
          return next;
        });
      })
      .catch((e) => Logger.warn('[StreamerMedia] category resolve failed:', e));
    return () => {
      cancelled = true;
    };
  }, [clips, kind]);

  // Fails soft: if the user isn't logged in the call errors and the grid just
  // shows no reaction counts. clip.id is the slug = the reaction contentKey.
  useEffect(() => {
    if (kind !== 'clips') return;
    const missing = clips
      .map((c) => c.id)
      .filter((id) => !!id && !requestedReactionsRef.current.has(id));
    if (missing.length === 0) return;
    missing.forEach((id) => requestedReactionsRef.current.add(id));
    let cancelled = false;
    invoke<Array<{ id: string; total: number; like: number }>>('get_clip_reactions', { slugs: missing })
      .then((rows) => {
        if (cancelled) return;
        setReactions((prev) => {
          const next = { ...prev };
          for (const r of rows) next[r.id] = { total: r.total, like: r.like };
          return next;
        });
      })
      .catch((e) => Logger.warn('[StreamerMedia] reactions fetch failed:', e));
    return () => {
      cancelled = true;
    };
  }, [clips, kind]);

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      if (kind === 'clips') {
        const [items, next] = await invoke<[TwitchClip[], string | null]>('get_clips_by_broadcaster', {
          broadcasterId,
          limit: 40,
          cursor,
          period,
        });
        // A top-viewed clip near a page boundary can come back on the next page;
        // drop already-present slugs to avoid duplicate React keys and cards.
        setClips((prev) => {
          const seen = new Set(prev.map((c) => c.id));
          return [...prev, ...items.filter((c) => !seen.has(c.id))];
        });
        setCursor(next);
      } else {
        const [items, next] = await invoke<[TwitchVideo[], string | null]>('get_user_videos', {
          userId: broadcasterId,
          sort: videoSort,
          videoType: videoType || null,
          limit: 40,
          cursor,
        });
        setVideos((prev) => {
          const seen = new Set(prev.map((v) => v.id));
          return [...prev, ...items.filter((v) => !seen.has(v.id))];
        });
        setCursor(next);
      }
    } catch (e) {
      Logger.error('[StreamerMedia] load more failed:', e);
    } finally {
      setLoadingMore(false);
    }
  };

  const q = query.trim().toLowerCase();
  const shownClips = q
    ? clips.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.creator_name.toLowerCase().includes(q) ||
          (gameNames[c.game_id] || '').toLowerCase().includes(q),
      )
    : clips;
  const shownVideos = q
    ? videos.filter((v) => v.title.toLowerCase().includes(q) || v.user_name.toLowerCase().includes(q))
    : videos;

  // Clips whose reactions haven't arrived yet sink to the bottom until they load.
  const displayedClips =
    clipSort === 'likes'
      ? [...shownClips].sort((a, b) => (reactions[b.id]?.total ?? -1) - (reactions[a.id]?.total ?? -1))
      : shownClips;

  const renderClip = (clip: TwitchClip) => {
    const category = gameNames[clip.game_id];
    const reaction = reactions[clip.id];
    return (
      <MediaCard
        key={clip.id}
        kind="clip"
        title={clip.title}
        thumbnailUrl={clip.thumbnail_url || VOD_FALLBACK_THUMB}
        durationLabel={`${clip.duration.toFixed(1)}s`}
        viewCount={clip.view_count}
        topRight={
          reaction && (
            <div className="glass-badge absolute right-2 top-2 flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-white">
              <Heart size={10} />
              {fmt.number(reaction.total)}
            </div>
          )
        }
        channel={{ name: clip.broadcaster_name, avatarUrl: channelAvatarUrl, sevenTvId: sevenTvIdForStream({ user_id: broadcasterId }), partner: channelPartner }}
        trailing={formatCardDate(clip.created_at, fmt)}
        category={category}
        note={t('streamer-media-clipped-by', { name: clip.creator_name })}
        onClick={() => openClipModal(clip.url, { ...clip, clip_source: clipSourceOf(clip) })}
      />
    );
  };

  const renderVideo = (video: TwitchVideo) => (
    <MediaCard
      key={video.id}
      kind={mediaKindOfVideo(video.type)}
      title={video.title}
      thumbnailUrl={vodThumbUrl(video.thumbnail_url)}
      durationLabel={videoDurationLabel(video)}
      viewCount={video.view_count}
      progress={video.progress}
      lengthSeconds={video.length_seconds}
      status={video.status}
      channel={{ name: video.user_name, avatarUrl: channelAvatarUrl, sevenTvId: sevenTvIdForStream({ user_id: broadcasterId }), partner: channelPartner }}
      trailing={formatCardDate(video.created_at, fmt)}
      category={video.game_name}
      onClick={() => {
        setProfileModalUser(null);
        playMedia('video', video.url, video);
      }}
    />
  );

  const loadedCount = kind === 'clips' ? clips.length : videos.length;
  const shownCount = kind === 'clips' ? shownClips.length : shownVideos.length;

  return (
    <div className="scrollbar-thin h-full overflow-y-auto p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="group relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-textSecondary transition-colors group-focus-within:text-accent">
            <Search size={14} />
          </div>
          <input
            type="text"
            placeholder={t(kind === 'clips' ? 'streamer-media-search-clips' : 'streamer-media-search-videos')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="glass-input w-[160px] !rounded-lg py-1.5 pl-9 pr-8 text-sm font-medium text-textPrimary outline-none transition-all placeholder:text-textSecondary/50 focus:w-[240px]"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-textSecondary transition-colors hover:text-accent"
            >
              <X size={14} />
            </button>
          )}
        </div>
        {kind === 'clips' ? (
          <div className="flex items-center gap-2">
            <GlassSelect
              value={clipSort}
              onChange={(val) => setClipSort(val as 'views' | 'likes')}
              options={[
                { value: 'views', label: t('streamer-media-most-viewed') },
                { value: 'likes', label: t('streamer-media-most-reactions') },
              ]}
            />
            <GlassSelect
              value={period}
              onChange={(val) => setPeriod(val)}
              options={[
                { value: '24h', label: t('streamer-media-last-24-hours') },
                { value: '7d', label: t('streamer-media-last-7-days') },
                { value: '30d', label: t('streamer-media-last-30-days') },
                { value: 'all', label: t('streamer-media-all-time') },
              ]}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <GlassSelect
              value={videoSort}
              onChange={(val) => setVideoSort(val)}
              options={[
                { value: 'time', label: t('streamer-media-recent') },
                { value: 'views', label: t('streamer-media-popular') },
              ]}
            />
            <GlassSelect
              value={videoType}
              onChange={(val) => setVideoType(val)}
              options={[
                { value: '', label: t('streamer-media-all-videos') },
                { value: 'archive', label: t('streamer-media-past-broadcasts') },
                { value: 'highlight', label: t('streamer-media-highlights') },
                { value: 'upload', label: t('streamer-media-uploads') },
              ]}
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex h-[300px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-accent" />
        </div>
      ) : errorMsg ? (
        <div className="flex h-[300px] items-center justify-center">
          <div className="glass-panel max-w-md p-6 text-center">
            <h3 className="mb-1 text-base font-bold text-textPrimary">{t(kind === 'clips' ? 'streamer-media-load-failed-clips' : 'streamer-media-load-failed-videos')}</h3>
            <p className="break-words text-sm text-textSecondary">{errorMsg}</p>
          </div>
        </div>
      ) : loadedCount === 0 ? (
        <div className="flex h-[300px] items-center justify-center">
          <div className="glass-panel max-w-sm p-6 text-center">
            <h3 className="mb-1 text-base font-bold text-textPrimary">
              {t(kind === 'clips' ? 'streamer-media-none-clips' : 'streamer-media-none-videos')}
            </h3>
            <p className="text-sm text-textSecondary">
              {kind === 'clips'
                ? t('streamer-media-none-clips-hint')
                : t('streamer-media-none-videos-hint')}
            </p>
          </div>
        </div>
      ) : shownCount === 0 ? (
        <div className="flex h-[300px] items-center justify-center">
          <div className="glass-panel max-w-sm p-6 text-center">
            <h3 className="mb-1 text-base font-bold text-textPrimary">{t('streamer-media-no-results')}</h3>
            <p className="text-sm text-textSecondary">
              {t(kind === 'clips' ? 'streamer-media-no-match-clips' : 'streamer-media-no-match-videos', { query })}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {kind === 'clips' ? displayedClips.map(renderClip) : shownVideos.map(renderVideo)}
          </div>
          {cursor && !q && (
            <div className="flex justify-center py-5">
              <button
                onClick={loadMore}
                disabled={loadingMore}
                className="glass-button rounded-lg px-5 py-2 text-sm font-semibold text-textSecondary transition-colors hover:text-textPrimary disabled:opacity-50"
              >
                {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : t('streamer-media-load-more')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
