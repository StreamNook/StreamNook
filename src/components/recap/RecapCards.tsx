// The Recap story's card views, shared by the desktop story and the phones'
// sheet (B3). Rust words every title and number; these only lay them out. Text
// never sits over art (chins under pictures), names truncate on their own
// line, an emote image that fails shows its text, and only the top clip opens
// anything (channels, categories and emotes are card space, D15).
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { isWindowHidden, onWindowVisibility } from '../../utils/windowVisibility';
import type { RecapCard, RecapClip, RecapEmote, RecapStory } from '../../types/recap';
import { recapStateButton, TWITCH_PURPLE, type RecapStateCopy } from './recapStoryLogic';

// ---- Pieces --------------------------------------------------------------

function CardTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-balance text-[clamp(20px,6.4cqw,28px)] font-bold leading-tight text-textPrimary">{children}</h2>
  );
}

function BigNumber({ children }: { children: ReactNode }) {
  return (
    <p className="text-balance break-words text-[clamp(28px,10cqw,44px)] font-extrabold leading-none tabular-nums text-textPrimary">
      {children}
    </p>
  );
}

/** A picture, or a quiet tile when there is none or it fails. Keyed by its
 *  url, so a refreshed url gets a fresh try. */
export function Picture({
  url,
  className,
  onError,
}: {
  url: string | null;
  className: string;
  onError?: () => void;
}) {
  if (!url) return <span aria-hidden className={`${className} block bg-white/[0.06]`} />;
  return <PictureImg key={url} url={url} className={className} onError={onError} />;
}

function PictureImg({ url, className, onError }: { url: string; className: string; onError?: () => void }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span aria-hidden className={`${className} block bg-white/[0.06]`} />;
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      loading="lazy"
      className={`${className} object-cover`}
      onError={() => {
        setFailed(true);
        onError?.();
      }}
    />
  );
}

function EmoteImage({ emote }: { emote: RecapEmote }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="flex h-8 max-w-full items-center truncate text-sm font-semibold text-textPrimary">{emote.text}</span>
    );
  }
  return (
    <img
      src={emote.image_url}
      alt={emote.text}
      draggable={false}
      className="h-8 w-auto max-w-full object-contain"
      onError={() => setFailed(true)}
    />
  );
}

function TwitchMark({ box, size }: { box: string; size: number }) {
  return (
    <span
      aria-hidden
      className={`glaze-inset flex shrink-0 items-center justify-center rounded-full bg-white/[0.08] ${box}`}
      style={{ color: TWITCH_PURPLE }}
    >
      <TwitchGlyph size={size} />
    </span>
  );
}

// ---- Story chrome ----------------------------------------------------------

/** One thin segment per page; the pages seen so far are lit. */
export function RecapProgress({ count, index }: { count: number; index: number }) {
  return (
    <div className="flex gap-1" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="h-1 flex-1 rounded-full bg-textPrimary transition-opacity duration-200"
          style={{ opacity: i <= index ? 0.9 : 0.2 }}
        />
      ))}
    </div>
  );
}

/** The year chips: the shown year is the filled one. */
export function RecapYearChips({
  years,
  selected,
  onPick,
}: {
  years: readonly number[];
  selected: number;
  onPick: (year: number) => void;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 overflow-hidden" role="group" aria-label="Recap year">
      {years.map((y) => {
        const on = y === selected;
        return (
          <button
            key={y}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(y)}
            className={
              on
                ? 'glaze-inset h-7 shrink-0 rounded-full px-3 text-xs font-semibold tabular-nums text-white'
                : `${GLAZE_PILL} h-7 shrink-0 px-3 text-xs tabular-nums`
            }
            style={on ? ACCENT_FILL : undefined}
          >
            {y}
          </button>
        );
      })}
    </div>
  );
}

/** The card for an answer that is not a story (not ready, signed out, another
 *  account, failed). */
export function RecapStateCard({ copy, onAction }: { copy: RecapStateCopy; onAction: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center" role="status">
      <TwitchMark box="h-14 w-14" size={26} />
      <h2 className="text-balance text-lg font-bold text-textPrimary">{copy.title}</h2>
      <p className="max-w-[30ch] text-sm text-textSecondary">{copy.body}</p>
      {copy.action && (
        <button type="button" onClick={onAction} className={`${ACCENT_BUTTON} mt-1 h-9 px-5`} style={ACCENT_FILL}>
          {recapStateButton(copy.action)}
        </button>
      )}
    </div>
  );
}

// ---- Cards -----------------------------------------------------------------

export interface RecapCardViewProps {
  card: RecapCard;
  story: RecapStory;
  /** A line under the first card telling how to page (each shell words its own). */
  hint?: string;
  /** A clip thumbnail or the thank-you video failed: the story refreshes once. */
  onMediaError: () => void;
  onOpenClip: (clip: RecapClip) => void;
  /** The thank-you video started or stopped playing. */
  onPlayingChange: (playing: boolean) => void;
}

export function RecapCardView({ card, story, hint, onMediaError, onOpenClip, onPlayingChange }: RecapCardViewProps) {
  switch (card.kind) {
    case 'intro':
      return (
        <div className="flex flex-1 flex-col justify-center gap-5">
          <div className="flex min-w-0 items-center gap-3">
            <Picture url={story.avatar_url} className="h-12 w-12 shrink-0 rounded-full" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-textPrimary">{story.name}</p>
              <p className="truncate text-xs text-textSecondary">@{story.login}</p>
            </div>
          </div>
          <CardTitle>{card.title}</CardTitle>
          <BigNumber>{card.hours_text}</BigNumber>
          {card.days_text && <p className="text-base text-textSecondary">{card.days_text}</p>}
          {hint && <p className="mt-auto text-xs text-textSecondary">{hint}</p>}
        </div>
      );
    case 'channels':
      return (
        <div className="flex flex-1 flex-col gap-5">
          <CardTitle>{card.title}</CardTitle>
          <ol className="flex flex-col gap-3">
            {card.channels.map((c, i) => (
              <li key={c.login} className="flex min-w-0 items-center gap-3">
                <span className="w-5 shrink-0 text-right text-sm font-bold tabular-nums text-textSecondary">{i + 1}</span>
                <Picture url={c.avatar_url} className="h-10 w-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-textPrimary">{c.name}</p>
                  {c.line && <p className="truncate text-xs text-textSecondary">{c.line}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      );
    case 'categories': {
      const [top, ...rest] = card.categories;
      return (
        <div className="flex flex-1 flex-col gap-5">
          <CardTitle>{card.title}</CardTitle>
          {top && (
            <div className="flex min-w-0 items-center gap-4">
              <Picture url={top.art_url} className="aspect-[3/4] w-[38%] shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tabular-nums text-textSecondary">#1</p>
                <p className="line-clamp-2 break-words text-lg font-bold text-textPrimary">{top.name}</p>
                {top.top_line && (
                  <p
                    className="glaze-inset mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                    style={ACCENT_FILL}
                  >
                    {top.top_line}
                  </p>
                )}
              </div>
            </div>
          )}
          {rest.length > 0 && (
            <ol className="flex flex-col gap-2.5">
              {rest.map((c, i) => (
                <li key={c.name} className="flex min-w-0 items-center gap-3">
                  <span className="w-5 shrink-0 text-right text-sm font-bold tabular-nums text-textSecondary">{i + 2}</span>
                  <Picture url={c.art_url} className="aspect-[3/4] h-12 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-textPrimary">{c.name}</p>
                    {c.top_line && <p className="truncate text-xs text-textSecondary">{c.top_line}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      );
    }
    case 'chat':
      return (
        <div className="flex flex-1 flex-col gap-5">
          <CardTitle>{card.title}</CardTitle>
          <BigNumber>{card.messages_text}</BigNumber>
          {card.emotes.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-textSecondary">Top emotes</p>
              <ul className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))' }}>
                {card.emotes.map((e) => (
                  <li
                    key={e.id}
                    className="glaze-inset flex min-w-0 flex-col items-center gap-1 rounded-xl bg-white/[0.06] px-1 py-2"
                  >
                    <EmoteImage key={e.image_url} emote={e} />
                    <span className="max-w-full truncate text-xs tabular-nums text-textSecondary">{e.count_text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    case 'community':
      return (
        <div className="flex flex-1 flex-col gap-4">
          <CardTitle>{card.title}</CardTitle>
          {card.stats.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {card.stats.map((s) => (
                <div key={s.key} className="glaze-inset flex min-w-0 flex-col gap-0.5 rounded-xl bg-white/[0.06] px-3 py-2.5">
                  <span className="truncate text-xl font-bold tabular-nums text-textPrimary">{s.value_text}</span>
                  <span className="truncate text-xs text-textSecondary">{s.label}</span>
                </div>
              ))}
            </div>
          )}
          {card.top_clip && <TopClip clip={card.top_clip} onOpen={onOpenClip} onMediaError={onMediaError} />}
        </div>
      );
    case 'thank_you':
      return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <CardTitle>{card.title}</CardTitle>
          <p className="truncate text-sm text-textSecondary">A thank-you from {card.streamer_name}</p>
          <ThankYouVideo
            key={card.mp4_url}
            mp4Url={card.mp4_url}
            webmUrl={card.webm_url}
            onMediaError={onMediaError}
            onPlayingChange={onPlayingChange}
          />
        </div>
      );
    case 'years':
      return (
        <div className="flex flex-1 flex-col gap-5">
          <CardTitle>{card.title}</CardTitle>
          <ul className="flex flex-col gap-3">
            {card.bars.map((b) => (
              <li key={b.year} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span
                    className={`font-semibold tabular-nums ${b.year === story.year ? 'text-textPrimary' : 'text-textSecondary'}`}
                  >
                    {b.year}
                  </span>
                  <span className="min-w-0 truncate tabular-nums text-textSecondary">{b.hours_text}</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/10 p-[2px]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(3, Math.min(100, b.fraction * 100))}%`, ...ACCENT_FILL }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      );
  }
}

/** The top clip: a thumbnail with its chin under it; it opens ClipModal over the story. */
function TopClip({
  clip,
  onOpen,
  onMediaError,
}: {
  clip: RecapClip;
  onOpen: (clip: RecapClip) => void;
  onMediaError: () => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(clip)}
      aria-label={`Play your top clip: ${clip.title}`}
      className="glaze-inset flex w-full flex-col overflow-hidden rounded-xl bg-white/[0.06] text-left transition-[filter] hover:brightness-110"
    >
      <Picture url={clip.thumb_url} className="aspect-video w-full" onError={onMediaError} />
      <span className="flex min-w-0 flex-col gap-0.5 px-3 py-2">
        <span className="text-[11px] font-semibold text-textSecondary">Your top clip</span>
        <span className="truncate text-sm font-semibold text-textPrimary">{clip.title}</span>
        <span className="truncate text-xs tabular-nums text-textSecondary">{clip.views_text}</span>
      </span>
    </button>
  );
}

/**
 * The thank-you video (D14): one element, explicit controls, never autoplay.
 * While it plays the media hold keeps every stream quiet; the hold goes on
 * pause, end, card change (this unmounts) and when the window hides (it
 * pauses). The store's close action releases it too.
 */
function ThankYouVideo({
  mp4Url,
  webmUrl,
  onMediaError,
  onPlayingChange,
}: {
  mp4Url: string;
  webmUrl: string | null;
  onMediaError: () => void;
  onPlayingChange: (playing: boolean) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const release = useEffectEvent(() => onPlayingChange(false));
  useEffect(() => {
    const video = videoRef.current;
    const off = onWindowVisibility(() => {
      if (isWindowHidden()) video?.pause();
    });
    return () => {
      off();
      video?.pause();
      release();
    };
  }, []);
  return (
    <video
      ref={videoRef}
      controls
      playsInline
      preload="metadata"
      className="min-h-0 w-full flex-1 rounded-xl bg-black object-contain"
      onPlay={() => onPlayingChange(true)}
      onPause={() => onPlayingChange(false)}
      onEnded={() => onPlayingChange(false)}
    >
      {webmUrl && <source src={webmUrl} type="video/webm" />}
      {/* The last source: its error means neither played. */}
      <source src={mp4Url} type="video/mp4" onError={onMediaError} />
    </video>
  );
}
