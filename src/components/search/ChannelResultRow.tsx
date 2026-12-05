// A Twitch channel as a search result (SN-758), shared by the command palette
// and the title bar's search: the channel's picture (a red ring while live),
// its name and partner mark, the stream's title, a stats line (live dot,
// viewers, how long, game), and for a live channel its preview picture on the
// right, which fades in when it arrives and lifts a little on the chosen row.
// Offline channels show their last title and game, quieter.
import { Star } from 'lucide-react';
import type { PaletteItem } from '../../utils/commandPaletteSources';
import { formatLiveFor, formatShortCount } from '../../utils/streamStats';
import { SevenTvAvatar } from '../SevenTvAvatar';
import { TwitchVerifiedMark } from '../ui/TwitchGlyph';
import { IMG_DECODING } from '../../utils/platform';

/** Twitch's live preview for a channel at 2x the row's 96x54 box. `stamp`
 *  changes once per opening, so each search shows a fresh frame while
 *  re-renders while typing reuse the one already loaded. */
function channelPreviewUrl(login: string, stamp: number): string {
  return `https://static-cdn.jtvnw.net/previews-ttv/live_user_${login.toLowerCase()}-192x108.jpg?sn=${stamp}`;
}

interface ChannelResultRowProps {
  item: PaletteItem;
  active: boolean;
  /** The channel's bio, shown under the row while it is the chosen one. */
  details?: string;
  stamp: number;
  rowIndex: number;
  /** Row padding: the palette's roomy rows, or the title bar list's tighter ones. */
  density?: 'palette' | 'menu';
  id?: string;
  onHover: () => void;
  onPick: () => void;
}

export function ChannelResultRow({
  item,
  active,
  details,
  stamp,
  rowIndex,
  density = 'palette',
  id,
  onHover,
  onPick,
}: ChannelResultRowProps) {
  const ch = item.channel;
  if (!ch) return null;
  const liveFor = ch.live ? formatLiveFor(ch.startedAt) : '';
  return (
    <button
      type="button"
      id={id}
      role="option"
      aria-selected={active}
      data-row-index={rowIndex}
      // Pointer only: a press must not take focus from the search field.
      onMouseDown={(e) => e.preventDefault()}
      onMouseMove={onHover}
      onClick={onPick}
      className={`relative flex w-full items-center gap-3.5 text-left transition-colors ${
        density === 'menu' ? 'px-3 py-2' : 'px-5 py-2.5'
      } ${active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}
    >
      {active && (
        <span
          aria-hidden
          className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent/85"
        />
      )}
      <ChannelFace item={item} live={ch.live} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold text-textPrimary">{item.title}</span>
          {ch.verified && <TwitchVerifiedMark size={12} className="shrink-0 text-[#9146FF]" />}
          {item.favorite && <Star size={11} className="shrink-0 fill-amber-400 text-amber-400" aria-label="Favorite" />}
        </div>
        {ch.streamTitle && (
          <div className={`truncate text-[12px] leading-snug ${ch.live ? 'text-textSecondary' : 'text-textMuted'}`}>
            {ch.streamTitle}
          </div>
        )}
        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11.5px] text-textMuted">
          {ch.live ? (
            <>
              <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-live" />
              {ch.viewers > 0 ? (
                <span className="shrink-0 font-semibold tabular-nums text-textSecondary">
                  {formatShortCount(ch.viewers)}
                  <span className="font-normal text-textMuted"> watching</span>
                </span>
              ) : (
                <span className="shrink-0 font-semibold text-textSecondary">Live</span>
              )}
              {liveFor && (
                <>
                  <span aria-hidden className="shrink-0">·</span>
                  <span className="shrink-0 tabular-nums">{liveFor}</span>
                </>
              )}
            </>
          ) : (
            <span className="shrink-0">Offline</span>
          )}
          {ch.game && (
            <>
              <span aria-hidden className="shrink-0">·</span>
              <span className="truncate">{ch.game}</span>
            </>
          )}
        </div>
        {active && details && (
          <div className="mt-1.5 line-clamp-2 whitespace-pre-line text-[11.5px] leading-relaxed text-textSecondary">
            {details}
          </div>
        )}
      </div>
      {ch.live && <LivePreview login={ch.login} stamp={stamp} active={active} />}
    </button>
  );
}

function ChannelFace({ item, live }: { item: PaletteItem; live: boolean }) {
  const ring = live ? 'ring-2 ring-live/80' : 'opacity-70';
  if (item.avatarUrl) {
    return (
      <SevenTvAvatar
        key={item.avatarUrl}
        cosmeticsId={item.sevenTvId}
        px={40}
        src={item.avatarUrl}
        alt=""
        className={`h-10 w-10 shrink-0 rounded-full bg-surface object-cover ${ring}`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
        }}
      />
    );
  }
  return (
    <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-[14px] font-semibold text-textPrimary ${ring}`}>
      {item.initial ?? item.title.slice(0, 1).toUpperCase()}
    </div>
  );
}

function LivePreview({ login, stamp, active }: { login: string; stamp: number; active: boolean }) {
  return (
    <div
      aria-hidden
      className={`sn-channel-preview relative h-[54px] w-[96px] shrink-0 overflow-hidden rounded-lg bg-black/40 ring-1 ring-white/10 transition-transform duration-200 ease-out ${
        active ? 'scale-[1.06]' : ''
      }`}
    >
      <img
        key={`${login}:${stamp}`}
        src={channelPreviewUrl(login, stamp)}
        alt=""
        loading="lazy"
        decoding={IMG_DECODING}
        draggable={false}
        onLoad={(e) => {
          e.currentTarget.dataset.loaded = 'true';
        }}
        onError={(e) => {
          e.currentTarget.style.visibility = 'hidden';
        }}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
