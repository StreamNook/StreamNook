// The Recap story's card views, shared by the desktop story and the phones'
// sheet (B3). Rust words every title and number; these only lay them out. Text
// never sits over art (chins under pictures), names truncate on their own
// line, an emote image that fails shows its text, and only the top clip opens
// anything (channels, categories and emotes are card space, D15).
//
// Each card has its own hue, one of the theme's highlight colors: its title's
// mark, the wash behind the column (`RecapGlow`) and its accents take it, so
// every theme keeps its own palette. Every card fills the 9:16 column: what
// it shows grows into the space (the podium, the cover, the bubble, the bars)
// instead of leaving it empty, and its parts rise in one after another.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChartColumn,
  Clapperboard,
  Gamepad2,
  Gift,
  Heart,
  HeartHandshake,
  MessageCircle,
  Play,
  Scissors,
  Smile,
  Sparkles,
  TrainFront,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { isWindowHidden, onWindowVisibility } from '../../utils/windowVisibility';
import type { RecapCard, RecapCardKind, RecapClip, RecapEmote, RecapStory } from '../../types/recap';
import { cardOf, recapStateButton, TWITCH_PURPLE, type RecapStateCopy } from './recapStoryLogic';

// ---- Hues and motion -------------------------------------------------------

/** A page of the story: a card, or the share card drawn last. */
export type RecapPageKind = RecapCardKind | 'share';

/** Each page's hue: a theme highlight color, so it follows the theme. */
const HUES: Record<RecapPageKind, string> = {
  intro: 'var(--color-highlight-purple, #a98cff)',
  channels: 'var(--color-highlight-pink, #ff7aa8)',
  categories: 'var(--color-highlight-blue, #5b8dff)',
  chat: 'var(--color-highlight-cyan, #7fe3ff)',
  community: 'var(--color-highlight-orange, #f79b3c)',
  thank_you: 'var(--color-highlight-pink, #ff7aa8)',
  years: 'var(--color-highlight-green, #7fd39a)',
  share: 'var(--color-highlight-purple, #a98cff)',
};

function recapHue(kind: RecapPageKind | null): string {
  return HUES[kind ?? 'intro'];
}

/** `hue` at `pct`% over clear. */
const tint = (hue: string, pct: number) => `color-mix(in srgb, ${hue} ${pct}%, transparent)`;

/** The soft wash of the page's hue behind the whole column (header included),
 *  fading from one page's hue to the next. Pointer-transparent; the column's
 *  header and stage sit above it. */
export function RecapGlow({ kind }: { kind: RecapPageKind | null }) {
  const hue = recapHue(kind);
  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={kind ?? 'none'}
        aria-hidden
        data-recap-glow={kind ?? ''}
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(140% 55% at 50% 0%, ${tint(hue, 22)}, transparent 72%), radial-gradient(110% 40% at 50% 100%, ${tint(hue, 9)}, transparent 70%)`,
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
      />
    </AnimatePresence>
  );
}

const EASE = [0.2, 0.8, 0.2, 1] as const;

/** A part of a card that rises in, `step` places after the first. Transform
 *  and opacity only; the app's motion setting turns the rise into a fade. */
function Rise({
  step,
  className,
  style,
  children,
}: {
  step: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE, delay: step * 0.06 }}
    >
      {children}
    </motion.div>
  );
}

// ---- Pieces --------------------------------------------------------------

/** A card's title with its mark beside it, in the card's hue. */
function CardHeading({ icon: Icon, hue, children }: { icon: LucideIcon; hue: string; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2.5 text-balance text-[clamp(20px,6.4cqw,28px)] font-bold leading-tight text-textPrimary">
      <Icon aria-hidden className="h-[1em] w-[1em] shrink-0" strokeWidth={2.4} style={{ color: hue }} />
      <span className="min-w-0">{children}</span>
    </h2>
  );
}

/** A number that leads its card, lit from the text color into the hue. */
function HeroNumber({ hue, size, children }: { hue: string; size: string; children: ReactNode }) {
  return (
    <p
      className={`text-balance break-words bg-clip-text pb-1 font-black leading-none tracking-tight tabular-nums text-transparent ${size}`}
      style={{
        backgroundImage: `linear-gradient(180deg, var(--color-text-primary) 30%, color-mix(in srgb, ${hue} 75%, var(--color-text-primary)))`,
      }}
    >
      {children}
    </p>
  );
}

/** A raised group on the card. */
const PANEL = 'glaze-inset rounded-2xl bg-white/[0.05]';

/** A round picture in a ring of the hue (or a quiet ring). */
function RingedAvatar({ url, hue, box }: { url: string | null; hue: string | null; box: string }) {
  return (
    <span
      className="block shrink-0 rounded-full p-[3px]"
      style={{
        background: hue
          ? `linear-gradient(140deg, ${hue}, ${tint(hue, 25)})`
          : 'color-mix(in srgb, var(--color-text-primary) 14%, transparent)',
      }}
    >
      <Picture url={url} className={`${box} block rounded-full`} />
    </span>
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
  const hue = recapHue(card.kind);
  switch (card.kind) {
    case 'intro':
      return <IntroCard card={card} story={story} hue={hue} hint={hint} />;
    case 'channels':
      return <ChannelsCard card={card} hue={hue} />;
    case 'categories':
      return <CategoriesCard card={card} hue={hue} />;
    case 'chat':
      return <ChatCard card={card} story={story} hue={hue} />;
    case 'community':
      return <CommunityCard card={card} hue={hue} onOpenClip={onOpenClip} onMediaError={onMediaError} />;
    case 'thank_you':
      return (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <Rise step={0} className="flex flex-col gap-1.5">
            <CardHeading icon={Heart} hue={hue}>
              {card.title}
            </CardHeading>
            <p className="truncate text-sm text-textSecondary">A thank-you from {card.streamer_name}</p>
          </Rise>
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
      return <YearsCard card={card} story={story} hue={hue} />;
  }
}

type CardOf<K extends RecapCardKind> = Extract<RecapCard, { kind: K }>;

/** The year in one look: who you are, the hours, and the top of each later card. */
function IntroCard({ card, story, hue, hint }: { card: CardOf<'intro'>; story: RecapStory; hue: string; hint?: string }) {
  const channel = cardOf(story, 'channels')?.channels[0];
  const category = cardOf(story, 'categories')?.categories[0];
  const chat = cardOf(story, 'chat');
  return (
    <div className="flex flex-1 flex-col gap-6">
      <Rise step={0} className="flex flex-col items-center gap-3 pt-2 text-center">
        <RingedAvatar url={story.avatar_url} hue={hue} box="h-24 w-24" />
        <div className="flex min-w-0 max-w-full flex-col">
          <p className="truncate text-lg font-bold text-textPrimary">{story.name}</p>
          <p className="truncate text-sm text-textSecondary">@{story.login}</p>
        </div>
      </Rise>
      <Rise step={1} className="flex flex-col items-center gap-2 text-center">
        <h2 className="flex items-center gap-2 text-base font-semibold text-textSecondary">
          <span aria-hidden className="flex" style={{ color: TWITCH_PURPLE }}>
            <TwitchGlyph size={16} />
          </span>
          {card.title}
        </h2>
        <HeroNumber hue={hue} size="text-[clamp(48px,16cqw,76px)]">
          {card.hours_text}
        </HeroNumber>
        {card.days_text && <p className="text-base text-textSecondary">{card.days_text}</p>}
      </Rise>
      {(channel || category || chat) && (
        <Rise step={2} className={`${PANEL} mt-auto flex flex-col divide-y divide-white/[0.06]`}>
          {channel && (
            <GlanceRow label="Top channel" value={channel.name}>
              <Picture url={channel.avatar_url} className="h-10 w-10 rounded-full" />
            </GlanceRow>
          )}
          {category && (
            <GlanceRow label="Top category" value={category.name}>
              <Picture url={category.art_url} className="h-10 w-[30px] rounded-md" />
            </GlanceRow>
          )}
          {chat && (
            <GlanceRow label="In chat" value={chat.messages_text}>
              <span className="flex h-10 w-10 items-center justify-center">
                <MessageCircle aria-hidden size={22} strokeWidth={2.2} style={{ color: recapHue('chat') }} />
              </span>
            </GlanceRow>
          )}
        </Rise>
      )}
      {hint && <p className={`${channel || category || chat ? '' : 'mt-auto '}text-center text-xs text-textSecondary`}>{hint}</p>}
    </div>
  );
}

/** One line of the intro's year at a glance: a picture, what it is, and its name. */
function GlanceRow({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3 px-4 py-3">
      <span className="flex w-10 shrink-0 justify-center">{children}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-textSecondary">{label}</p>
        <p className="truncate text-[15px] font-semibold text-textPrimary">{value}</p>
      </div>
    </div>
  );
}

/** The podium's step heights, by place. */
const STEP_HEIGHT = ['h-28', 'h-20', 'h-14'];

/** The top three on a podium (second, first, third), the rest in a list under it. */
function ChannelsCard({ card, hue }: { card: CardOf<'channels'>; hue: string }) {
  const ranked = card.channels.map((c, i) => ({ c, place: i + 1 }));
  const top = ranked.slice(0, 3);
  const podium = top.length === 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : top;
  const rest = ranked.slice(3);
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardHeading icon={Users} hue={hue}>
          {card.title}
        </CardHeading>
      </Rise>
      <div className="flex flex-1 flex-col justify-center gap-6">
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-0 h-40 w-40 -translate-x-1/2 -translate-y-6 rounded-full blur-3xl"
            style={{ background: tint(hue, 30) }}
          />
          <ol className="relative flex items-end justify-center gap-3" aria-label="Top three">
            {podium.map(({ c, place }) => (
          <motion.li
            key={c.login}
            className="flex min-w-0 max-w-[34%] flex-1 flex-col items-center gap-2"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: EASE, delay: 0.08 + (place - 1) * 0.08 }}
          >
            <RingedAvatar url={c.avatar_url} hue={place === 1 ? hue : null} box={place === 1 ? 'h-24 w-24' : 'h-16 w-16'} />
            <div className="flex w-full min-w-0 flex-col items-center text-center">
              <p className={`w-full truncate font-semibold text-textPrimary ${place === 1 ? 'text-base' : 'text-sm'}`}>{c.name}</p>
              {c.line && <p className="w-full truncate text-xs tabular-nums text-textSecondary">{c.line}</p>}
            </div>
            <div
              className={`glaze-inset flex w-full items-start justify-center rounded-t-2xl pt-2 text-2xl font-black tabular-nums ${STEP_HEIGHT[place - 1]} ${place === 1 ? 'text-textPrimary' : 'bg-white/[0.06] text-textSecondary'}`}
              style={place === 1 ? { background: `linear-gradient(180deg, ${tint(hue, 42)}, ${tint(hue, 12)})` } : undefined}
            >
              {place}
            </div>
          </motion.li>
            ))}
          </ol>
        </div>
        {rest.length > 0 && (
        <Rise step={4} className={PANEL}>
          <ol start={4} className="flex flex-col divide-y divide-white/[0.06]">
            {rest.map(({ c, place }) => (
              <li key={c.login} className="flex min-w-0 items-center gap-3 px-4 py-2.5">
                <span className="w-5 shrink-0 text-right text-sm font-bold tabular-nums text-textSecondary">{place}</span>
                <Picture url={c.avatar_url} className="h-10 w-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-textPrimary">{c.name}</p>
                  {c.line && <p className="truncate text-xs tabular-nums text-textSecondary">{c.line}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Rise>
        )}
      </div>
    </div>
  );
}

/** A chip in the card's hue (a top-percentile line). */
function HueChip({ hue, children }: { hue: string; children: ReactNode }) {
  return (
    <span
      className="glaze-inset inline-flex rounded-full px-3 py-1 text-xs font-semibold text-textPrimary"
      style={{ background: tint(hue, 28) }}
    >
      {children}
    </span>
  );
}

/** The #1 category's cover, large and haloed in its own colors; the rest as a shelf. */
function CategoriesCard({ card, hue }: { card: CardOf<'categories'>; hue: string }) {
  const [top, ...rest] = card.categories;
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardHeading icon={Gamepad2} hue={hue}>
          {card.title}
        </CardHeading>
      </Rise>
      {top && (
        <Rise step={1} className="flex flex-1 flex-col items-center justify-center gap-4">
          <div className="relative w-[44%] min-w-[120px]">
            {top.art_url && (
              <Picture url={top.art_url} className="absolute inset-0 h-full w-full scale-110 rounded-2xl opacity-50 blur-2xl" />
            )}
            <Picture url={top.art_url} className="relative aspect-[3/4] w-full rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.45)]" />
          </div>
          <div className="flex max-w-full flex-col items-center gap-2 text-center">
            <p className="line-clamp-2 break-words text-xl font-bold leading-tight text-textPrimary">{top.name}</p>
            {top.top_line && <HueChip hue={hue}>{top.top_line}</HueChip>}
          </div>
        </Rise>
      )}
      {rest.length > 0 && (
        <Rise step={2}>
          <ol start={2} className="flex justify-center gap-3">
            {rest.map((c, i) => (
              <li key={c.name} className="flex min-w-0 max-w-[25%] flex-1 flex-col gap-1.5">
                <Picture url={c.art_url} className="aspect-[3/4] w-full rounded-lg" />
                <p className="line-clamp-2 break-words text-xs leading-snug text-textPrimary">
                  <span className="font-bold tabular-nums text-textSecondary">{i + 2}</span> {c.name}
                </p>
              </li>
            ))}
          </ol>
        </Rise>
      )}
    </div>
  );
}

/** The messages in one big speech bubble; the top emotes as tiles under it. */
function ChatCard({ card, story, hue }: { card: CardOf<'chat'>; story: RecapStory; hue: string }) {
  const emotes = card.emotes.length > 0;
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardHeading icon={MessageCircle} hue={hue}>
          {card.title}
        </CardHeading>
      </Rise>
      <div className={`flex flex-col ${emotes ? '' : 'flex-1 justify-center'}`}>
        <Rise
          step={1}
          className="glaze-inset relative flex flex-col overflow-hidden rounded-3xl rounded-bl-md px-6 py-10"
          style={{ background: `linear-gradient(160deg, ${tint(hue, 22)}, ${tint(hue, 6)})` }}
        >
          <MessageCircle
            aria-hidden
            className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 opacity-[0.12]"
            strokeWidth={1.75}
            style={{ color: hue }}
          />
          <HeroNumber hue={hue} size="text-[clamp(40px,13cqw,60px)]">
            {card.messages_text}
          </HeroNumber>
          <p className="mt-3 text-base text-textSecondary">sent in chat in {story.year}</p>
        </Rise>
      </div>
      {emotes && (
        <Rise step={2} className="flex flex-1 flex-col gap-3">
          <p className="flex items-center gap-2 text-base font-semibold text-textPrimary">
            <Smile aria-hidden size={18} strokeWidth={2.4} style={{ color: hue }} />
            Top emotes
          </p>
          <ul className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(68px, 1fr))' }}>
            {card.emotes.map((e) => (
              <li key={e.id} className={`${PANEL} flex min-w-0 flex-col items-center gap-2 px-2 py-3`}>
                <EmoteImage key={e.image_url} emote={e} />
                <span className="max-w-full truncate text-xs tabular-nums text-textSecondary">{e.count_text}</span>
              </li>
            ))}
          </ul>
        </Rise>
      )}
    </div>
  );
}

/** Each community stat's mark. */
const STAT_ICONS: Record<string, LucideIcon> = {
  hype_trains: TrainFront,
  subs_gifted: Gift,
  clips_made: Scissors,
};

function CommunityCard({
  card,
  hue,
  onOpenClip,
  onMediaError,
}: {
  card: CardOf<'community'>;
  hue: string;
  onOpenClip: (clip: RecapClip) => void;
  onMediaError: () => void;
}) {
  const odd = card.stats.length % 2 === 1;
  // With no clip under them the tiles grow and center, so the card never
  // leaves its lower half empty.
  const roomy = !card.top_clip;
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardHeading icon={HeartHandshake} hue={hue}>
          {card.title}
        </CardHeading>
      </Rise>
      {card.stats.length > 0 && (
        <Rise step={1} className={`grid grid-cols-2 gap-3 ${roomy ? 'my-auto' : ''}`}>
          {card.stats.map((s, i) => {
            const Icon = STAT_ICONS[s.key] ?? Sparkles;
            const wide = odd && i === card.stats.length - 1;
            return (
              <div
                key={s.key}
                data-recap-stat={s.key}
                className={`${PANEL} flex min-w-0 gap-3 ${roomy ? 'p-5' : 'p-4'} ${wide ? 'col-span-2 items-center' : 'flex-col'}`}
              >
                <Icon aria-hidden size={roomy ? 26 : 22} strokeWidth={2.2} className="shrink-0" style={{ color: hue }} />
                <div className="flex min-w-0 flex-col gap-1">
                  <span
                    className={`truncate font-extrabold leading-none tabular-nums text-textPrimary ${roomy ? 'text-[clamp(32px,10cqw,44px)]' : 'text-[clamp(26px,8cqw,34px)]'}`}
                  >
                    {s.value_text}
                  </span>
                  <span className="line-clamp-2 text-sm text-textSecondary">{s.label}</span>
                </div>
              </div>
            );
          })}
        </Rise>
      )}
      {card.top_clip && (
        <Rise step={2} className="mt-auto">
          <TopClip clip={card.top_clip} hue={hue} onOpen={onOpenClip} onMediaError={onMediaError} />
        </Rise>
      )}
    </div>
  );
}

/** Every year with hours as a column, this one lit in the hue. */
function YearsCard({ card, story, hue }: { card: CardOf<'years'>; story: RecapStory; hue: string }) {
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardHeading icon={ChartColumn} hue={hue}>
          {card.title}
        </CardHeading>
      </Rise>
      <ol className={`${PANEL} flex min-h-[220px] flex-1 items-stretch justify-center gap-3 px-4 pb-4 pt-6`}>
        {card.bars.map((b, i) => {
          const now = b.year === story.year;
          const pct = Math.max(4, Math.min(100, b.fraction * 100));
          return (
            <li key={b.year} className="flex min-w-0 max-w-[96px] flex-1 flex-col items-center gap-2">
              <div className="flex w-full flex-1 flex-col items-center justify-end gap-2">
                <span className={`truncate text-sm font-semibold tabular-nums ${now ? 'text-textPrimary' : 'text-textSecondary'}`}>
                  {b.hours_text}
                </span>
                <motion.div
                  className={`glaze-inset w-full origin-bottom rounded-t-xl rounded-b-md ${now ? '' : 'bg-white/[0.08]'}`}
                  style={{
                    height: `${pct}%`,
                    background: now ? `linear-gradient(180deg, ${hue}, ${tint(hue, 35)})` : undefined,
                  }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.45, ease: EASE, delay: 0.1 + i * 0.07 }}
                />
              </div>
              <span className={`text-base font-bold tabular-nums ${now ? 'text-textPrimary' : 'text-textSecondary'}`}>{b.year}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The top clip: a thumbnail with its play mark and its chin under it; it
 *  opens ClipModal over the story. */
function TopClip({
  clip,
  hue,
  onOpen,
  onMediaError,
}: {
  clip: RecapClip;
  hue: string;
  onOpen: (clip: RecapClip) => void;
  onMediaError: () => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(clip)}
      aria-label={`Play your top clip: ${clip.title}`}
      className={`${PANEL} group flex w-full flex-col overflow-hidden text-left transition-[filter] hover:brightness-110`}
    >
      <span className="relative block">
        <Picture url={clip.thumb_url} className="aspect-video w-full" onError={onMediaError} />
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-glass-ink/90 text-white transition-transform group-hover:scale-110"
        >
          <Play size={22} className="translate-x-[1px]" fill="currentColor" />
        </span>
      </span>
      <span className="flex min-w-0 items-center gap-3 px-4 py-3">
        <Clapperboard aria-hidden size={20} strokeWidth={2.2} className="shrink-0" style={{ color: hue }} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs text-textSecondary">Your top clip</span>
          <span className="truncate text-[15px] font-semibold text-textPrimary">{clip.title}</span>
          <span className="truncate text-xs tabular-nums text-textSecondary">{clip.views_text}</span>
        </span>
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
