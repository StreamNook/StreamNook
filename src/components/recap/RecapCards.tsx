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
// the count, the dot stacks), its leading number counts up, and its parts rise
// in one after another. Over that sits the texture of "How you watch" (see
// Texture below).
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { Play } from 'lucide-react';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import { Tooltip } from '../ui/Tooltip';
import { ACCENT_BUTTON } from '../ui/glazeButtons';
import { useLowPower } from '../../utils/lowPower';
import { isWindowHidden, onWindowVisibility } from '../../utils/windowVisibility';
import type {
  RecapCard,
  RecapCardKind,
  RecapClip,
  RecapCollection,
  RecapEmote,
  RecapHoursMath,
  RecapMeme,
  RecapMemes,
  RecapPage,
  RecapStory,
  StreamNookRecap,
} from '../../types/recap';
import streamnookLogo from '../../assets/streamnook-logo-128.webp';
import recapGrain from '../../assets/recap-grain.png';
import { computePaintStyle } from '../../services/paintStyle';
import { cardOf, decorEmote, recapStateButton, TWITCH_PURPLE, type RecapStateCopy } from './recapStoryLogic';

// ---- Texture (the look of "How you watch") ----------------------------------
// Grain, a light veil, halftone and holo foil, drawn so nothing repaints per
// frame: the grain is one baked 128 px tile repeated (no feTurbulence), the
// veil glows with stacked soft strokes (no blur filter), the halftone is a
// static SVG of dots, and the foil's sheen is its own layer moved by transform
// (`.recap-sheen` in globals.css, which rests it in the cheap look and with
// motion off). Performance mode and Battery Saver keep the static pieces and
// drop most of the veil's specks.

/** Monospace microtype: small uppercase captions and facts. */
const MONO = "ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
function Micro({ children, className = '', size = 11, style }: { children: ReactNode; className?: string; size?: number; style?: CSSProperties }) {
  return (
    <span className={`uppercase tabular-nums ${className}`} style={{ fontFamily: MONO, fontSize: size, letterSpacing: '0.1em', lineHeight: 1.35, ...style }}>
      {children}
    </span>
  );
}

// The veil's shape, the same every time: its ribbon's points, the ribbon and
// its strands as paths, and its specks (the first 40 in the cheap look).
const W = 400;
const H = 170;
const VEIL_PTS = Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  return [t * W, H * (0.74 - 0.44 * Math.pow(t, 1.15)) + Math.sin(t * 7.5) * 8] as const;
});
function veilPath(dy: number, k = 0): string {
  const p = VEIL_PTS.map(([x, y], i) => [x, y + dy + Math.sin(i * 1.3 + k) * k * 3] as const);
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [x0, y0] = p[Math.max(i - 1, 0)];
    const [x1, y1] = p[i];
    const [x2, y2] = p[i + 1];
    const [x3, y3] = p[Math.min(i + 2, p.length - 1)];
    d += ` C${x1 + (x2 - x0) / 6},${y1 + (y2 - y0) / 6} ${x2 - (x3 - x1) / 6},${y2 - (y3 - y1) / 6} ${x2},${y2}`;
  }
  return d;
}
const VEIL_MAIN = veilPath(0);
const VEIL_STRANDS = [-7, 6, 13].map((dy, k) => veilPath(dy, k + 1));
const VEIL_SPECKS = (() => {
  let s = 3;
  const r = () => ((s = (s * 9301 + 49297) % 233280), s / 233280);
  return Array.from({ length: 150 }, () => {
    const t = r();
    const i = Math.min(7, Math.floor(t * 8));
    const f = t * 8 - i;
    const y = VEIL_PTS[i][1] * (1 - f) + VEIL_PTS[i + 1][1] * f;
    return { x: t * W, y: y + (r() - 0.38) * 56, rr: 0.45 + r() * 1.25, o: 0.2 + r() * 0.75 };
  });
})();

/** The light veil: a ribbon of light in the page's colors rising across the
 *  column, glowing without a blur filter (stacked soft strokes and radial
 *  blooms), with specks of light along it. Static; the caller softens its top
 *  and bottom and lays grain over it. */
function Veil({ a, b }: Colors) {
  const id = useId();
  const low = useLowPower();
  const main = VEIL_MAIN;
  const specks = low ? VEIL_SPECKS.slice(0, 40) : VEIL_SPECKS;
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <defs>
        <linearGradient id={`${id}l`} x1="0" x2="1">
          <stop offset="0" stopColor="#38E1FF" />
          <stop offset="0.42" stopColor={a} />
          <stop offset="0.72" stopColor={b} />
          <stop offset="1" stopColor="#FFD86B" />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={a} stopOpacity="0.55" />
          <stop offset="0.6" stopColor={a} stopOpacity="0.1" />
          <stop offset="1" stopColor={a} stopOpacity="0" />
        </linearGradient>
        {/* The veil's bloom: soft light without a blur filter. */}
        <radialGradient id={`${id}g`}>
          <stop offset="0" stopColor={b} stopOpacity="0.4" />
          <stop offset="0.5" stopColor={a} stopOpacity="0.16" />
          <stop offset="1" stopColor={a} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}c`}>
          <stop offset="0" stopColor="#38E1FF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#38E1FF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={W * 0.66} cy={H * 0.46} rx={W * 0.46} ry={H * 0.42} fill={`url(#${id}g)`} />
      <ellipse cx={W * 0.12} cy={H * 0.74} rx={W * 0.3} ry={H * 0.3} fill={`url(#${id}c)`} />
      <path d={`${main} L${W},${H} L0,${H} Z`} fill={`url(#${id}f)`} />
      {/* The glow, as wide faint strokes instead of a blur. */}
      {[44, 28, 16, 8].map((w, i) => (
        <path key={w} d={main} fill="none" stroke={`url(#${id}l)`} strokeWidth={w} strokeLinecap="round" opacity={[0.07, 0.1, 0.14, 0.22][i]} />
      ))}
      {VEIL_STRANDS.map((d, k) => (
        <path key={k} d={d} fill="none" stroke={`url(#${id}l)`} strokeWidth={0.7} opacity={0.32 - k * 0.07} />
      ))}
      <path d={main} fill="none" stroke={`url(#${id}l)`} strokeWidth={2.2} strokeLinecap="round" />
      <path d={main} fill="none" stroke="white" strokeWidth={0.7} strokeLinecap="round" opacity={0.55} />
      {specks.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.rr} fill="white" opacity={p.o} />
      ))}
    </svg>
  );
}

/** Film grain over a field or a band: one baked 128 px tile of white and
 *  black specks at low alpha (`recap-grain.png`), repeated, normal blending. */
function Grain({ opacity = 1 }: { opacity?: number }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{ backgroundImage: `url(${recapGrain})`, backgroundSize: '128px 128px', opacity }}
    />
  );
}

/** A halftone screen: a grid of dots whose size follows `weight(x, y)` (0 to
 *  1 across the box). Static SVG. */
function Halftone({
  cols,
  rows,
  weight,
  color,
  max = 0.46,
  className = 'absolute inset-0 h-full w-full',
  opacity = 1,
}: {
  cols: number;
  rows: number;
  weight: (x: number, y: number) => number;
  color: string;
  max?: number;
  className?: string;
  opacity?: number;
}) {
  const dots: ReactNode[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const w = Math.max(0, Math.min(1, weight((x + 0.5) / cols, (y + 0.5) / rows)));
      if (w < 0.06) continue;
      dots.push(<circle key={`${x}-${y}`} cx={x + 0.5 + (y % 2 ? 0.5 : 0)} cy={y + 0.5} r={max * w} />);
    }
  }
  return (
    <svg aria-hidden className={`pointer-events-none ${className}`} viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="xMidYMid slice" fill={color} opacity={opacity}>
      {dots}
    </svg>
  );
}

/** Holo foil: the stops a foil ring and a foil edge are painted with, the
 *  page's two colors between the foil's own. */
const foil = (a: string, b: string) => `conic-gradient(from 200deg, ${a}, #6bd5ff, #c9ff6b, #ffd86b, ${b}, #ff6bd6, ${a})`;

/** The foil's sheen: a soft white band that crosses its box once when the
 *  card arrives. Its own layer, moved by transform only; globals.css hides it
 *  in the cheap look and with motion off. */
function Sheen({ delay = 0.5 }: { delay?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {/* glass-exempt: a band of light crossing the foil, not a surface. */}
      <span
        className="recap-sheen absolute inset-y-[-20%] left-0 w-[60%]"
        style={{
          background: 'linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.10) 38%, rgba(255,255,255,0.42) 50%, rgba(255,255,255,0.10) 62%, transparent 80%)',
          animationDelay: `${delay}s`,
        }}
      />
    </span>
  );
}

// ---- Colors and the field -------------------------------------------------

/** A page of the story: a card (Twitch's or StreamNook's), or the share card
 *  drawn last. */
export type RecapPageKind = RecapPage['kind'] | 'share';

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
  hours_math: ['#FFD23F', '#FF4F8B'],
  streamnook_hours: ['#4FD1C5', '#6E8BFF'],
  streamnook_stats: ['#C08BFF', '#4FD1C5'],
  streamnook_memes: ['#A3FF47', '#FF4FD8'],
  collection: ['#FFC94D', '#B57BFF'],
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
        <Grain opacity={0.7} />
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

/** StreamNook's cube lattice: each cube's center, offset every other row. */
const CUBES: readonly (readonly [number, number])[] = Array.from({ length: 9 * 10 }, (_, i) => {
  const row = Math.floor(i / 10);
  const col = i % 10;
  return [col * 10.4 + (row % 2 ? 5.2 : 0) - 4, row * 18 + 4] as const;
});

/** The meme page's sparkles: x, y, size, which color. In the margins and the
 *  foot, clear of the wall. */
const STICKERS: readonly (readonly [number, number, number, 0 | 1])[] = [
  [4, 30, 2.2, 0],
  [86, 24, 1.6, 1],
  [3, 58, 1.4, 1],
  [87, 52, 2.4, 0],
  [5, 120, 2, 1],
  [86, 112, 1.5, 0],
  [12, 152, 1.8, 0],
  [46, 156, 1.3, 1],
  [78, 151, 2.2, 1],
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
    case 'hours_math':
      // A clock face's ticks, big, off the top right corner.
      art = Array.from({ length: 60 }, (_, i) => {
        const rad = (i * 6 * Math.PI) / 180;
        const long = i % 5 === 0;
        const at = (r: number) => `${82 + Math.cos(rad) * r} ${18 + Math.sin(rad) * r}`;
        return <path key={i} d={`M${at(long ? 44 : 48)}L${at(52)}`} {...line} strokeOpacity={long ? 0.12 : 0.07} strokeWidth={long ? 0.8 : 0.4} />;
      });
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
    case 'streamnook_hours':
    case 'streamnook_stats':
      // A lattice of cubes, after StreamNook's own mark: each cube's top face
      // a touch lighter than its sides.
      art = CUBES.map(([x, y], i) => (
        <g key={i} {...line} strokeOpacity={0.045}>
          <path d={`M${x} ${y - 6}l5.2 3v6l-5.2 3-5.2-3v-6z`} />
          <path d={`M${x} ${y - 6}l5.2 3-5.2 3-5.2-3z`} fill="white" fillOpacity={0.018} />
          <path d={`M${x} ${y}v6`} />
        </g>
      ));
      break;
    case 'collection':
      // A display case's shelves, faint, down the page.
      art = Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <line x1={0} x2={90} y1={22 + i * 17} y2={22 + i * 17} {...line} strokeOpacity={0.06} />
          <line x1={0} x2={90} y1={22.8 + i * 17} y2={22.8 + i * 17} stroke={a} strokeOpacity={0.05} strokeWidth={0.6} />
        </g>
      ));
      break;
    case 'streamnook_memes':
      // A sticker sheet: little sparkles scattered in the page's colors.
      art = STICKERS.map(([x, y, s, which], i) => (
        <path
          key={i}
          d={`M${x} ${y - s}C${x + s * 0.16} ${y - s * 0.16} ${x + s * 0.16} ${y - s * 0.16} ${x + s} ${y}C${x + s * 0.16} ${y + s * 0.16} ${x + s * 0.16} ${y + s * 0.16} ${x} ${y + s}C${x - s * 0.16} ${y + s * 0.16} ${x - s * 0.16} ${y + s * 0.16} ${x - s} ${y}C${x - s * 0.16} ${y - s * 0.16} ${x - s * 0.16} ${y - s * 0.16} ${x} ${y - s}z`}
          fill={which ? b : a}
          fillOpacity={0.16}
        />
      ));
      break;
  }
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice">
      {art}
    </svg>
  );
}

// ---- Marks ----------------------------------------------------------------

type MarkKind = RecapCardKind | 'gift' | 'clip' | 'hype' | 'star' | 'days' | 'tv' | 'plane' | 'work' | 'gem';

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
  days: {
    box: '0 0 24 24',
    d: 'M6 2.5h2V5h8V2.5h2V5h1.5A2.5 2.5 0 0 1 22 7.5v12a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 19.5v-12A2.5 2.5 0 0 1 4.5 5H6V2.5ZM4 10v9.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V10H4Zm2.5 2.5h3v3h-3v-3Z',
  },
  tv: { box: '0 0 24 24', d: 'M4.5 6h15A2.5 2.5 0 0 1 22 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5v-9A2.5 2.5 0 0 1 4.5 6ZM8 1.5l4 3.5 4-3.5 1 1.1L13.6 6h-3.2L7 2.6l1-1.1ZM7 21h10v1.5H7z' },
  plane: { box: '0 0 24 24', d: 'M21.5 16v-2l-8.5-5V3.5a1.5 1.5 0 0 0-3 0V9l-8.5 5v2l8.5-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5l-2-1.5v-5.5l8.5 2.5Z' },
  work: {
    box: '0 0 24 24',
    d: 'M9 3h6a2 2 0 0 1 2 2v1h3.5A1.5 1.5 0 0 1 22 7.5V12H2V7.5A1.5 1.5 0 0 1 3.5 6H7V5a2 2 0 0 1 2-2Zm0 3h6V5H9v1ZM2 13.5h8V15h4v-1.5h8v5a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5v-5Z',
  },
  // A cut gem, its facets cut out.
  gem: {
    box: '0 0 24 24',
    d: 'M6.6 2.5h10.8l5.1 6.4L12 21.5 1.5 8.9l5.1-6.4ZM7.5 4.5 4.6 8h3.6l1.4-3.5H7.5Zm4.5.5L10.6 8h2.8L12 5Zm2.4-.5L15.8 8h3.6l-2.9-3.5h-2.1ZM4.9 10l5 6-1.9-6H4.9Zm5.2 0 1.9 6.1 1.9-6.1h-3.8Zm6 0-1.9 6 5-6h-3.1Z',
  },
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

/** A picture inside a ring of the page's two colors. Nothing is drawn past
 *  the ring, so no edge can cut it. */
function Ringed({ url, a, b, className }: { url: string | null; a: string; b: string; className: string }) {
  return (
    <span
      className={`block shrink-0 rounded-full p-[4%] ${className}`}
      style={{ background: `conic-gradient(from 210deg, ${a}, ${b}, ${a})` }}
    >
      <span className="block h-full w-full rounded-full p-[3%]" style={{ background: STAGE }}>
        <Picture url={url} className="block h-full w-full rounded-full" />
      </span>
    </span>
  );
}

/** A picture in a holo foil ring (holo.spot): the page's colors between the
 *  foil's own, and the sheen crossing the picture. */
function FoilRinged({ url, a, b, className }: { url: string | null; a: string; b: string; className: string }) {
  return (
    <span className={`block shrink-0 rounded-full p-[4.5%] ${className}`} style={{ background: foil(a, b) }}>
      <span className="relative block h-full w-full rounded-full p-[3%]" style={{ background: STAGE }}>
        <span className="relative block h-full w-full overflow-hidden rounded-full">
          <Picture url={url} className="block h-full w-full rounded-full" />
          {/* The foil's film over the picture: faint, so the face stays the face. */}
          <span aria-hidden className="absolute inset-0 rounded-full opacity-[0.14]" style={{ background: foil(a, b) }} />
          <Sheen />
        </span>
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
            style={on ? { background: TWITCH_PURPLE, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.22)' } : undefined}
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
  card: RecapPage;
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
    case 'hours_math':
      return story.hours_math ? <HoursMathCard math={story.hours_math} story={story} a={a} b={b} /> : null;
    case 'streamnook_hours':
      return story.streamnook ? <StreamNookHoursCard sn={story.streamnook} story={story} a={a} b={b} /> : null;
    case 'streamnook_stats':
      return story.streamnook ? <StreamNookStatsCard sn={story.streamnook} story={story} a={a} b={b} /> : null;
    case 'streamnook_memes':
      return story.memes ? <MemesCard memes={story.memes} a={a} b={b} /> : null;
    case 'collection':
      return story.collection ? <CollectionCard col={story.collection} story={story} a={a} b={b} /> : null;
  }
}

// ---- Poking fun ----------------------------------------------------------------

/** One of the story's poking-fun emotes, popping in with a tilt. Never over
 *  text: callers give it its own place in the layout. */
function Decor({ emote, className, turn = 0, step = 3 }: { emote: RecapEmote | null; className: string; turn?: number; step?: number }) {
  if (!emote) return null;
  return (
    <motion.img
      src={emote.image_url}
      alt=""
      aria-hidden
      draggable={false}
      className={`pointer-events-none shrink-0 object-contain ${className}`}
      initial={{ opacity: 0, scale: 0.5, rotate: 0 }}
      animate={{ opacity: 1, scale: 1, rotate: turn }}
      transition={{ type: 'spring', stiffness: 320, damping: 14, delay: 0.15 + step * 0.07 }}
    />
  );
}

/** A line said to you, with an emote pointing at it from its side. */
function Jab({ text, emote, a, b, step }: { text: string; emote: RecapEmote | null; step: number } & Colors) {
  return (
    <Rise step={step} className="flex items-end gap-2">
      <Decor emote={emote} className="h-[clamp(56px,19cqw,84px)]" turn={-6} step={step + 1} />
      <p
        className="glaze-inset min-w-0 flex-1 rounded-3xl rounded-bl-md px-4 py-3 text-[clamp(15px,4.6cqw,19px)] font-bold leading-snug text-textPrimary"
        style={{ background: `linear-gradient(150deg, ${mix(a, 24)}, ${mix(b, 10)})` }}
      >
        {text}
      </p>
    </Rise>
  );
}

const MATH_MARKS: Record<string, MarkKind> = { days: 'days', movies: 'clip', seasons: 'tv', flights: 'plane', weeks: 'work' };

/** Steps a 2-column stat tile's font size down for long numbers (6-9 chars like
 *  "451,280" or "9,999,999") so CountUp never overflows or clips digits on narrow
 *  phone viewports. */
function statValueSize(text: string, wide: boolean): string {
  if (wide) return 'text-[clamp(30px,10cqw,44px)]';
  if (text.length >= 8) return 'text-[clamp(17px,5.4cqw,28px)]';
  if (text.length === 7) return 'text-[clamp(20px,6.6cqw,34px)]';
  if (text.length === 6) return 'text-[clamp(24px,7.8cqw,38px)]';
  return 'text-[clamp(28px,9.6cqw,44px)]';
}

function mathValueSize(text: string, wide: boolean): string {
  if (wide) return 'text-[clamp(34px,12cqw,54px)]';
  if (text.length >= 7) return 'text-[clamp(20px,6.6cqw,34px)]';
  if (text.length === 6) return 'text-[clamp(24px,8cqw,40px)]';
  if (text.length === 5) return 'text-[clamp(28px,9.5cqw,46px)]';
  return 'text-[clamp(34px,12cqw,54px)]';
}

function communityValueSize(text: string, wide: boolean, roomy: boolean): string {
  if (!roomy) return statValueSize(text, wide);
  if (wide) return 'text-[clamp(48px,17cqw,84px)]';
  if (text.length >= 6) return 'text-[clamp(22px,7.4cqw,40px)]';
  if (text.length >= 4) return 'text-[clamp(32px,11cqw,56px)]';
  return 'text-[clamp(48px,17cqw,84px)]';
}

/** The year's hours in other words: days, movies, seasons, flights, and a
 *  line about them with Pepe pointing and laughing. */
function HoursMathCard({ math, story, a, b }: { math: RecapHoursMath; story: RecapStory } & Colors) {
  return (
    <div data-recap-page="hours_math" className="flex flex-1 flex-col gap-4">
      <Rise step={0} className="flex items-center gap-3">
        <h2 className="flex min-w-0 flex-1 items-center gap-3 text-balance text-[clamp(24px,7.4cqw,34px)] font-black leading-[1.05] tracking-tight text-textPrimary">
          <Mark kind="days" a={a} b={b} size="1.05em" />
          <span className="min-w-0">In other words</span>
        </h2>
        <Decor emote={decorEmote(story, 'PepeLaugh')} className="h-[clamp(44px,14cqw,64px)]" turn={8} step={1} />
      </Rise>
      <div className="flex flex-1 flex-col justify-center gap-4">
        <Rise step={1}>
          <p className="text-[clamp(22px,7cqw,30px)] font-black tracking-tight text-textSecondary">{math.lead}</p>
        </Rise>
        {math.lines.length > 0 && (
          <Rise step={2} className="grid grid-cols-2 gap-2.5">
            {math.lines.map((l, i) => {
              const wide = math.lines.length % 2 === 1 && i === math.lines.length - 1;
              return (
                <div
                  key={l.key}
                  data-recap-math={l.key}
                  className={`glaze-inset relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-3xl p-4 ${wide ? 'col-span-2' : ''}`}
                  style={{ background: `linear-gradient(155deg, ${mix(i % 2 ? b : a, 24)}, ${mix(i % 2 ? a : b, 6)})` }}
                >
                  {/* A halftone corner in the tile's color, top right, clear of
                      the mark, the number and the label. */}
                  <Halftone
                    cols={14}
                    rows={10}
                    color={i % 2 ? a : b}
                    max={0.42}
                    opacity={0.5}
                    weight={(x, y) => (x - y - 0.2) * 1.6}
                  />
                  <span className="relative flex min-w-0 flex-col gap-2">
                    <Mark kind={MATH_MARKS[l.key] ?? 'star'} a={a} b={b} size={28} />
                    <span className={`whitespace-nowrap font-black leading-none tracking-tight tabular-nums text-textPrimary ${mathValueSize(l.value_text, wide)}`}>
                      <CountUp text={l.value_text} />
                    </span>
                    <Micro className="line-clamp-2 text-textSecondary">{l.label}</Micro>
                  </span>
                </div>
              );
            })}
          </Rise>
        )}
      </div>
      <Jab text={math.roast} emote={decorEmote(story, 'PepePoint')} a={a} b={b} step={3} />
    </div>
  );
}

// ---- StreamNook's own pages ------------------------------------------------------

/** StreamNook's mark: its cube logo, lifted so its steel cubes read on the
 *  dark stage. */
export function StreamNookMark({ size }: { size: number | string }) {
  return (
    <img
      src={streamnookLogo}
      alt=""
      aria-hidden
      draggable={false}
      className="shrink-0 object-contain"
      style={{ width: size, height: size, filter: 'brightness(1.9) saturate(1.15)' }}
    />
  );
}

/** A small "All time" chip: StreamNook's counts are not one year's. */
function AllTime({ a, b }: Colors) {
  return (
    <span
      className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em]"
      style={{ background: `linear-gradient(90deg, ${a}, ${b})`, color: STAGE, fontFamily: MONO }}
    >
      All time
    </span>
  );
}

/** StreamNook's hours: you, your member number, and the hours StreamNook
 *  counted, huge. */
function StreamNookHoursCard({ sn, story, a, b }: { sn: StreamNookRecap; story: RecapStory } & Colors) {
  return (
    <div data-streamnook-page="hours" className="flex flex-1 flex-col">
      <Rise step={0} className="flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-3 text-[clamp(24px,7.4cqw,34px)] font-black leading-[1.05] tracking-tight text-textPrimary">
          <StreamNookMark size="1.05em" />
          <span className="min-w-0">Your StreamNook</span>
        </h2>
        <AllTime a={a} b={b} />
      </Rise>
      <Rise step={1} className="mt-[10cqw] flex flex-col items-center gap-4 text-center">
        <Ringed url={story.avatar_url} a={a} b={b} className="aspect-square w-[40%]" />
        <div className="flex max-w-full flex-col items-center">
          <p className="max-w-full truncate text-xl font-black text-textPrimary">{story.name}</p>
          {sn.member_text && (
            <Micro size={12} className="mt-1 block font-bold" style={{ color: a }}>
              {sn.member_text}
            </Micro>
          )}
        </div>
      </Rise>
      <Rise step={2} className="my-auto flex flex-col items-center pt-4 text-center">
        <Hero
          text={sn.hours_text}
          a={a}
          b={b}
          size={splitLead(sn.hours_text).lead.length > 5 ? 'text-[clamp(60px,20cqw,112px)]' : 'text-[clamp(76px,27cqw,136px)]'}
        />
        <p className="mt-1.5 text-lg font-semibold text-textSecondary">{sn.hours_label}</p>
      </Rise>
      {sn.roast && <Jab text={sn.roast} emote={decorEmote(story, 'KEKW')} a={a} b={b} step={3} />}
    </div>
  );
}

/** What else StreamNook counted: the counts as tiles, the channel you watched
 *  most, and your emotes. */
function StreamNookStatsCard({ sn, story, a, b }: { sn: StreamNookRecap; story: RecapStory } & Colors) {
  const odd = sn.stats.length % 2 === 1;
  // Prefer the avatar Rust resolved directly for the favorite channel, falling
  // back to Twitch's annual top-five channels card, then its initial.
  const favoriteLogin = sn.favorite?.login.toLowerCase();
  const favoriteAvatar =
    sn.favorite?.avatar_url ??
    cardOf(story, 'channels')?.channels.find((c) => c.login.toLowerCase() === favoriteLogin)?.avatar_url ??
    null;
  return (
    <div data-streamnook-page="stats" className="flex flex-1 flex-col gap-4">
      <Rise step={0} className="flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-3 text-[clamp(24px,7.4cqw,34px)] font-black leading-[1.05] tracking-tight text-textPrimary">
          <StreamNookMark size="1.05em" />
          <span className="min-w-0">What StreamNook counted</span>
        </h2>
        <AllTime a={a} b={b} />
      </Rise>
      <div className="flex flex-1 flex-col justify-center gap-4">
      {sn.stats.length > 0 && (
        <Rise step={1} className="grid grid-cols-2 gap-2.5">
          {sn.stats.map((s, i) => {
            const wide = odd && i === sn.stats.length - 1;
            return (
              <div
                key={s.key}
                data-streamnook-stat={s.key}
                className={`glaze-inset flex min-w-0 flex-col gap-1 rounded-3xl p-4 ${wide ? 'col-span-2' : ''}`}
                style={{ background: `linear-gradient(155deg, ${mix(i % 2 ? b : a, 26)}, ${mix(i % 2 ? a : b, 7)})` }}
              >
                <span className={`whitespace-nowrap font-black leading-none tracking-tight tabular-nums text-textPrimary ${statValueSize(s.value_text, wide)}`}>
                  <CountUp text={s.value_text} />
                </span>
                <span className="line-clamp-2 text-sm font-semibold text-textSecondary">{s.label}</span>
              </div>
            );
          })}
        </Rise>
      )}
      {sn.favorite && (
        <Rise step={2} className={`${TILE} flex min-w-0 items-center gap-3 p-3.5`}>
          {favoriteAvatar ? (
            <Ringed url={favoriteAvatar} a={a} b={b} className="h-12 w-12" />
          ) : (
            <span
              aria-hidden
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-black uppercase"
              style={{ background: `linear-gradient(135deg, ${a}, ${b})`, color: STAGE }}
            >
              {sn.favorite.name.slice(0, 1)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em]" style={{ color: a }}>
              Most watched on StreamNook
            </p>
            <p className="truncate text-lg font-black text-textPrimary">{sn.favorite.name}</p>
          </div>
          <span className="shrink-0 text-sm font-bold tabular-nums text-textSecondary">{sn.favorite.hours_text}</span>
        </Rise>
      )}
      {sn.emotes.length > 0 && (
        <Rise step={3} className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-base font-extrabold text-textPrimary">Your emotes</p>
            {sn.emotes_text && <p className="truncate text-xs font-semibold text-textSecondary">{sn.emotes_text}</p>}
          </div>
          <ol className="flex items-stretch gap-2">
            {sn.emotes.map((e, i) => (
              <li
                key={e.id}
                className={`${TILE} flex min-w-0 flex-1 flex-col items-center justify-end gap-2 px-1.5 pb-2.5 pt-3`}
                style={i === 0 ? { background: `linear-gradient(180deg, ${mix(a, 30)}, ${mix(b, 10)})` } : undefined}
              >
                <EmoteImage key={e.image_url} emote={e} box={i === 0 ? 'h-12' : 'h-9'} />
                <span className="max-w-full truncate text-xs font-semibold tabular-nums text-textSecondary">{e.count_text}</span>
              </li>
            ))}
          </ol>
        </Rise>
      )}
      </div>
    </div>
  );
}

/** The year's haul, for collectors: how many badges and paints came out this
 *  year and are yours, your collector rank, the badges in a case, your rarest
 *  pull, and your name written in each new paint. */
function CollectionCard({ col, story, a, b }: { col: RecapCollection; story: RecapStory } & Colors) {
  const tw = col.twitch;
  const sv = col.seventv;
  return (
    <div data-recap-page="collection" className="flex flex-1 flex-col gap-3">
      <Rise step={0} className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <CardTitle kind="gem" a={a} b={b}>
            Your {story.year} haul
          </CardTitle>
        </div>
        {/* The rank's own emote ("EZ" for a big haul), not a laugh at it. */}
        <Decor emote={decorEmote(story, col.rank_emote || 'EZ')} className="h-[clamp(36px,11cqw,52px)]" turn={-8} step={1} />
      </Rise>
      <Rise step={1} className="flex items-end gap-3">
        <p
          className="bg-clip-text pb-[0.06em] text-[clamp(60px,20cqw,96px)] font-black leading-[0.86] tracking-[-0.045em] tabular-nums text-transparent"
          style={{ backgroundImage: `linear-gradient(100deg, #ffffff 18%, ${a} 62%, ${b})` }}
        >
          <CountUp text={col.haul_text} />
        </p>
        <div className="mb-1 flex min-w-0 flex-col gap-1">
          <p className="text-[clamp(14px,4.2cqw,17px)] font-bold leading-snug text-textSecondary">{col.haul_label}</p>
          <p
            className="bg-clip-text text-[clamp(18px,5.8cqw,26px)] font-black uppercase leading-none tracking-tight text-transparent"
            style={{ backgroundImage: `linear-gradient(90deg, ${a}, ${b})` }}
          >
            {col.rank}
          </p>
        </div>
      </Rise>
      <div className="flex flex-1 flex-col justify-center gap-2.5">
        {col.standing && (
          <Rise step={2}>
            <div
              data-recap-standing=""
              className="glaze-inset flex min-w-0 items-center gap-3.5 rounded-3xl px-4 py-3"
              style={{ background: `linear-gradient(110deg, ${mix(a, 42)}, ${mix(b, 22)} 70%, ${mix(b, 8)})` }}
            >
              <p
                className="shrink-0 bg-clip-text text-[clamp(34px,11cqw,52px)] font-black leading-none tracking-tight tabular-nums text-transparent"
                style={{ backgroundImage: `linear-gradient(180deg, #ffffff 30%, ${mix(a, 100, '#ffffff')})` }}
              >
                {col.standing.place_text}
              </p>
              <div className="min-w-0 flex-1">
                <p className="text-balance text-[clamp(15px,4.4cqw,18px)] font-black leading-tight text-textPrimary">{col.standing.line}</p>
                <p className="mt-0.5 text-[11px] font-semibold leading-snug text-textSecondary">{col.standing.note}</p>
              </div>
            </div>
          </Rise>
        )}
        {tw && (
          <Rise step={2} className={`${TILE} flex min-w-0 flex-col gap-2 p-3`}>
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-textSecondary">
                <span aria-hidden className="shrink-0" style={{ color: TWITCH_PURPLE }}>
                  <TwitchGlyph size={15} />
                </span>
                <span>
                  <span className="font-black tabular-nums text-textPrimary">{tw.count_text}</span> {tw.label}
                </span>
              </p>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-textSecondary">{tw.total_text}</span>
            </div>
            <ol className="grid grid-cols-6 gap-1.5" aria-label={tw.label}>
              {/* One row when 7TV has its own section under it, two alone. */}
              {tw.badges.slice(0, sv ? 6 : 12).map((badge, i) => (
                <Tooltip key={badge.id} content={badge.name}>
                  <motion.li
                    className="glaze-inset flex aspect-square min-w-0 items-center justify-center rounded-xl bg-white/[0.06] p-[18%]"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 16, delay: 0.3 + i * 0.03 }}
                  >
                    <img src={badge.image_url} alt={badge.name} draggable={false} loading="lazy" className="h-full w-full object-contain" />
                  </motion.li>
                </Tooltip>
              ))}
            </ol>
            {tw.rarest && (
              // The rarest pull is a foil card: a foil edge, the sheen across it.
              <div className="relative rounded-2xl p-[1.5px]" style={{ background: foil(a, b) }}>
              <div
                className="relative flex min-w-0 items-center gap-3 overflow-hidden rounded-[14.5px] p-2.5"
                style={{ background: `linear-gradient(120deg, ${mix(a, 30, STAGE)}, ${mix(b, 12, STAGE)})` }}
              >
                <Sheen delay={0.9} />
                <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl p-1.5" style={{ background: STAGE }}>
                  <img src={tw.rarest.badge.image_url} alt="" aria-hidden draggable={false} className="h-full w-full object-contain" />
                </span>
                <div className="relative min-w-0 flex-1">
                  <Micro className="block font-bold" style={{ color: a }}>
                    Rarest pull
                  </Micro>
                  <p className="truncate text-base font-black leading-tight text-textPrimary">{tw.rarest.badge.name}</p>
                  <p className="truncate text-xs font-semibold text-textSecondary">{tw.rarest.line}</p>
                </div>
              </div>
              </div>
            )}
          </Rise>
        )}
        {sv && (
          <Rise step={3} className={`${TILE} flex min-w-0 flex-col gap-2 p-3`}>
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <p className="text-[13px] font-semibold text-textSecondary">
                <span className="font-black tabular-nums text-textPrimary">{sv.count_text}</span> {sv.label}
              </p>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-textSecondary">{sv.split_text}</span>
            </div>
            {sv.paints.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="New paints">
                {sv.paints.map((paint) => (
                  <li key={paint.id} className="max-w-full truncate rounded-full px-2.5 py-1" style={{ background: 'rgba(0,0,0,0.42)' }}>
                    <span className="text-[13px] font-black leading-tight" style={computePaintStyle(paint, '#ffffff', 'all')}>
                      {paint.name || story.name}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {sv.badges.length > 0 && (
              <div className="flex min-w-0 items-center gap-2 overflow-hidden">
                {sv.badges.map((badge) => (
                  <Tooltip key={badge.id} content={badge.name}>
                    <img src={badge.image_url} alt={badge.name} draggable={false} loading="lazy" className="h-8 w-8 shrink-0 object-contain" />
                  </Tooltip>
                ))}
              </div>
            )}
            <p className="text-xs font-semibold text-textSecondary">{sv.total_text}</p>
          </Rise>
        )}
        {(col.accolades || col.supporter) && (
          <Rise step={4} className="flex min-w-0 flex-col gap-1.5 px-1">
            {[col.accolades, col.supporter].map(
              (s) =>
                s && (
                  <div key={s.key} className="flex min-w-0 items-center gap-2.5">
                    <StreamNookMark size={22} />
                    <p className="min-w-0 truncate text-sm font-semibold text-textSecondary">
                      <span className="font-black tabular-nums text-textPrimary">{s.value_text}</span> {s.label}
                    </p>
                  </div>
                ),
            )}
          </Rise>
        )}
      </div>
      {!col.standing && (
        <Rise step={5}>
          <p className="text-center text-sm font-bold italic text-textSecondary">{col.rank_line}</p>
        </Rise>
      )}
    </div>
  );
}

/** Your meme fluency: how many of chat's top 7TV emotes you have sent, the
 *  verdict on that, the wall of them with yours lit, and what chat picked up
 *  this week. */
function MemesCard({ memes, a, b }: { memes: RecapMemes } & Colors) {
  return (
    <div data-streamnook-page="memes" className="flex flex-1 flex-col gap-4">
      <Rise step={0} className="flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-3 text-[clamp(24px,7.4cqw,34px)] font-black leading-[1.05] tracking-tight text-textPrimary">
          <StreamNookMark size="1.05em" />
          <span className="min-w-0">Meme fluency</span>
        </h2>
        <AllTime a={a} b={b} />
      </Rise>
      <Rise step={1} className="flex items-end gap-3">
        <p
          className="bg-clip-text pb-[0.06em] text-[clamp(72px,24cqw,120px)] font-black leading-[0.86] tracking-[-0.045em] tabular-nums text-transparent"
          style={{ backgroundImage: `linear-gradient(100deg, #ffffff 18%, ${a} 62%, ${b})` }}
        >
          <CountUp text={memes.known_text} />
        </p>
        <div className="mb-1.5 flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-balance text-[clamp(14px,4.2cqw,17px)] font-bold leading-snug text-textSecondary">{memes.known_label}</p>
          <p
            className="bg-clip-text text-[clamp(20px,6.4cqw,28px)] font-black uppercase leading-none tracking-tight text-transparent"
            style={{ backgroundImage: `linear-gradient(90deg, ${a}, ${b})` }}
          >
            {memes.verdict}
          </p>
        </div>
        <Decor emote={memes.verdict_emote} className="mb-1 h-[clamp(52px,17cqw,76px)]" turn={6} step={2} />
      </Rise>
      <Rise step={2} className="flex flex-col gap-2">
        <Micro className="text-textSecondary">Chat's top emotes on 7TV</Micro>
        <ol className="grid grid-cols-6 gap-1.5" aria-label="Chat's top emotes, the ones you sent first">
          {memes.wall.map((m, i) => {
            const lit = m.count_text !== null;
            return (
              <Tooltip key={m.id} content={lit ? `${m.text}, ${m.count_text}` : m.text}>
                <motion.li
                  data-recap-meme={lit ? 'lit' : 'dim'}
                  className={`flex aspect-square min-w-0 items-center justify-center rounded-xl p-1 ${lit ? 'glaze-inset' : ''}`}
                  style={{
                    background: lit ? `linear-gradient(150deg, ${mix(i % 2 ? b : a, 38)}, ${mix(i % 2 ? a : b, 14)})` : 'rgba(255,255,255,0.03)',
                  }}
                  initial={{ opacity: 0, scale: lit ? 0.6 : 1 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={lit ? { type: 'spring', stiffness: 360, damping: 15, delay: 0.25 + i * 0.02 } : { duration: 0.3, delay: 0.2 }}
                >
                  <WallEmote key={m.image_url} meme={m} lit={lit} />
                </motion.li>
              </Tooltip>
            );
          })}
        </ol>
        {memes.go_to && (
          <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-textSecondary">
            <span className="shrink-0">Your go-to:</span>
            <img src={memes.go_to.image_url} alt="" aria-hidden draggable={false} className="h-6 w-auto shrink-0 object-contain" />
            <span className="truncate">
              <span className="font-black text-textPrimary">{memes.go_to.text}</span>, {memes.go_to.count_text}
            </span>
          </p>
        )}
      </Rise>
      {memes.trending.length > 0 && (
        <Rise step={3} className={`${TILE} flex min-w-0 flex-col gap-2 px-3.5 py-3`}>
          <Micro className="font-bold" style={{ color: a }}>
            Trending this week
          </Micro>
          <div className="flex min-w-0 items-center justify-between gap-2 overflow-hidden">
            {memes.trending.slice(0, 7).map((e) => (
              <Tooltip key={e.id} content={e.text}>
                <span className="flex h-9 w-9 min-w-0 shrink items-center justify-center">
                  <WallEmote key={e.image_url} meme={e} lit />
                </span>
              </Tooltip>
            ))}
          </div>
        </Rise>
      )}
      <Rise step={4} className="mt-auto">
        <p className="text-center text-sm font-bold italic text-textSecondary">{memes.verdict_line}</p>
      </Rise>
    </div>
  );
}

/** One emote of the meme wall: lit and moving when you sent it, a faint grey
 *  still when not. A picture that fails tries its still frame, and only when
 *  both fail does its name stand in. */
function WallEmote({ meme, lit }: { meme: RecapMeme; lit: boolean }) {
  const [tries, setTries] = useState(0);
  const src = tries === 0 ? meme.image_url : meme.still_url;
  const failed = tries > 1 || (tries === 1 && meme.still_url === meme.image_url);
  if (failed) {
    return (
      <span className={`max-w-full truncate text-[10px] font-bold ${lit ? 'text-textPrimary' : 'text-textSecondary opacity-60'}`}>{meme.text}</span>
    );
  }
  return (
    <img
      key={src}
      src={src}
      alt={meme.text}
      draggable={false}
      className="h-full w-full object-contain"
      style={lit ? undefined : { filter: 'grayscale(1)', opacity: 0.28 }}
      onError={() => setTries((n) => n + 1)}
    />
  );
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
        {/* The veil: the column's full width, under the orbit's lower half,
            soft at its top and bottom. */}
        <span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[6%] h-[100%] w-[100cqw] -translate-x-1/2"
          style={{
            maskImage: 'linear-gradient(180deg, transparent, black 22%, black 74%, transparent)',
            WebkitMaskImage: 'linear-gradient(180deg, transparent, black 22%, black 74%, transparent)',
          }}
        >
          <Veil a={a} b={b} />
          <Grain />
        </span>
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
        <Micro className="mt-1 max-w-full truncate text-textSecondary">
          @{story.login} · {story.year}
        </Micro>
      </Rise>
      <Rise step={3} className="mt-auto flex flex-col items-center pt-4 text-center">
        <Hero
          text={card.hours_text}
          a={a}
          b={b}
          size={splitLead(card.hours_text).lead.length > 5 ? 'text-[clamp(60px,20cqw,112px)]' : 'text-[clamp(76px,27cqw,136px)]'}
        />
        {card.days_text && <p className="mt-1.5 text-base text-textSecondary">{card.days_text}</p>}
      </Rise>
      {hint && (
        <Micro size={10} className="mt-4 text-center text-textSecondary opacity-80">
          {hint}
        </Micro>
      )}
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
          <span className="relative aspect-square w-[46%]">
            {/* The spotlight's pool: a halftone halo, densest at the ring. */}
            <Halftone
              cols={30}
              rows={30}
              color={a}
              max={0.42}
              opacity={0.75}
              className="absolute left-1/2 top-1/2 h-[178%] w-[178%] -translate-x-1/2 -translate-y-1/2"
              // Lit from above: full over the ring's top half, gone before
              // the name under it.
              weight={(x, y) => {
                const d = Math.hypot(x - 0.5, y - 0.5) * 2;
                const ring = d < 0.58 ? 0 : 1.15 - (d - 0.58) * 2.6;
                return ring * Math.min(1, Math.max(0, (0.78 - y) * 3.2));
              }}
            />
            <FoilRinged url={top.avatar_url} a={a} b={b} className="absolute inset-0" />
          </span>
          <div className="flex max-w-full flex-col items-center text-center">
            <Micro className="font-bold" style={{ color: b }}>
              Number one
            </Micro>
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
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="truncate text-sm font-bold text-textPrimary">{c.name}</p>
                  {c.line && (
                    <Micro size={10} className="truncate text-textSecondary">
                      {c.line}
                    </Micro>
                  )}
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
        {/* The hand is dealt over a halftone floor that thins upward and to
            the sides. */}
        <Halftone
          cols={36}
          rows={20}
          color={b}
          max={0.44}
          opacity={0.55}
          className="absolute left-1/2 top-[38%] h-[62%] w-[100cqw] -translate-x-1/2"
          // A floor line under the hand: densest just under the covers'
          // feet, gone by the box's foot (the name sits below it).
          weight={(x, y) => (1 - Math.abs(y - 0.62) * 3.4) * (1.15 - Math.abs(x - 0.5) * 1.5)}
        />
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
                <Micro className="font-bold" style={{ color: b }}>
                  {String(i + 2).padStart(2, '0')}
                </Micro>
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
        {/* Five digits and up step down a size so the count never runs past
            the column (on dev, "14,208" is cut off at the right edge). */}
        <Hero
          text={card.messages_text}
          a={a}
          b={b}
          size={splitLead(card.messages_text).lead.length > 5 ? 'text-[clamp(64px,21cqw,112px)]' : 'text-[clamp(84px,30cqw,150px)]'}
          align="start"
        />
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
                className={`${TILE} relative flex min-w-0 flex-1 flex-col items-center justify-end gap-2 overflow-hidden px-1.5 pb-2.5 pt-3`}
                style={i === 0 ? { background: `linear-gradient(180deg, ${mix(a, 30)}, ${mix(b, 10)})` } : undefined}
              >
                <span className="relative flex flex-col items-center gap-2">
                  <EmoteImage key={e.image_url} emote={e} box={i === 0 ? 'h-14' : 'h-10'} />
                  <Micro size={10} className="max-w-full truncate text-textSecondary">
                    {e.count_text}
                  </Micro>
                </span>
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
                    className={`whitespace-nowrap font-black leading-none tracking-tight tabular-nums text-textPrimary ${communityValueSize(s.value_text, wide, roomy)}`}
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
      {/* Every year as a stack of halftone dots (grainrad), this one lit in
          the page's colors from its foot up. */}
      <ol className="flex min-h-[220px] flex-1 items-stretch justify-center gap-3 pt-2">
        {card.bars.map((bar, i) => {
          const now = bar.year === story.year;
          const ROWS = 16;
          const lit = Math.max(1, Math.round(Math.min(1, bar.fraction) * ROWS));
          const { lead, rest } = splitLead(bar.hours_text);
          return (
            <li key={bar.year} className="flex min-w-0 max-w-[104px] flex-1 flex-col items-center gap-2">
              <motion.div
                className="relative w-full flex-1 pt-[clamp(48px,15cqw,64px)]"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: EASE, delay: 0.15 + i * 0.08 }}
              >
                <div className="relative h-full w-full">
                  <svg aria-hidden viewBox={`0 0 3 ${ROWS}`} preserveAspectRatio="xMidYMax meet" className="absolute inset-0 h-full w-full">
                    {Array.from({ length: lit }, (_, k) =>
                      [0, 1, 2].map((c) => {
                        const t = k / Math.max(1, ROWS - 1);
                        return (
                          <circle
                            key={`${k}-${c}`}
                            cx={c + 0.5}
                            cy={ROWS - k - 0.5}
                            r={now ? 0.44 : 0.3}
                            fill={now ? `color-mix(in srgb, ${b} ${Math.round(t * 100)}%, ${a})` : 'rgba(255,255,255,0.34)'}
                          />
                        );
                      }),
                    )}
                  </svg>
                  {/* The hours ride the top of their stack. */}
                  <span
                    className="absolute inset-x-0 flex flex-col items-center leading-none"
                    style={{ bottom: `calc(${(lit / ROWS) * 100}% + 8px)` }}
                  >
                    <span className={`font-black tabular-nums tracking-tight ${now ? 'text-[clamp(22px,7cqw,32px)] text-textPrimary' : 'text-lg text-textSecondary'}`}>
                      {lead}
                    </span>
                    {rest && (
                      <Micro size={9.5} className="mt-1 truncate text-textSecondary">
                        {rest}
                      </Micro>
                    )}
                  </span>
                </div>
              </motion.div>
              <Micro size={13} className={`font-bold ${now ? 'text-textPrimary' : 'text-textSecondary'}`}>
                {bar.year}
              </Micro>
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
