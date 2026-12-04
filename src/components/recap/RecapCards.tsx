// The Recap story's card views, shared by the desktop story and the phones'
// sheet (B3). Rust words every title and number; these only lay them out. Text
// never sits over pictures (chins under them), names truncate on their own
// line, an emote image that fails shows its text, and only the top clip opens
// anything (channels, categories and emotes are card space, D15).
//
// The story is a dark stage on every theme, like Twitch's own Recap: each page
// has a pair of vivid colors (`PALETTE`) that paint its field (`RecapField`,
// behind the whole column), its art, its marks and its big numbers. The
// shells set the stage's text colors (`RECAP_STAGE_TEXT` in recapStoryLogic). Every card fills the
// 9:16 column with what it shows (the orbit, the spotlight, the fanned covers,
// the count, the bars), its leading number counts up, and its parts rise in
// one after another.
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { Play } from 'lucide-react';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import { ACCENT_BUTTON } from '../ui/glazeButtons';
import { isWindowHidden, onWindowVisibility } from '../../utils/windowVisibility';
import type { RecapCard, RecapCardKind, RecapClip, RecapEmote, RecapStory } from '../../types/recap';
import { cardOf, recapStateButton, TWITCH_PURPLE, type RecapStateCopy } from './recapStoryLogic';

// ---- Colors and the field -------------------------------------------------

/** A page of the story: a card, or the share card drawn last. */
export type RecapPageKind = RecapCardKind | 'share';

/** Each page's two colors: the lead and its partner. Fixed, not the theme's:
 *  the story is its own dark stage on every theme. */
const PALETTE: Record<RecapPageKind, readonly [string, string]> = {
  intro: [TWITCH_PURPLE, '#FF6BD6'],
  channels: ['#FF4F8B', '#FF9A3D'],
  categories: ['#3D7BFF', '#38E1FF'],
  chat: ['#22D3EE', '#A3FF47'],
  community: ['#FF7A1A', '#FFD23F'],
  thank_you: ['#FF6BD6', TWITCH_PURPLE],
  years: ['#7CFF4F', '#2EE6C8'],
  share: [TWITCH_PURPLE, '#38E1FF'],
};

/** The stage's own floor under every page's color. */
const STAGE = '#0b0a12';

/** `color` at `pct`% over `under` (clear by default). */
const mix = (color: string, pct: number, under = 'transparent') => `color-mix(in srgb, ${color} ${pct}%, ${under})`;

/** The page's field behind the whole column (header included), fading from
 *  one page's colors to the next. Pointer-transparent; the column's header
 *  and stage sit above it. */
export function RecapField({ kind }: { kind: RecapPageKind | null }) {
  const page = kind ?? 'intro';
  const [a, b] = PALETTE[page];
  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={page}
        aria-hidden
        data-recap-field={page}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background: [
            `radial-gradient(130% 60% at 8% -6%, ${mix(a, 58)}, transparent 62%)`,
            `radial-gradient(110% 55% at 104% 106%, ${mix(b, 40)}, transparent 60%)`,
            `linear-gradient(180deg, ${mix(a, 24, STAGE)}, ${STAGE} 72%)`,
          ].join(', '),
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        <FieldArt page={page} a={a} b={b} />
      </motion.div>
    </AnimatePresence>
  );
}

/** Confetti on the community page: x, y, turn, size, which color, round. */
// Only in the side margins and along the foot, clear of the header and the
// tiles.
const CONFETTI: readonly (readonly [number, number, number, number, 0 | 1, boolean])[] = [
  [2.4, 34, 20, 2.6, 0, false],
  [87.6, 40, -30, 2.2, 1, true],
  [2, 62, 45, 2.2, 1, true],
  [88, 70, -15, 2.8, 0, false],
  [2.6, 96, 35, 2.6, 1, false],
  [87.4, 104, -40, 2.4, 0, true],
  [2.2, 126, 60, 2.2, 0, true],
  [88, 134, 10, 2.6, 1, false],
  [14, 157, -25, 2.8, 1, false],
  [32, 158.4, 30, 2, 0, true],
  [58, 157.6, 50, 2.6, 0, false],
  [76, 158.4, -20, 2.2, 1, true],
];

/** Chat bubbles drifting on the chat page, along the top, clear of the big
 *  count: x, y, width. */
const BUBBLES: readonly (readonly [number, number, number])[] = [
  [8, 34, 26],
  [52, 27, 30],
  [62, 44, 22],
  [22, 47, 18],
];

/** Each page's own art over its field, drawn faint in white and its colors. */
function FieldArt({ page, a, b }: { page: RecapPageKind; a: string; b: string }) {
  const line = { fill: 'none', stroke: 'white', strokeOpacity: 0.07, strokeWidth: 0.35 } as const;
  let art: ReactNode;
  switch (page) {
    case 'intro':
    case 'share':
      art = [16, 25, 35, 47, 62, 80, 100].map((r) => <circle key={r} cx={45} cy={46} r={r} {...line} />);
      break;
    case 'thank_you':
      art = [16, 25, 35, 47, 62, 80, 100].map((r) => <circle key={r} cx={45} cy={110} r={r} {...line} />);
      break;
    case 'channels':
      art = Array.from({ length: 28 }, (_, i) => {
        const at = (i * 360) / 28;
        const p = (deg: number) => {
          const rad = (deg * Math.PI) / 180;
          return `${45 + Math.cos(rad) * 160},${66 + Math.sin(rad) * 160}`;
        };
        return <polygon key={i} points={`45,66 ${p(at - 2.6)} ${p(at + 2.6)}`} fill="white" fillOpacity={0.035} />;
      });
      break;
    case 'categories':
      art = Array.from({ length: 34 }, (_, i) => {
        const x = -100 + i * 7;
        return <line key={i} x1={x} y1={160} x2={x + 92} y2={0} stroke="white" strokeOpacity={0.04} strokeWidth={2} />;
      });
      break;
    case 'chat':
      art = BUBBLES.map(([x, y, w], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={8} rx={4} fill="white" fillOpacity={0.025} stroke={i % 2 ? b : a} strokeOpacity={0.22} strokeWidth={0.35} />
          <path d={`M${x + 4} ${y + 8} l-1.6 3 l4.4 -3`} fill="white" fillOpacity={0.025} stroke={i % 2 ? b : a} strokeOpacity={0.22} strokeWidth={0.35} />
        </g>
      ));
      break;
    case 'community':
      art = CONFETTI.map(([x, y, turn, size, which, round], i) =>
        round ? (
          <circle key={i} cx={x} cy={y} r={size / 2.4} fill={which ? b : a} fillOpacity={0.55} />
        ) : (
          <rect
            key={i}
            x={x - size / 2}
            y={y - size / 4}
            width={size}
            height={size / 2}
            rx={0.4}
            fill={which ? b : a}
            fillOpacity={0.55}
            transform={`rotate(${turn} ${x} ${y})`}
          />
        ),
      );
      break;
    case 'years':
      art = Array.from({ length: 11 }, (_, i) => <line key={i} x1={0} x2={90} y1={40 + i * 11} y2={40 + i * 11} {...line} />);
      break;
  }
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice">
      {art}
    </svg>
  );
}

// ---- Marks ----------------------------------------------------------------

type MarkKind = RecapCardKind | 'gift' | 'clip' | 'hype' | 'star';

/** Filled marks (24-unit box unless noted), painted in the page's two colors. */
const MARKS: Record<Exclude<MarkKind, 'intro' | 'star'>, { box: string; d: string }> = {
  channels: { box: '0 0 24 24', d: 'M2.5 7.5 7 11.2 12 4l5 7.2 4.5-3.7L19.6 18H4.4L2.5 7.5ZM4.5 19.5h15V22h-15z' },
  categories: {
    box: '0 0 24 24',
    d: 'M7.2 5.5h9.6a5 5 0 0 1 4.86 3.83l1.1 4.7a3.4 3.4 0 0 1-5.9 2.9L15.2 15H8.8l-1.66 1.93a3.4 3.4 0 0 1-5.9-2.9l1.1-4.7A5 5 0 0 1 7.2 5.5ZM6 8.6v1.6H4.4v1.6H6v1.6h1.6v-1.6h1.6v-1.6H7.6V8.6H6Zm11.2 1.1a1.1 1.1 0 1 0-2.2 0 1.1 1.1 0 0 0 2.2 0Zm2 2.3a1.1 1.1 0 1 0-2.2 0 1.1 1.1 0 0 0 2.2 0Z',
  },
  chat: {
    box: '0 0 24 24',
    d: 'M4.5 3.5h15A2.5 2.5 0 0 1 22 6v9a2.5 2.5 0 0 1-2.5 2.5H10l-4.6 3.7a.6.6 0 0 1-1-.47V17.5A2.5 2.5 0 0 1 2 15V6a2.5 2.5 0 0 1 2.5-2.5Zm3 6.25a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm4.5 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm4.5 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Z',
  },
  community: {
    box: '0 0 24 24',
    d: 'M12 2.2c.5 0 .9.3 1.1.8l1.6 4.6 4.8.1c1.1 0 1.6 1.4.7 2.1l-3.8 2.9 1.4 4.6c.3 1-.8 1.9-1.7 1.2L12 15.8l-4.1 2.7c-.9.6-2-.2-1.7-1.2l1.4-4.6-3.8-2.9c-.9-.7-.4-2.1.7-2.1l4.8-.1 1.6-4.6c.2-.5.6-.8 1.1-.8ZM5 19.5h14V22H5z',
  },
  thank_you: { box: '0 0 24 24', d: 'M5 3h14a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm5 5.2v7.6c0 .5.5.8.9.5l5.7-3.8a.6.6 0 0 0 0-1L10.9 7.7c-.4-.3-.9 0-.9.5Z' },
  years: { box: '0 0 24 24', d: 'M3 13.5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 8 13.5V21H3v-7.5Zm6.5-5A1.5 1.5 0 0 1 11 7h2a1.5 1.5 0 0 1 1.5 1.5V21h-5V8.5ZM16 4.5A1.5 1.5 0 0 1 17.5 3h2A1.5 1.5 0 0 1 21 4.5V21h-5V4.5Z' },
  gift: {
    box: '0 0 24 24',
    d: 'M3 8.5A1.5 1.5 0 0 1 4.5 7h15A1.5 1.5 0 0 1 21 8.5V12H3V8.5ZM4.5 13h6.5v9H6a1.5 1.5 0 0 1-1.5-1.5V13Zm8.5 0h6.5v7.5A1.5 1.5 0 0 1 18 22h-5v-9ZM11.4 6.6C9.6 3 6.2 2.4 6.2 4.8c0 1.6 2.3 2.1 5.2 1.8Zm1.2 0c1.8-3.6 5.2-4.2 5.2-1.8 0 1.6-2.3 2.1-5.2 1.8Z',
  },
  clip: { box: '0 0 24 24', d: 'M3 10h18v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 19v-9Zm.2-2.4 15.9-4.3c.8-.2 1.6.3 1.8 1.1l.4 1.5-17.4 4.6-.4-1.5c-.2-.6.1-1.2.7-1.4ZM7 4.9l2.6 3.4M12 3.6l2.6 3.4' },
  // Twitch's own hype train glyph (as `HypeTrainGlyph` draws it).
  hype: {
    box: '0 0 15 13',
    d: 'M4.10001 0.549988H2.40001V4.79999H0.700012V10.75H1.55001C1.55001 11.6889 2.31113 12.45 3.25001 12.45C4.1889 12.45 4.95001 11.6889 4.95001 10.75H5.80001C5.80001 11.6889 6.56113 12.45 7.50001 12.45C8.4389 12.45 9.20001 11.6889 9.20001 10.75H10.05C10.05 11.6889 10.8111 12.45 11.75 12.45C12.6889 12.45 13.45 11.6889 13.45 10.75H14.3V0.549988H6.65001V2.24999H7.50001V4.79999H4.10001V0.549988ZM12.6 9.04999V6.49999H2.40001V9.04999H12.6ZM9.20001 4.79999H12.6V2.24999H9.20001V4.79999Z',
  },
};

/** A mark filled with the page's two colors (the intro's is Twitch's own). */
function Mark({ kind, a, b, size }: { kind: MarkKind; a: string; b: string; size: number | string }) {
  const id = useId();
  if (kind === 'intro') {
    return (
      <span aria-hidden className="flex shrink-0 text-white">
        <TwitchGlyph size={typeof size === 'number' ? size : 20} />
      </span>
    );
  }
  const shape = MARKS[kind === 'star' ? 'community' : kind];
  return (
    <svg aria-hidden viewBox={shape.box} width={size} height={size} className="shrink-0 overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <path d={shape.d} fill={`url(#${id})`} fillRule="evenodd" stroke={`url(#${id})`} strokeWidth={kind === 'clip' ? 1.6 : 0} strokeLinecap="round" />
    </svg>
  );
}

// ---- Motion and type --------------------------------------------------------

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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE, delay: step * 0.07 }}
    >
      {children}
    </motion.div>
  );
}

/** A card's title, big, with its mark in the page's colors. */
function CardTitle({ kind, a, b, children }: { kind: MarkKind; a: string; b: string; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-3 text-balance text-[clamp(24px,7.4cqw,34px)] font-black leading-[1.05] tracking-tight text-textPrimary">
      <Mark kind={kind} a={a} b={b} size="1.05em" />
      <span className="min-w-0">{children}</span>
    </h2>
  );
}

/** A number Rust wrote ("1,551"), counted up from 0 when it is a plain count;
 *  any other text shows as is. Its width is held from the start. */
function CountUp({ text }: { text: string }) {
  const still = useReducedMotion();
  const target = /^\d{1,3}(,\d{3})*$|^\d+$/.test(text) ? Number(text.replace(/,/g, '')) : NaN;
  const counts = !still && Number.isFinite(target) && target > 0;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!counts) return;
    const run = animate(0, target, { duration: 1.1, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setN(Math.round(v)) });
    return () => run.stop();
  }, [counts, target]);
  if (!counts) return <>{text}</>;
  return (
    <span className="inline-grid">
      <span className="sr-only">{text}</span>
      <span aria-hidden className="invisible col-start-1 row-start-1">
        {text}
      </span>
      <span aria-hidden className="col-start-1 row-start-1 text-right">
        {n.toLocaleString('en-US')}
      </span>
    </span>
  );
}

/** Rust's "862 hours watched" as its number and the words after it. */
function splitLead(text: string): { lead: string; rest: string } {
  const m = /^(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?[KMB]?)\s+(.+)$/.exec(text.trim());
  return m ? { lead: m[1], rest: m[2] } : { lead: text, rest: '' };
}

/** A card's leading number, huge and lit from white into the page's colors,
 *  with its words under it. */
function Hero({ text, a, b, size, align = 'center' }: { text: string; a: string; b: string; size: string; align?: 'center' | 'start' }) {
  const { lead, rest } = splitLead(text);
  return (
    <div className={`flex flex-col ${align === 'center' ? 'items-center text-center' : 'items-start'}`}>
      <p
        className={`bg-clip-text pb-[0.06em] font-black leading-[0.86] tracking-[-0.045em] tabular-nums text-transparent ${size}`}
        style={{ backgroundImage: `linear-gradient(100deg, #ffffff 18%, ${a} 62%, ${b})` }}
      >
        <CountUp text={lead} />
      </p>
      {rest && <p className="mt-1 text-[clamp(20px,6.2cqw,28px)] font-extrabold tracking-tight text-textPrimary">{rest}</p>}
    </div>
  );
}

/** A picture inside a ring of the page's two colors, glowing. */
function Ringed({ url, a, b, className, glow = true }: { url: string | null; a: string; b: string; className: string; glow?: boolean }) {
  return (
    <span
      className={`block shrink-0 rounded-full p-[4%] ${className}`}
      style={{
        background: `conic-gradient(from 210deg, ${a}, ${b}, ${a})`,
        boxShadow: glow ? `0 0 48px ${mix(a, 55)}` : undefined,
      }}
    >
      <span className="block h-full w-full rounded-full p-[3%]" style={{ background: STAGE }}>
        <Picture url={url} className="block h-full w-full rounded-full" />
      </span>
    </span>
  );
}

/** A raised group on the stage. */
const TILE = 'glaze-inset rounded-2xl bg-white/[0.07]';

// ---- Pictures -----------------------------------------------------------------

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
  if (!url) return <span aria-hidden className={`${className} block bg-white/[0.08]`} />;
  return <PictureImg key={url} url={url} className={className} onError={onError} />;
}

function PictureImg({ url, className, onError }: { url: string; className: string; onError?: () => void }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span aria-hidden className={`${className} block bg-white/[0.08]`} />;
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

function EmoteImage({ emote, box }: { emote: RecapEmote; box: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={`flex max-w-full items-center truncate text-sm font-bold text-textPrimary ${box}`}>{emote.text}</span>
    );
  }
  return (
    <img
      src={emote.image_url}
      alt={emote.text}
      draggable={false}
      className={`w-auto max-w-full object-contain ${box}`}
      onError={() => setFailed(true)}
    />
  );
}

// ---- Story chrome ------------------------------------------------------------

/** One thin segment per page; the pages seen so far are lit. */
export function RecapProgress({ count, index }: { count: number; index: number }) {
  return (
    <div className="flex gap-1" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="h-1 flex-1 rounded-full bg-textPrimary transition-opacity duration-200"
          style={{ opacity: i <= index ? 0.9 : 0.22 }}
        />
      ))}
    </div>
  );
}

/** The year switch: a strip that scrolls sideways (wheel included) with no
 *  bar, fades on an edge with more years past it, and keeps the shown year in
 *  view. The shown year is filled in Twitch purple. */
export function RecapYearChips({
  years,
  selected,
  onPick,
}: {
  years: readonly number[];
  selected: number;
  onPick: (year: number) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const measure = () => {
    const el = strip.current;
    if (!el) return;
    const start = el.scrollLeft > 1;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
  };
  const measureNow = useEffectEvent(measure);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const on = el.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on) {
      const left = on.offsetLeft - el.offsetLeft;
      if (left < el.scrollLeft || left + on.offsetWidth > el.scrollLeft + el.clientWidth) {
        el.scrollTo({ left: Math.max(0, left - 12) });
      }
    }
    measureNow();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => measureNow());
    watch.observe(el);
    return () => watch.disconnect();
  }, [selected, years.length]);
  const fade = (on: boolean) => (on ? 'transparent, black 18px' : 'black, black');
  const mask = `linear-gradient(90deg, ${fade(edges.start)}, black calc(100% - 18px), ${edges.end ? 'transparent' : 'black'})`;
  return (
    <div
      ref={strip}
      className="flex min-w-0 items-center gap-1 overflow-x-auto px-0.5 py-1"
      style={{ scrollbarWidth: 'none', maskImage: mask, WebkitMaskImage: mask }}
      role="group"
      aria-label="Recap year"
      onScroll={() => measure()}
      onWheel={(e) => {
        if (e.deltaX === 0 && e.deltaY !== 0 && strip.current) strip.current.scrollLeft += e.deltaY;
      }}
    >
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
                ? 'h-7 shrink-0 rounded-full px-3 text-[13px] font-bold tabular-nums text-white'
                : 'h-7 shrink-0 rounded-full px-2.5 text-[13px] font-semibold tabular-nums text-textSecondary transition-colors hover:bg-white/[0.1] hover:text-textPrimary'
            }
            style={on ? { background: TWITCH_PURPLE, boxShadow: `0 0 16px ${mix(TWITCH_PURPLE, 55)}` } : undefined}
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
      <span aria-hidden className="mb-1 flex text-white">
        <TwitchGlyph size={44} />
      </span>
      <h2 className="text-balance text-xl font-black text-textPrimary">{copy.title}</h2>
      <p className="max-w-[30ch] text-sm text-textSecondary">{copy.body}</p>
      {copy.action && (
        <button type="button" onClick={onAction} className={`${ACCENT_BUTTON} mt-1 h-9 px-5`} style={{ background: TWITCH_PURPLE }}>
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
  const [a, b] = PALETTE[card.kind];
  switch (card.kind) {
    case 'intro':
      return <IntroCard card={card} story={story} a={a} b={b} hint={hint} />;
    case 'channels':
      return <ChannelsCard card={card} a={a} b={b} />;
    case 'categories':
      return <CategoriesCard card={card} a={a} b={b} />;
    case 'chat':
      return <ChatCard card={card} story={story} a={a} b={b} />;
    case 'community':
      return <CommunityCard card={card} a={a} b={b} onOpenClip={onOpenClip} onMediaError={onMediaError} />;
    case 'thank_you':
      return (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <Rise step={0} className="flex flex-col gap-2">
            <CardTitle kind="thank_you" a={a} b={b}>
              {card.title}
            </CardTitle>
            <p className="truncate text-base text-textSecondary">A thank-you from {card.streamer_name}</p>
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
      return <YearsCard card={card} story={story} a={a} b={b} />;
  }
}

type CardOf<K extends RecapCardKind> = Extract<RecapCard, { kind: K }>;
interface Colors {
  a: string;
  b: string;
}

/** Where the top channels sit around you on the intro, in degrees (0 is
 *  right, 90 is down): over the top half, clear of your name below. */
const ORBIT = [-90, -145, -35, 168, 12];

/** You at the center of your year: your top channels around you, then the
 *  hours, huge. */
function IntroCard({ card, story, a, b, hint }: { card: CardOf<'intro'>; story: RecapStory; hint?: string } & Colors) {
  const around = (cardOf(story, 'channels')?.channels ?? []).slice(0, ORBIT.length);
  return (
    <div className="flex flex-1 flex-col">
      <Rise step={0}>
        <h2 className="flex items-center justify-center gap-2 text-[15px] font-bold text-textPrimary">
          <Mark kind="intro" a={a} b={b} size={18} />
          {card.title}
        </h2>
      </Rise>
      <Rise step={1} className="relative mx-auto mt-[13cqw] aspect-square w-[62%]">
        <svg aria-hidden className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100">
          <circle cx={50} cy={50} r={50} fill="none" stroke="white" strokeOpacity={0.14} strokeWidth={0.5} strokeDasharray="1.5 2.5" />
        </svg>
        <Ringed url={story.avatar_url} a={a} b={b} className="absolute left-[21%] top-[21%] h-[58%] w-[58%]" />
        {around.map((c, i) => {
          const rad = (ORBIT[i] * Math.PI) / 180;
          return (
            <span
              key={c.login}
              className="absolute h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full p-[3px]"
              style={{ left: `${50 + 50 * Math.cos(rad)}%`, top: `${50 + 50 * Math.sin(rad)}%`, background: STAGE }}
            >
              <Picture url={c.avatar_url} className="block h-full w-full rounded-full" />
            </span>
          );
        })}
      </Rise>
      <Rise step={2} className="mt-5 flex min-w-0 flex-col items-center text-center">
        <p className="max-w-full truncate text-xl font-black text-textPrimary">{story.name}</p>
        <p className="max-w-full truncate text-sm text-textSecondary">@{story.login}</p>
      </Rise>
      <Rise step={3} className="mt-auto flex flex-col items-center pt-4 text-center">
        <Hero text={card.hours_text} a={a} b={b} size="text-[clamp(76px,27cqw,136px)]" />
        {card.days_text && <p className="mt-1.5 text-base text-textSecondary">{card.days_text}</p>}
      </Rise>
      {hint && <p className="mt-4 text-center text-xs text-textSecondary">{hint}</p>}
    </div>
  );
}

/** Your #1 channel in the spotlight; 2 to 5 as tiles under it. */
function ChannelsCard({ card, a, b }: { card: CardOf<'channels'> } & Colors) {
  const [top, ...rest] = card.channels;
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardTitle kind="channels" a={a} b={b}>
          {card.title}
        </CardTitle>
      </Rise>
      {top && (
        <Rise step={1} className="flex flex-1 flex-col items-center justify-center gap-4">
          <Ringed url={top.avatar_url} a={a} b={b} className="aspect-square w-[46%]" />
          <div className="flex max-w-full flex-col items-center text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.22em]" style={{ color: b }}>
              Number one
            </p>
            <p className="max-w-full truncate text-[clamp(30px,10cqw,46px)] font-black leading-tight tracking-tight text-textPrimary">
              {top.name}
            </p>
            {top.line && <p className="max-w-full truncate text-base tabular-nums text-textSecondary">{top.line}</p>}
          </div>
        </Rise>
      )}
      {rest.length > 0 && (
        <Rise step={2}>
          <ol start={2} className="grid grid-cols-2 gap-2.5">
            {rest.map((c, i) => (
              <li key={c.login} className={`${TILE} flex min-w-0 items-center gap-2.5 p-2.5`}>
                <span
                  className="w-6 shrink-0 bg-clip-text text-center text-2xl font-black tabular-nums text-transparent"
                  style={{ backgroundImage: `linear-gradient(180deg, ${a}, ${b})` }}
                >
                  {i + 2}
                </span>
                <Picture url={c.avatar_url} className="h-10 w-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-textPrimary">{c.name}</p>
                  {c.line && <p className="truncate text-xs tabular-nums text-textSecondary">{c.line}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Rise>
      )}
    </div>
  );
}

/** The covers fanned like a hand of cards, #1 in front, by place:
 *  sideways (cqw), turn (deg), scale. */
const FAN: readonly (readonly [number, number, number])[] = [
  [0, 0, 1],
  [-20, -8, 0.82],
  [20, 8, 0.82],
  [-31, -15, 0.66],
  [31, 15, 0.66],
];

function CategoriesCard({ card, a, b }: { card: CardOf<'categories'> } & Colors) {
  const shown = card.categories.slice(0, FAN.length);
  const [top, ...rest] = shown;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <Rise step={0}>
        <CardTitle kind="categories" a={a} b={b}>
          {card.title}
        </CardTitle>
      </Rise>
      <div className="flex flex-1 flex-col justify-center gap-5">
      <div className="relative flex items-center justify-center" style={{ height: '58cqw' }}>
        {[...shown.keys()].reverse().map((i) => {
          const c = shown[i];
          const [x, turn, scale] = FAN[i];
          return (
            <motion.div
              key={c.name}
              className="absolute w-[36cqw]"
              style={{ zIndex: FAN.length - i }}
              initial={{ opacity: 0, x: 0, rotate: 0, scale: scale * 0.9 }}
              animate={{ opacity: 1, x: `${x}cqw`, rotate: turn, scale }}
              transition={{ duration: 0.5, ease: EASE, delay: 0.1 + i * 0.05 }}
            >
              <Picture
                url={c.art_url}
                className={`aspect-[3/4] w-full rounded-xl shadow-[0_18px_40px_rgba(0,0,0,0.55)] ${i ? 'brightness-[0.7]' : ''}`}
              />
            </motion.div>
          );
        })}
      </div>
      {top && (
        <Rise step={2} className="flex flex-col items-center gap-2 text-center">
          <p className="line-clamp-2 break-words text-[clamp(24px,7.6cqw,32px)] font-black leading-tight tracking-tight text-textPrimary">
            {top.name}
          </p>
          {top.top_line && (
            <span
              className="rounded-full px-3 py-1 text-[13px] font-extrabold"
              style={{ background: `linear-gradient(90deg, ${a}, ${b})`, color: STAGE }}
            >
              {top.top_line}
            </span>
          )}
        </Rise>
      )}
      {rest.length > 0 && (
        <Rise step={3} className="pt-1">
          <ol start={2} className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            {rest.map((c, i) => (
              <li key={c.name} className="flex min-w-0 items-baseline gap-2 text-sm">
                <span className="font-black tabular-nums" style={{ color: b }}>
                  {i + 2}
                </span>
                <span className="truncate font-semibold text-textPrimary">{c.name}</span>
              </li>
            ))}
          </ol>
        </Rise>
      )}
      </div>
    </div>
  );
}

/** The messages, huge; your top emotes as a row under them, #1 the biggest. */
function ChatCard({ card, story, a, b }: { card: CardOf<'chat'>; story: RecapStory } & Colors) {
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardTitle kind="chat" a={a} b={b}>
          {card.title}
        </CardTitle>
      </Rise>
      <Rise step={1} className="flex flex-1 flex-col justify-center">
        <Hero text={card.messages_text} a={a} b={b} size="text-[clamp(84px,30cqw,150px)]" align="start" />
        <p className="mt-2 text-lg text-textSecondary">sent in chat in {story.year}</p>
      </Rise>
      {card.emotes.length > 0 && (
        <Rise step={2} className="flex flex-col gap-3">
          <p className="flex items-center gap-2 text-base font-extrabold text-textPrimary">
            <Mark kind="chat" a={a} b={b} size={18} />
            Top emotes
          </p>
          <ol className="flex items-stretch gap-2">
            {card.emotes.map((e, i) => (
              <li
                key={e.id}
                className={`${TILE} flex min-w-0 flex-1 flex-col items-center justify-end gap-2 px-1.5 pb-2.5 pt-3`}
                style={i === 0 ? { background: `linear-gradient(180deg, ${mix(a, 30)}, ${mix(b, 10)})` } : undefined}
              >
                <EmoteImage key={e.image_url} emote={e} box={i === 0 ? 'h-14' : 'h-10'} />
                <span className="max-w-full truncate text-xs font-semibold tabular-nums text-textSecondary">{e.count_text}</span>
              </li>
            ))}
          </ol>
        </Rise>
      )}
    </div>
  );
}

/** Each community stat's mark. */
const STAT_MARKS: Record<string, MarkKind> = {
  hype_trains: 'hype',
  subs_gifted: 'gift',
  clips_made: 'clip',
};

function CommunityCard({
  card,
  a,
  b,
  onOpenClip,
  onMediaError,
}: {
  card: CardOf<'community'>;
  onOpenClip: (clip: RecapClip) => void;
  onMediaError: () => void;
} & Colors) {
  const odd = card.stats.length % 2 === 1;
  // With no clip under them the tiles grow and center, so the card never
  // leaves its lower half empty.
  const roomy = !card.top_clip;
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardTitle kind="community" a={a} b={b}>
          {card.title}
        </CardTitle>
      </Rise>
      {card.stats.length > 0 && (
        <Rise step={1} className={`grid grid-cols-2 gap-3 ${roomy ? 'my-auto' : ''}`}>
          {card.stats.map((s, i) => {
            const wide = odd && i === card.stats.length - 1;
            return (
              <div
                key={s.key}
                data-recap-stat={s.key}
                className={`glaze-inset flex min-w-0 gap-3 rounded-3xl ${roomy ? `justify-between p-5 ${wide ? '' : 'min-h-[54cqw]'}` : 'p-4'} ${wide ? 'col-span-2 items-center' : 'flex-col'}`}
                style={{ background: `linear-gradient(155deg, ${mix(a, 26)}, ${mix(b, 7)})` }}
              >
                <Mark kind={STAT_MARKS[s.key] ?? 'star'} a={a} b={b} size={roomy ? 40 : 32} />
                <div className="flex min-w-0 flex-col gap-1">
                  <span
                    className={`truncate font-black leading-none tracking-tight tabular-nums text-textPrimary ${roomy ? 'text-[clamp(48px,17cqw,84px)]' : 'text-[clamp(32px,10cqw,46px)]'}`}
                  >
                    <CountUp text={s.value_text} />
                  </span>
                  <span className="line-clamp-2 text-sm font-semibold text-textSecondary">{s.label}</span>
                </div>
              </div>
            );
          })}
        </Rise>
      )}
      {card.top_clip && (
        <Rise step={2} className="mt-auto">
          <TopClip clip={card.top_clip} a={a} b={b} onOpen={onOpenClip} onMediaError={onMediaError} />
        </Rise>
      )}
    </div>
  );
}

/** Every year with hours as a column, this one lit in the page's colors. */
function YearsCard({ card, story, a, b }: { card: CardOf<'years'>; story: RecapStory } & Colors) {
  return (
    <div className="flex flex-1 flex-col gap-5">
      <Rise step={0}>
        <CardTitle kind="years" a={a} b={b}>
          {card.title}
        </CardTitle>
      </Rise>
      <ol className="flex min-h-[220px] flex-1 items-stretch justify-center gap-3 pt-2">
        {card.bars.map((bar, i) => {
          const now = bar.year === story.year;
          const pct = Math.max(5, Math.min(100, bar.fraction * 100));
          const { lead, rest } = splitLead(bar.hours_text);
          return (
            <li key={bar.year} className="flex min-w-0 max-w-[104px] flex-1 flex-col items-center gap-2">
              <div className="flex w-full flex-1 flex-col items-center justify-end gap-2">
                <span className="flex flex-col items-center leading-none">
                  <span className={`font-black tabular-nums tracking-tight ${now ? 'text-[clamp(22px,7cqw,32px)] text-textPrimary' : 'text-lg text-textSecondary'}`}>
                    {lead}
                  </span>
                  {rest && <span className="mt-0.5 truncate text-xs text-textSecondary">{rest}</span>}
                </span>
                <motion.div
                  className={`w-full origin-bottom rounded-2xl ${now ? '' : 'glaze-inset bg-white/[0.1]'}`}
                  style={{
                    height: `${pct}%`,
                    background: now ? `linear-gradient(180deg, ${a}, ${b})` : undefined,
                    boxShadow: now ? `0 0 40px ${mix(a, 45)}` : undefined,
                  }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.6, ease: EASE, delay: 0.15 + i * 0.08 }}
                />
              </div>
              <span className={`text-base font-black tabular-nums ${now ? 'text-textPrimary' : 'text-textSecondary'}`}>{bar.year}</span>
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
  a,
  b,
  onOpen,
  onMediaError,
}: {
  clip: RecapClip;
  onOpen: (clip: RecapClip) => void;
  onMediaError: () => void;
} & Colors) {
  return (
    <button
      type="button"
      onClick={() => onOpen(clip)}
      aria-label={`Play your top clip: ${clip.title}`}
      className={`${TILE} group flex w-full flex-col overflow-hidden rounded-3xl text-left transition-[filter] hover:brightness-110`}
    >
      <span className="relative block">
        <Picture url={clip.thumb_url} className="aspect-video w-full" onError={onMediaError} />
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full transition-transform group-hover:scale-110"
          style={{ background: `linear-gradient(135deg, ${a}, ${b})`, color: STAGE, boxShadow: `0 6px 24px ${mix(STAGE, 60)}` }}
        >
          <Play size={24} className="translate-x-[1.5px]" fill="currentColor" />
        </span>
      </span>
      <span className="flex min-w-0 items-center gap-3 px-4 py-3">
        <Mark kind="clip" a={a} b={b} size={24} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-extrabold uppercase tracking-[0.18em]" style={{ color: b }}>
            Your top clip
          </span>
          <span className="truncate text-base font-bold text-textPrimary">{clip.title}</span>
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
      className="min-h-0 w-full flex-1 rounded-2xl bg-black object-contain"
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
