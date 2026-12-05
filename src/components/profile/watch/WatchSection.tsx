// Host-agnostic "How you watch" section renderer. Synced to
// streamnook.app/src/overlay/watch/WatchSection.tsx. Reads only the WatchAnswer
// contract and uses only React, ProviderIcon, lucide-react, and CSS tokens.

import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CalendarDays, Clock, Flame, Lock, Moon, Sprout, TrendingUp, Tv } from 'lucide-react';
import { ProviderIcon } from '../../overlay/ProviderIcon';
import type { ProviderId } from '../../../types/providers';
import {
  isOwnerView,
  type PublicWatchView,
  type WatchAnswer,
  type WatchChannelRow,
  type WatchLongest,
  type WatchPersona,
  type WatchPlatform,
  type WatchRhythm,
  type WatchStatsView,
} from './watchStatsView';
import './WatchSection.css';

export type WatchSkin = 'app' | 'mobile' | 'site';

export interface WatchHeroProps {
  /** Total lifetime hours (tracked + Twitch Recap), unifying the profile hero. */
  totalHours: number;
  /** Optional roast line shown beneath the hero hours figure. */
  roast?: string | null;
  /** Optional click handler to cycle to another roast line. */
  onRerollRoast?: () => void;
}

export interface WatchSectionProps {
  answer: WatchAnswer;
  mode: 'owner' | 'public';
  /** Member display name for public titles ("How <name> watches"). */
  name?: string;
  skin?: WatchSkin;
  /** Drops grain tile and hover sheen (Performance mode / Battery saver). */
  cheap?: boolean;
  /** 'full' (default) renders title + subline; 'lockLineOnly' drops the section title (used inside WatchSheet). */
  head?: 'full' | 'lockLineOnly';
  /** Whether hours are public on the member's profile (controls the owner lock line). */
  hoursPublic?: boolean;
  /** When supplied (desktop own Overview), unifies the profile's Hours Watched hero into the top card. */
  hero?: WatchHeroProps;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;
const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const DAY_SHORT = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

const PLATFORM_META: Record<WatchPlatform, { name: string; color: string }> = {
  twitch: { name: 'Twitch', color: '#9146FF' },
  kick: { name: 'Kick', color: '#53FC18' },
  youtube: { name: 'YouTube', color: '#FF0033' },
  tiktok: { name: 'TikTok', color: '#25F4EE' },
};

const PERSONA_COPY: Record<WatchPersona, { name: string; owner: string; pub: string; partIndex: 0 | 1 | 2 | 3; partLabel: string }> = {
  early_bird: {
    name: 'Early bird',
    owner: 'You are up before the rest of chat.',
    pub: 'Up before the rest of chat.',
    partIndex: 0,
    partLabel: 'Morning',
  },
  afternoon: {
    name: 'Afternoon regular',
    owner: 'Your streams keep pace with the afternoon.',
    pub: 'Streams keep pace with the afternoon.',
    partIndex: 1,
    partLabel: 'Afternoon',
  },
  prime_time: {
    name: 'Prime-timer',
    owner: 'You show up right when chat wakes up.',
    pub: 'Shows up right when chat wakes up.',
    partIndex: 2,
    partLabel: 'Evening',
  },
  night_owl: {
    name: 'Night owl',
    owner: 'Your bedtime is more of a suggestion.',
    pub: 'Bedtime is more of a suggestion here.',
    partIndex: 3,
    partLabel: 'Late night',
  },
};

const tint = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;
const ink = (pct: number) => `color-mix(in srgb, var(--sn-watch-t1) ${pct}%, transparent)`;
const pad2 = (n: number) => String(n).padStart(2, '0');

function formatCount(n: number): string {
  if (n > 9_999_999) {
    return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  }
  return n.toLocaleString('en-US');
}

function formatDay(iso: string, refYear?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const mon = MONTHS_SHORT[Number(m[2]) - 1] ?? m[2];
  const day = Number(m[3]);
  return refYear && m[1] !== refYear ? `${mon} ${day}, ${m[1]}` : `${mon} ${day}`;
}

function formatYearMonth(ym: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  return `${MONTHS_SHORT[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

function monthNames(todayIso: string): { cur: string; prev: string } {
  const m = /^(\d{4})-(\d{2})/.exec(todayIso);
  if (!m) return { cur: 'This month', prev: 'Last month' };
  const idx = Number(m[2]) - 1;
  return {
    cur: MONTHS_FULL[idx] ?? 'This month',
    prev: MONTHS_FULL[(idx + 11) % 12] ?? 'Last month',
  };
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} m`;
}

function hueFor(login: string): number {
  let h = 217;
  for (let i = 0; i < login.length; i++) h = (h * 31 + login.charCodeAt(i)) % 360;
  return h;
}

function possessive(name: string): string {
  return name.endsWith('s') || name.endsWith('S') ? `${name}'` : `${name}'s`;
}

// ---- shared primitives ------------------------------------------------------

function Mono({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      style={{
        fontFamily: 'var(--sn-watch-mono)',
        fontSize: 10.5,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        color: 'var(--sn-watch-t3)',
        ...style,
      }}
    >
      {children}
    </span>
  );
}

function Card({ skin, children, style }: { skin: WatchSkin; children: ReactNode; style?: CSSProperties }) {
  const cls = skin === 'site' ? 'sn-watch-card' : 'chrome-glaze sn-watch-card';
  return (
    <div className={cls} style={style}>
      {children}
    </div>
  );
}

function Head({ mark, title, fact, lock }: { mark: ReactNode; title: string; fact?: string; lock?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
      <span style={{ display: 'inline-flex', marginTop: 2 }}>{mark}</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 15,
            fontWeight: 650,
            color: 'var(--sn-watch-t1)',
            lineHeight: 1.15,
          }}
        >
          {title}
          {lock && <Lock size={12} strokeWidth={2.4} color="var(--sn-watch-t3)" aria-label="Only you see this" />}
        </span>
        {fact && <Mono>{fact}</Mono>}
      </div>
    </div>
  );
}

function FillRow({
  skin,
  lead,
  label,
  value,
  frac,
  color,
  height = 36,
}: {
  skin: WatchSkin;
  lead?: ReactNode;
  label: string;
  value: string;
  frac: number;
  color: string;
  height?: number;
}) {
  const cls = skin === 'site' ? 'sn-watch-inset' : 'glaze-inset glaze-chip sn-watch-inset';
  const clamped = Math.max(Math.min(frac, 1), 0.02);
  return (
    <div className={cls} style={{ height }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          width: `${clamped * 100}%`,
          background: `linear-gradient(90deg, ${tint(color, 14)}, ${tint(color, 34)})`,
        }}
      />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, height: '100%', padding: '0 12px' }}>
        {lead}
        <span className="sn-watch-ellipsis" style={{ fontSize: 13, fontWeight: 600, color: 'var(--sn-watch-t1)' }}>
          {label}
        </span>
        <span
          style={{
            marginLeft: 'auto',
            fontFamily: 'var(--sn-watch-mono)',
            fontSize: 12,
            color: 'var(--sn-watch-t1)',
            whiteSpace: 'nowrap',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

function Spec({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontFamily: 'var(--sn-watch-mono)', fontSize: 12 }}>
      <span style={{ color: 'var(--sn-watch-t2)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{k}</span>
      <span style={{ flex: 1, borderBottom: `1px dotted ${ink(22)}`, transform: 'translateY(-3px)' }} />
      <span style={{ color: 'var(--sn-watch-t1)', fontVariantNumeric: 'tabular-nums' }}>{v}</span>
    </div>
  );
}

function Face({ channel, size }: { channel: WatchChannelRow; size: number }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (channel.avatar && failedUrl !== channel.avatar) {
    return (
      <img
        src={channel.avatar}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailedUrl(channel.avatar ?? null)}
        style={{ width: size, height: size, borderRadius: 999, flex: '0 0 auto', objectFit: 'cover' }}
        draggable={false}
      />
    );
  }
  const hue = hueFor(channel.login);
  const letter = (channel.name || channel.login || '?').slice(0, 1).toUpperCase();
  return (
    <span
      className="glaze-inset"
      data-letter-face="true"
      style={{
        width: size,
        height: size,
        borderRadius: 999,
        flex: '0 0 auto',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: Math.round(size * 0.4),
        fontWeight: 800,
        color: '#ffffff',
        background: `linear-gradient(140deg, hsl(${hue} 70% 54%), hsl(${(hue + 35) % 360} 70% 34%))`,
      }}
    >
      {letter}
    </span>
  );
}

// ---- SVG visualizations (no live feGaussianBlur filters, unique ids) -------

function smoothPath(pts: [number, number][]): string {
  if (!pts.length) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[Math.max(i - 1, 0)];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const [x3, y3] = pts[Math.min(i + 2, pts.length - 1)];
    d += ` C${(x1 + (x2 - x0) / 6).toFixed(1)},${(y1 + (y2 - y0) / 6).toFixed(1)} ${(x2 - (x3 - x1) / 6).toFixed(1)},${(y2 - (y3 - y1) / 6).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return d;
}

function Veil({
  curve,
  platforms,
  w,
  h,
  cheap,
}: {
  curve: number[];
  platforms?: PublicWatchView['platforms'];
  w: number;
  h: number;
  cheap: boolean;
}) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `snv-g-${rawId}`;
  const fillId = `snv-f-${rawId}`;
  const mixId = `snv-m-${rawId}`;

  const day = [...curve.slice(6), ...curve.slice(0, 6)];
  const layer = (k: number) =>
    day.map((v, i): [number, number] => [
      (i / 23) * w,
      h * 0.86 - (v / 100) * h * 0.62 + Math.sin(i * 0.7 + k) * k * 3.5 - k * 2,
    ]);
  const main = layer(0);

  let seed = curve.reduce((a, b, i) => (a + b * (i + 3)) % 233280, 17);
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280), seed / 233280);
  const dots = Array.from({ length: cheap ? 48 : 110 }, () => {
    const t = rand() * 23;
    const i = Math.floor(t);
    const f = t - i;
    const y = main[i][1] * (1 - f) + main[Math.min(i + 1, 23)][1] * f;
    return { x: (t / 23) * w, y: y + (rand() - 0.35) * 40, r: 0.6 + rand() * 1.2, o: 0.22 + rand() * 0.65 };
  });

  const stops = (platforms ?? []).reduce<{ at: number; color: string }[]>((acc, p) => {
    const start = acc.length ? acc[acc.length - 1].at : 0;
    const color = PLATFORM_META[p.key]?.color ?? '#9146FF';
    return [...acc, { at: start + p.share / 2, color }, { at: start + p.share, color }];
  }, []);

  const mainD = smoothPath(main);
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block' }}>
      <defs>
        <linearGradient id={gradId} x1="0" x2="1">
          <stop offset="0" stopColor="var(--sn-watch-cyan)" />
          <stop offset="0.45" stopColor="#9146FF" />
          <stop offset="0.7" stopColor="var(--sn-watch-pink)" />
          <stop offset="1" stopColor="var(--sn-watch-yellow)" />
        </linearGradient>
        <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#9146FF" stopOpacity="0.34" />
          <stop offset="1" stopColor="#9146FF" stopOpacity="0" />
        </linearGradient>
        {stops.length > 0 && (
          <linearGradient id={mixId} x1="0" x2="1">
            {stops.map((s, i) => (
              <stop key={i} offset={`${s.at}%`} stopColor={s.color} />
            ))}
          </linearGradient>
        )}
      </defs>
      <path d={`${mainD} L${w},${h} L0,${h} Z`} fill={`url(#${fillId})`} />
      {/* Static translucent halo layers instead of expensive SVG blur filters. */}
      <path d={mainD} fill="none" stroke={`url(#${gradId})`} strokeWidth="34" opacity="0.14" strokeLinecap="round" />
      <path d={mainD} fill="none" stroke={`url(#${gradId})`} strokeWidth="14" opacity="0.26" strokeLinecap="round" />
      {[2, 1].map((k) => (
        <path key={k} d={smoothPath(layer(k))} fill="none" stroke={`url(#${gradId})`} strokeWidth="1" opacity={0.18 + 0.08 * (2 - k)} />
      ))}
      <path d={mainD} fill="none" stroke={`url(#${gradId})`} strokeWidth="2.2" opacity="0.95" />
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="#ffffff" opacity={d.o} />
      ))}
      {stops.length > 0 && <rect x="0" y={h - 3} width={w} height="3" fill={`url(#${mixId})`} opacity="0.9" />}
    </svg>
  );
}

function ArtBand({ h, cheap, children }: { h: number; cheap: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    if (cheap || e.pointerType !== 'mouse' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dx = ((e.clientX - r.left) / r.width - 0.5) * 40;
    const dy = ((e.clientY - r.top) / r.height - 0.5) * 40;
    ref.current.style.setProperty('--sn-sx', `${dx.toFixed(1)}%`);
    ref.current.style.setProperty('--sn-sy', `${dy.toFixed(1)}%`);
  };
  return (
    <div ref={ref} onPointerMove={move} className="glaze-inset sn-watch-band" style={{ height: h }}>
      {children}
      {!cheap && <div aria-hidden="true" className="sn-watch-grain" />}
      {!cheap && <div aria-hidden="true" className="sn-watch-band-sheen" />}
    </div>
  );
}

function RhythmDial({ rhythm, size }: { rhythm: WatchRhythm; size: number }) {
  const c = size / 2;
  const dots: { x: number; y: number; r: number; on: boolean }[] = [];
  rhythm.curve.forEach((v, h) => {
    const ang = ((h * 15 - 90) * Math.PI) / 180;
    for (let k = 0; k < 8; k++) {
      const rr = c * 0.3 + k * (c * 0.085);
      const lit = k < Math.round((v / 100) * 8);
      dots.push({
        x: c + rr * Math.cos(ang),
        y: c + rr * Math.sin(ang),
        r: lit ? 2.6 - k * 0.12 : 1,
        on: lit && v >= 60,
      });
    }
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Watching by hour of the day" style={{ flex: '0 0 auto' }}>
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.on ? 'var(--sn-watch-blue)' : ink(30)} />
      ))}
      <Moon x={c - 9} y={c - 9} width={18} height={18} color="var(--sn-watch-yellow)" strokeWidth={2.2} />
      <text x={c} y={9} textAnchor="middle" fontFamily="var(--sn-watch-mono)" fontSize="9" fill="var(--sn-watch-t3)">00</text>
      <text x={size - 2} y={c + 3} textAnchor="end" fontFamily="var(--sn-watch-mono)" fontSize="9" fill="var(--sn-watch-t3)">06</text>
      <text x={c} y={size - 2} textAnchor="middle" fontFamily="var(--sn-watch-mono)" fontSize="9" fill="var(--sn-watch-t3)">12</text>
      <text x={2} y={c + 3} fontFamily="var(--sn-watch-mono)" fontSize="9" fill="var(--sn-watch-t3)">18</text>
    </svg>
  );
}

function WeekDots({ week, w }: { week: number[]; w: number }) {
  const rows = 9;
  const colW = w / 7;
  const max = Math.max(...week, 1);
  const topIdx = week.indexOf(Math.max(...week));
  return (
    <svg width="100%" height={rows * 12 + 18} viewBox={`0 0 ${w} ${rows * 12 + 18}`} role="img" aria-label="Watching by day of the week">
      {week.map((v, d) => {
        const lit = Math.round((v / max) * rows);
        const top = d === topIdx && v > 0;
        return Array.from({ length: rows }, (_, k) => (
          <circle
            key={`${d}-${k}`}
            cx={colW * d + colW / 2}
            cy={rows * 12 - k * 12}
            r={k < lit ? (top ? 4.4 : 3.6) : 1.1}
            fill={k < lit ? (top ? 'var(--sn-watch-orange)' : ink(42)) : ink(16)}
          />
        ));
      })}
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, d) => (
        <text
          key={d}
          x={colW * d + colW / 2}
          y={rows * 12 + 16}
          textAnchor="middle"
          fontFamily="var(--sn-watch-mono)"
          fontSize="10"
          fill={d === topIdx ? 'var(--sn-watch-orange)' : 'var(--sn-watch-t3)'}
        >
          {l}
        </text>
      ))}
    </svg>
  );
}

function StreakDots({ grid, currentDays, w }: { grid: number[]; currentDays: number; w: number }) {
  const cell = w / 16;
  const activeStart = Math.max(0, grid.length - currentDays);
  return (
    <svg width="100%" height={cell * 7} viewBox={`0 0 ${w} ${cell * 7}`} role="img" aria-label="Days with a stream, last sixteen weeks">
      {grid.map((level, i) => {
        const col = Math.floor(i / 7);
        const row = i % 7;
        const now = currentDays > 0 && i >= activeStart && level > 0;
        const frac = level / 3;
        return (
          <circle
            key={i}
            cx={col * cell + cell / 2}
            cy={row * cell + cell / 2}
            r={level === 0 ? 1 : 1.5 + frac * (cell * 0.3)}
            fill={now ? 'var(--sn-watch-orange)' : level === 0 ? ink(16) : tint('var(--sn-watch-orange)', 35 + frac * 45)}
          />
        );
      })}
    </svg>
  );
}

// ---- cards ------------------------------------------------------------------

function HoursCard({
  view,
  mode,
  name,
  skin,
  cheap,
  hero,
}: {
  view: PublicWatchView;
  mode: 'owner' | 'public';
  name?: string;
  skin: WatchSkin;
  cheap: boolean;
  hero?: WatchHeroProps;
}) {
  const mobile = skin === 'mobile';
  const bandH = mobile ? 120 : 150;
  const bandW = mobile ? 334 : skin === 'site' ? 1016 : 676;
  const tracked = view.hours.tracked;
  const displayHours = hero ? Math.max(hero.totalHours, tracked) : tracked;
  const recapDelta = hero ? Math.max(0, hero.totalHours - tracked) : 0;
  const refYear = view.since.slice(0, 4);
  const utcTag = view.utc ? ' · UTC' : '';
  const bandOwnerLabel = mode === 'owner' ? 'Your day, 06:00 to 06:00' : `${name ? `${possessive(name)} day` : 'Their day'}, 06:00 to 06:00`;

  const equivalents: Array<[string, string]> = [
    ['Days nonstop', formatCount(Math.floor(displayHours / 24))],
    ['Movies', formatCount(Math.floor(displayHours / 2))],
    ['Work weeks', formatCount(Math.floor(displayHours / 40))],
    ['Flights to Tokyo', formatCount(Math.floor(displayHours / 14))],
  ];

  const hasPlatforms = Boolean(view.platforms && view.platforms.length > 0);

  return (
    <Card skin={skin}>
      {view.rhythm?.curve && (
        <div style={{ marginBottom: 16 }}>
          <ArtBand h={bandH} cheap={cheap}>
            <Veil curve={view.rhythm.curve} platforms={view.platforms} w={bandW} h={bandH} cheap={cheap} />
            <div style={{ position: 'absolute', left: 12, top: 10, right: 12, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <Mono style={{ color: 'rgba(240,236,255,0.68)', fontSize: 9.5 }}>{bandOwnerLabel}</Mono>
              <Mono style={{ color: 'rgba(240,236,255,0.68)', fontSize: 9.5 }}>
                peak {pad2(view.rhythm.peak)}:00{utcTag}
              </Mono>
            </div>
          </ArtBand>
        </div>
      )}
      <div className="sn-watch-hours-body">
        <div className="sn-watch-hours-main" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={15} strokeWidth={2.3} color="var(--sn-watch-yellow)" />
            <span style={{ fontSize: 15, fontWeight: 650, color: 'var(--sn-watch-t1)' }}>
              {hero ? 'Hours watched' : 'Tracked hours'}
            </span>
          </div>
          {hero ? (
            <>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
                <span
                  style={{
                    fontSize: 44,
                    fontWeight: 800,
                    letterSpacing: '-0.03em',
                    color: 'var(--sn-watch-t1)',
                    lineHeight: 1,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {displayHours.toLocaleString('en-US')}
                </span>
                <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--sn-watch-t3)' }}>hrs</span>
              </div>
              <Mono style={{ color: 'var(--sn-watch-t2)', marginTop: 2 }}>
                {tracked.toLocaleString('en-US')} tracked since {formatDay(view.since, refYear)}
                {recapDelta > 0 ? ` · ${recapDelta.toLocaleString('en-US')} from Twitch Recap` : utcTag}
              </Mono>
              {hero.roast && (
                hero.onRerollRoast ? (
                  <button
                    type="button"
                    onClick={hero.onRerollRoast}
                    className="group"
                    style={{
                      marginTop: 8,
                      padding: 0,
                      border: 0,
                      background: 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <span style={{ fontSize: 14, lineHeight: 1.45, color: 'var(--sn-watch-t2)' }}>{hero.roast}</span>
                    <Mono style={{ color: 'var(--sn-watch-t3)', fontSize: 10 }}>tap for another</Mono>
                  </button>
                ) : (
                  <span style={{ marginTop: 8, fontSize: 14, lineHeight: 1.45, color: 'var(--sn-watch-t2)' }}>
                    {hero.roast}
                  </span>
                )
              )}
            </>
          ) : (
            <>
              <Mono style={{ color: 'var(--sn-watch-t2)' }}>
                {tracked.toLocaleString('en-US')} h tracked since {formatDay(view.since, refYear)}
                {utcTag}
              </Mono>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
                {equivalents.map(([k, v]) => (
                  <Spec key={k} k={k} v={v} />
                ))}
              </div>
            </>
          )}
        </div>
        {(hasPlatforms || hero) && (
          <div className="sn-watch-hours-side">
            {hasPlatforms &&
              view.platforms!.map((p) => {
                const meta = PLATFORM_META[p.key];
                return (
                  <FillRow
                    key={p.key}
                    skin={skin}
                    lead={<ProviderIcon provider={p.key as ProviderId} size="16" />}
                    label={meta.name}
                    value={`${p.hours.toLocaleString('en-US')} h  ${String(p.share).padStart(2, ' ')}%`}
                    frac={p.share / 100}
                    color={meta.color}
                  />
                );
              })}
            {hero && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: hasPlatforms ? 8 : 0 }}>
                {equivalents.map(([k, v]) => (
                  <Spec key={k} k={k} v={v} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function RhythmCard({ view, mode, skin }: { view: PublicWatchView; mode: 'owner' | 'public'; skin: WatchSkin }) {
  const r = view.rhythm;
  if (!r) return null;
  const meta = PERSONA_COPY[r.persona] ?? PERSONA_COPY.night_owl;
  const utcTag = view.utc ? ' · utc' : '';
  const partLabels = ['Morning', 'Afternoon', 'Evening', 'Late night'] as const;
  const maxPart = Math.max(...r.parts, 1);

  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head
        mark={<Moon size={16} strokeWidth={2.3} color="var(--sn-watch-blue)" />}
        title={mode === 'owner' ? 'Your rhythm' : 'Rhythm'}
        fact={mode === 'owner' ? `every hour since ${formatDay(view.since).toLowerCase()}${utcTag}` : `parts of the day${utcTag}`}
        lock={mode === 'owner'}
      />
      {mode === 'owner' ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 16 }}>
          <RhythmDial rhythm={r} size={skin === 'mobile' ? 136 : 164} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span className="sn-watch-persona">{meta.name}</span>
            <Mono style={{ color: 'var(--sn-watch-t2)' }}>
              {r.parts[meta.partIndex]}% {meta.partLabel.toLowerCase()}
            </Mono>
            <Mono>busiest hour {pad2(r.peak)}:00{utcTag}</Mono>
            <span style={{ fontSize: 13, color: 'var(--sn-watch-t2)', marginTop: 6, lineHeight: 1.4 }}>{meta.owner}</span>
          </div>
        </div>
      ) : (
        <>
          <span className="sn-watch-persona">{meta.name}</span>
          <span style={{ fontSize: 13, color: 'var(--sn-watch-t2)', marginTop: 4 }}>{meta.pub}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto', paddingTop: 14 }}>
            {partLabels.map((label, i) => (
              <FillRow key={label} skin={skin} label={label} value={`${r.parts[i]}%`} frac={r.parts[i] / maxPart} color="var(--sn-watch-blue)" height={32} />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function WeekCard({ view, mode, skin }: { view: PublicWatchView; mode: 'owner' | 'public'; skin: WatchSkin }) {
  const week = view.week;
  if (!week) return null;
  const order = week.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v || a.i - b.i);
  const top = order[0];
  const second = order[1];
  const headline = mode === 'owner' ? `You watch most on ${DAY_FULL[top.i]}s` : `${DAY_FULL[top.i]} is stream day`;
  const refYear = view.since.slice(0, 4);

  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head mark={<CalendarDays size={16} strokeWidth={2.3} color="var(--sn-watch-orange)" />} title={mode === 'owner' ? 'Your week' : 'Week'} fact="share of watching by day" />
      <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1.1 }}>{headline}</span>
      <Mono style={{ marginTop: 4, color: 'var(--sn-watch-t2)' }}>
        {DAY_SHORT[top.i]} {top.v}% · {DAY_SHORT[second.i]} {second.v}%
      </Mono>
      <div style={{ marginTop: 'auto', paddingTop: 12 }}>
        <WeekDots week={week} w={skin === 'mobile' ? 340 : 320} />
      </div>
      {mode === 'public' && view.longest && (
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Flame size={14} strokeWidth={2.3} color="var(--sn-watch-orange)" />
          <div style={{ flex: 1 }}>
            <Spec k="Longest streak" v={`${view.longest.days} days`} />
            <Mono style={{ display: 'block', marginTop: 2 }}>
              {formatDay(view.longest.from, refYear)} to {formatDay(view.longest.to, refYear)}
            </Mono>
          </div>
        </div>
      )}
    </Card>
  );
}

function LongestOnlyCard({ longest, since, skin }: { longest: WatchLongest; since: string; skin: WatchSkin }) {
  const refYear = since.slice(0, 4);
  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head mark={<Flame size={16} strokeWidth={2.3} color="var(--sn-watch-orange)" />} title="Longest streak" fact="days in a row with a stream" />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--sn-watch-t1)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
          {longest.days}
        </span>
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--sn-watch-t3)' }}>{longest.days === 1 ? 'day' : 'days'}</span>
      </div>
      <Mono style={{ marginTop: 6 }}>
        {formatDay(longest.from, refYear)} to {formatDay(longest.to, refYear)}
      </Mono>
    </Card>
  );
}

function ChannelsCard({ view, mode, skin }: { view: PublicWatchView; mode: 'owner' | 'public'; skin: WatchSkin }) {
  const channels = view.channels;
  if (!channels?.length) return null;
  const [top, ...rest] = channels;
  const maxHours = Math.max(top.hours, 1);
  const count = view.channelCount;
  const fact =
    mode === 'owner'
      ? `${(count ?? channels.length).toLocaleString('en-US')} channels on Twitch`
      : count
        ? `top ${channels.length} of ${count.toLocaleString('en-US')} on Twitch`
        : `top ${channels.length} on Twitch`;

  return (
    <Card skin={skin}>
      <Head mark={<Tv size={16} strokeWidth={2.3} color="var(--sn-watch-purple)" />} title={mode === 'owner' ? 'Your channels' : 'Channels'} fact={fact} />
      <div className="sn-watch-channels-body" data-public={mode === 'public' ? 'true' : undefined}>
        <div className="sn-watch-channel-top">
          <span
            style={{
              position: 'relative',
              width: 72,
              height: 72,
              borderRadius: 999,
              flex: '0 0 auto',
              padding: 3,
              background: 'conic-gradient(from 200deg, #ff6bd6, #6bd5ff, #c9ff6b, #ffd86b, #ff6bd6)',
            }}
          >
            <span style={{ display: 'block', borderRadius: 999, padding: 2, background: '#141418' }}>
              <Face channel={top} size={62} />
            </span>
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            <Mono>#1 by hours</Mono>
            <span className="sn-watch-ellipsis" style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1.05 }}>
              {top.name}
            </span>
            <Mono style={{ color: 'var(--sn-watch-t2)' }}>
              {top.hours.toLocaleString('en-US')} h · {top.share}% of {mode === 'owner' ? 'your' : 'their'} hours
            </Mono>
          </div>
        </div>
        {rest.length > 0 && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            {rest.map((c, i) => (
              <FillRow
                key={c.login || c.name}
                skin={skin}
                lead={<Face channel={c} size={22} />}
                label={`${i + 2}  ${c.name}`}
                value={`${c.hours.toLocaleString('en-US')} h`}
                frac={c.hours / maxHours}
                color="var(--sn-watch-pink)"
              />
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function StreakCard({ view, skin }: { view: WatchStatsView; skin: WatchSkin }) {
  const longest = view.longest;
  const current = view.current;
  const refYear = view.today.slice(0, 4);
  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head mark={<Flame size={16} strokeWidth={2.3} color="var(--sn-watch-orange)" />} title="Streaks" fact="days in a row with a stream" lock />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--sn-watch-t1)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
          {longest ? longest.days : 0}
        </span>
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--sn-watch-t3)' }}>{longest?.days === 1 ? 'day' : 'days'}</span>
      </div>
      <Mono style={{ marginTop: 4 }}>
        {longest ? `longest · ${formatDay(longest.from, refYear).toLowerCase()} to ${formatDay(longest.to, refYear).toLowerCase()}` : 'no streak yet'}
      </Mono>
      <div style={{ marginTop: 14 }}>
        <StreakDots grid={view.grid} currentDays={current?.days ?? 0} w={232} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', marginTop: 10, gap: 6 }}>
        <Lock size={12} strokeWidth={2.4} color="var(--sn-watch-t3)" aria-label="Only you see this" />
        <span style={{ fontSize: 13, color: 'var(--sn-watch-t2)' }}>
          {current ? (
            <>
              <b style={{ color: 'var(--sn-watch-t1)' }}>{current.days} {current.days === 1 ? 'day' : 'days'}</b> and counting.
            </>
          ) : (
            'Start a streak today.'
          )}
        </span>
      </div>
    </Card>
  );
}

function MonthCard({ view, skin }: { view: WatchStatsView; skin: WatchSkin }) {
  const { cur, prev } = monthNames(view.today);
  const { lastMinutes, soFarMinutes, paceMinutes, delta } = view.month;
  const maxM = Math.max(lastMinutes, paceMinutes, soFarMinutes, 1);
  const refYear = view.today.slice(0, 4);

  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head mark={<TrendingUp size={16} strokeWidth={2.3} color="var(--sn-watch-green)" />} title="This month" fact={`${cur.toLowerCase()} so far`} lock />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        {delta !== undefined ? (
          <>
            <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--sn-watch-t1)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
              {delta >= 0 ? `+${delta}%` : `${delta}%`}
            </span>
            <Mono style={{ color: 'var(--sn-watch-t2)' }}>on pace</Mono>
          </>
        ) : (
          <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1.1 }}>New this month</span>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 14 }}>
        <FillRow skin={skin} label={prev} value={`${Math.round(lastMinutes / 60)} h`} frac={lastMinutes / maxM} color="var(--sn-watch-green)" height={32} />
        <FillRow
          skin={skin}
          label={cur}
          value={`${Math.round(soFarMinutes / 60)} h → ${Math.round(paceMinutes / 60)} h`}
          frac={soFarMinutes / maxM}
          color="var(--sn-watch-green)"
          height={32}
        />
      </div>
      <span style={{ fontSize: 13, color: 'var(--sn-watch-t2)', marginTop: 10 }}>
        {formatDay(view.today, refYear)} alone: {formatMinutes(view.todayMinutes)}.
      </span>
    </Card>
  );
}

function NextCard({ view, skin }: { view: WatchStatsView; skin: WatchSkin }) {
  const next = view.next;
  if (next.kind === 'done') {
    return (
      <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
        <Head mark={<Sprout size={16} strokeWidth={2.3} color="var(--sn-watch-green)" />} title="Next up" fact="hours accolades" lock />
        <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1.15 }}>
          Every hours accolade is yours
        </span>
      </Card>
    );
  }
  const pct = Math.min(100, Math.round((next.have / Math.max(next.target, 1)) * 100));
  const remaining = Math.max(0, next.target - next.have);
  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head mark={<Sprout size={16} strokeWidth={2.3} color="var(--sn-watch-green)" />} title="Next up" fact={`accolade · ${next.target.toLocaleString('en-US')} hours`} lock />
      <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1 }}>{next.name}</span>
      <div style={{ marginTop: 14 }}>
        <FillRow
          skin={skin}
          label={`${next.have.toLocaleString('en-US')} of ${next.target.toLocaleString('en-US')} h`}
          value={`${pct}%`}
          frac={next.have / Math.max(next.target, 1)}
          color="var(--sn-watch-green)"
          height={32}
        />
      </div>
      <Mono style={{ marginTop: 10 }}>
        {remaining.toLocaleString('en-US')} h to go · {next.eta ? `${formatYearMonth(next.eta)} at your pace` : 'No pace yet'}
      </Mono>
    </Card>
  );
}

// ---- section ----------------------------------------------------------------

function publicSubLine(view: PublicWatchView): string {
  const parts: string[] = [];
  if (view.platforms?.length) {
    const n = view.platforms.length;
    parts.push(`${n} ${n === 1 ? 'platform' : 'platforms'}`);
  }
  if (view.channelCount !== undefined) {
    const n = view.channelCount;
    parts.push(`${n.toLocaleString('en-US')} ${n === 1 ? 'channel' : 'channels'}`);
  }
  if (view.since) {
    parts.push(`since ${formatDay(view.since).toLowerCase()}`);
  }
  return parts.join(' · ');
}

export function WatchSection({
  answer,
  mode,
  name,
  skin = 'app',
  cheap = false,
  head = 'full',
  hoursPublic = true,
  hero,
}: WatchSectionProps) {
  if (answer.state !== 'shown') return null;
  const view = answer.view;
  const showOwnerCards = mode === 'owner' && isOwnerView(view);
  const lockCopy = hoursPublic ? 'only you see these · the rest shows on your profile' : 'only you see these';
  const pubSub = publicSubLine(view);
  const showLongestFallback = mode === 'public' && !view.week && !!view.longest;

  return (
    <section className="sn-watch-root" data-skin={skin} data-mode={mode} data-cheap={cheap ? 'true' : undefined}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, padding: '0 4px 2px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {head === 'full' && (
            <span style={{ fontSize: 20, fontWeight: 750, letterSpacing: '-0.015em', color: 'var(--sn-watch-t1)' }}>
              {mode === 'owner' ? 'How you watch' : name ? `How ${name} watches` : 'How they watch'}
            </span>
          )}
          {mode === 'owner' ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Lock size={11} strokeWidth={2.4} color="var(--sn-watch-t3)" aria-hidden="true" />
              <Mono>{lockCopy}</Mono>
            </span>
          ) : (
            pubSub && <Mono>{pubSub}</Mono>
          )}
        </div>
      </div>

      <HoursCard view={view} mode={mode} name={name} skin={skin} cheap={cheap} hero={hero} />

      {mode === 'public' ? (
        <div className="sn-watch-grid-3">
          <RhythmCard view={view} mode="public" skin={skin} />
          {view.week ? (
            <WeekCard view={view} mode="public" skin={skin} />
          ) : (
            showLongestFallback && view.longest && <LongestOnlyCard longest={view.longest} since={view.since} skin={skin} />
          )}
          <ChannelsCard view={view} mode="public" skin={skin} />
        </div>
      ) : (
        <>
          {(view.rhythm || view.week) && (
            <div className="sn-watch-grid-2">
              <RhythmCard view={view} mode="owner" skin={skin} />
              <WeekCard view={view} mode="owner" skin={skin} />
            </div>
          )}
          <ChannelsCard view={view} mode="owner" skin={skin} />
          {showOwnerCards && (
            <div className="sn-watch-grid-3">
              <StreakCard view={view} skin={skin} />
              <MonthCard view={view} skin={skin} />
              <NextCard view={view} skin={skin} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default WatchSection;
