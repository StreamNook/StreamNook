// Host-agnostic "How you watch" section renderer. Synced to
// streamnook.app/src/overlay/watch/WatchSection.tsx. Reads only the WatchAnswer
// contract and uses only React, ProviderIcon, lucide-react, and CSS tokens.

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CalendarDays, Clock, Flame, Lock, Moon, Sprout, TrendingUp, Tv } from 'lucide-react';
import { ProviderIcon } from '../../overlay/ProviderIcon';
import { usePrimitiveLocale, usePrimitiveT, type PrimitiveTranslateFn } from '../../settings/_primitives';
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
  roast?: string | null;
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

const PLATFORM_META: Record<WatchPlatform, { name: string; color: string }> = {
  twitch: { name: 'Twitch', color: '#9146FF' },
  kick: { name: 'Kick', color: '#53FC18' },
  youtube: { name: 'YouTube', color: '#FF0033' },
  tiktok: { name: 'TikTok', color: '#25F4EE' },
};

function personaCopy(
  persona: WatchPersona,
  pt: PrimitiveTranslateFn,
): { name: string; owner: string; pub: string; partIndex: 0 | 1 | 2 | 3 } {
  switch (persona) {
    case 'early_bird':
      return {
        name: pt('watch-section-persona-early-bird', 'Early bird'),
        owner: pt('watch-section-persona-early-bird-owner', 'You are up before the rest of chat.'),
        pub: pt('watch-section-persona-early-bird-pub', 'Up before the rest of chat.'),
        partIndex: 0,
      };
    case 'afternoon':
      return {
        name: pt('watch-section-persona-afternoon', 'Afternoon regular'),
        owner: pt('watch-section-persona-afternoon-owner', 'Your streams keep pace with the afternoon.'),
        pub: pt('watch-section-persona-afternoon-pub', 'Streams keep pace with the afternoon.'),
        partIndex: 1,
      };
    case 'prime_time':
      return {
        name: pt('watch-section-persona-prime-time', 'Prime-timer'),
        owner: pt('watch-section-persona-prime-time-owner', 'You show up right when chat wakes up.'),
        pub: pt('watch-section-persona-prime-time-pub', 'Shows up right when chat wakes up.'),
        partIndex: 2,
      };
    default:
      return {
        name: pt('watch-section-persona-night-owl', 'Night owl'),
        owner: pt('watch-section-persona-night-owl-owner', 'Your bedtime is more of a suggestion.'),
        pub: pt('watch-section-persona-night-owl-pub', 'Bedtime is more of a suggestion here.'),
        partIndex: 3,
      };
  }
}

const tint = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;
const ink = (pct: number) => `color-mix(in srgb, var(--sn-watch-t1) ${pct}%, transparent)`;
const pad2 = (n: number) => String(n).padStart(2, '0');

const numberFormatCache = new Map<string, Intl.NumberFormat>();
const dateFormatCache = new Map<string, Intl.DateTimeFormat>();

function getNumberFormat(locale: string, compact = false): Intl.NumberFormat {
  const key = compact ? `${locale}|c` : locale;
  let fmt = numberFormatCache.get(key);
  if (!fmt) {
    fmt = compact
      ? new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 })
      : new Intl.NumberFormat(locale);
    numberFormatCache.set(key, fmt);
  }
  return fmt;
}

function getDateFormat(locale: string, key: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const cacheKey = `${locale}|${key}`;
  let fmt = dateFormatCache.get(cacheKey);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options);
    dateFormatCache.set(cacheKey, fmt);
  }
  return fmt;
}

function formatNumber(n: number, locale: string): string {
  return getNumberFormat(locale).format(n);
}

function formatCount(n: number, locale: string): string {
  if (n > 9_999_999) {
    return getNumberFormat(locale, true).format(n);
  }
  return formatNumber(n, locale);
}

function formatDay(iso: string, locale: string, refYear?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (refYear && m[1] !== refYear) {
    return getDateFormat(locale, 'mdy', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(d);
  }
  return getDateFormat(locale, 'md', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(d);
}

function formatYearMonth(ym: string, locale: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 15));
  return getDateFormat(locale, 'my', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
}

function monthName(idx: number, locale: string): string {
  return getDateFormat(locale, 'ml', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, idx, 15)));
}

function weekdayName(dow: number, locale: string, style: 'long' | 'short' | 'narrow'): string {
  // 2024-01-01 is Monday (dow 0 = Monday .. 6 = Sunday).
  return getDateFormat(locale, `w-${style}`, { weekday: style, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, 0, 1 + dow)),
  );
}

function monthNames(todayIso: string, locale: string, pt: PrimitiveTranslateFn): { cur: string; prev: string } {
  const m = /^(\d{4})-(\d{2})/.exec(todayIso);
  if (!m) {
    return {
      cur: pt('watch-section-this-month', 'This month'),
      prev: pt('watch-section-last-month', 'Last month'),
    };
  }
  const idx = Number(m[2]) - 1;
  if (idx < 0 || idx > 11) {
    return {
      cur: pt('watch-section-this-month', 'This month'),
      prev: pt('watch-section-last-month', 'Last month'),
    };
  }
  return {
    cur: monthName(idx, locale),
    prev: monthName((idx + 11) % 12, locale),
  };
}

function renderBoldTagged(text: string): ReactNode {
  const m = /^(.*?)<b>([\s\S]*?)<\/b>(.*)$/.exec(text);
  if (!m) return text;
  return (
    <>
      {m[1]}
      <b style={{ color: 'var(--sn-watch-t1)' }}>{m[2]}</b>
      {m[3]}
    </>
  );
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
  const pt = usePrimitiveT();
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
          {lock && <Lock size={12} strokeWidth={2.4} color="var(--sn-watch-t3)" aria-label={pt('watch-section-only-you', 'Only you see this')} />}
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

function spectrumColorAt(t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const stops: Array<[number, [number, number, number]]> = [
    [0.0, [56, 232, 255]],
    [0.3, [124, 92, 255]],
    [0.6, [232, 88, 200]],
    [0.85, [255, 136, 102]],
    [1.0, [255, 209, 102]],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (clamped >= t0 && clamped <= t1) {
      const f = (clamped - t0) / (t1 - t0);
      const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
      const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
      const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
      return `rgb(${r},${g},${b})`;
    }
  }
  return '#e858c8';
}

function dayPartName(hour24: number, pt: PrimitiveTranslateFn): string {
  if (hour24 >= 6 && hour24 < 12) return pt('watch-section-part-morning', 'Morning');
  if (hour24 >= 12 && hour24 < 18) return pt('watch-section-part-afternoon', 'Afternoon');
  if (hour24 >= 18 && hour24 < 23) return pt('watch-section-part-evening', 'Evening');
  return pt('watch-section-part-late-night', 'Late night');
}

function shiftIsoDay(iso: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function Veil({
  curve,
  peakHour,
  utc,
  w,
  h,
  cheap,
}: {
  curve: number[];
  peakHour?: number;
  utc?: boolean;
  w: number;
  h: number;
  cheap: boolean;
}) {
  const pt = usePrimitiveT();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [measuredW, setMeasuredW] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const sync = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next >= 200) setMeasuredW((prev) => (prev === next ? prev : next));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const viewW = measuredW ?? w;
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `snv-bg-${rawId}`;
  const gradId = `snv-g-${rawId}`;
  const veilMaskId = `snv-vm-${rawId}`;
  const veilFadeId = `snv-vf-${rawId}`;
  const gridVId = `snv-gv-${rawId}`;
  const peakDropId = `snv-pd-${rawId}`;
  const hoverDropId = `snv-hd-${rawId}`;
  const glowWideId = `snv-gw-${rawId}`;
  const glowMidId = `snv-gm-${rawId}`;
  const peakBloomId = `snv-pb-${rawId}`;
  const leftBloomId = `snv-lb-${rawId}`;
  const rightBloomId = `snv-rb-${rawId}`;
  const beaconHaloId = `snv-bh-${rawId}`;
  const hoverHaloId = `snv-hh-${rawId}`;

  const day = [...curve.slice(6), ...curve.slice(0, 6)];
  // Gentle 3-point weighted smoothing preserves peaks/valleys while eliminating sharp SVG kinks.
  const smoothDay = day.map((v, i) => {
    const prev = day[Math.max(0, i - 1)];
    const next = day[Math.min(day.length - 1, i + 1)];
    return prev * 0.18 + v * 0.64 + next * 0.18;
  });

  const padTop = h <= 125 ? 32 : 40;
  const padBottom = h <= 125 ? 22 : 26;
  const spanY = Math.max(24, h - padTop - padBottom);

  const main: [number, number][] = smoothDay.map((v, i) => [
    (i / 23) * viewW,
    padTop + (1 - Math.max(0, Math.min(100, v)) / 100) * spanY,
  ]);

  // Lock the beacon & ambient bloom onto the exact peak hour shown in the header.
  let peakIdx = 0;
  if (typeof peakHour === 'number' && Number.isFinite(peakHour)) {
    peakIdx = ((Math.round(peakHour) - 6) % 24 + 24) % 24;
  } else {
    for (let i = 1; i < day.length; i++) {
      if (day[i] > day[peakIdx]) peakIdx = i;
    }
  }
  const [rawPeakX, peakY] = main[Math.min(peakIdx, main.length - 1)];
  const beaconX = Math.max(8, Math.min(viewW - 8, rawPeakX));
  const peakColor = spectrumColorAt(peakIdx / 23);

  const mainD = smoothPath(main);
  const areaD = `${mainD} L${viewW},${h} L0,${h} Z`;
  const ticks = [
    { frac: 6 / 23, label: '12:00' },
    { frac: 12 / 23, label: '18:00' },
    { frac: 18 / 23, label: '00:00' },
  ];
  const hLines = [padTop + spanY * 0.25, padTop + spanY * 0.65];

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(frac * 23);
    setHoverIdx((prev) => (prev === idx ? prev : idx));
  };

  const activeHover = hoverIdx !== null ? {
    idx: hoverIdx,
    hour24: (hoverIdx + 6) % 24,
    nextHour24: (hoverIdx + 7) % 24,
    value: Math.round(Math.max(0, Math.min(100, day[hoverIdx] ?? 0))),
    x: main[hoverIdx][0],
    dotX: Math.max(7, Math.min(viewW - 7, main[hoverIdx][0])),
    y: main[hoverIdx][1],
    color: spectrumColorAt(hoverIdx / 23),
    isPeak: hoverIdx === peakIdx,
  } : null;

  // Position tooltip above the point, or cleanly below when the curve crest is near the top header.
  const tipBelow = activeHover ? activeHover.y < 68 : false;
  const tipHalfW = 78;
  const tipLeft = activeHover ? Math.max(tipHalfW + 8, Math.min(viewW - tipHalfW - 8, activeHover.x)) : 0;
  const tipTop = activeHover ? (tipBelow ? Math.min(h - 46, activeHover.y + 14) : Math.max(24, activeHover.y - 46)) : 0;

  return (
    <div
      ref={wrapRef}
      onPointerMove={onMove}
      onPointerDown={onMove}
      onPointerLeave={() => setHoverIdx(null)}
      style={{ position: 'relative', width: '100%', height: h, cursor: 'crosshair', touchAction: 'pan-y' }}
    >
      <svg
        width="100%"
        height={h}
        viewBox={`0 0 ${viewW} ${h}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{ display: 'block' }}
      >
        <defs>
          <linearGradient id={bgId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#07070c" />
            <stop offset="100%" stopColor="#0c0b14" />
          </linearGradient>
          <linearGradient id={gradId} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#38e8ff" />
            <stop offset="30%" stopColor="#7c5cff" />
            <stop offset="60%" stopColor="#e858c8" />
            <stop offset="85%" stopColor="#ff8866" />
            <stop offset="100%" stopColor="#ffd166" />
          </linearGradient>
          <linearGradient id={veilFadeId} x1="0" x2="0" y1={padTop} y2={h - 2} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.40" />
            <stop offset="52%" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <mask id={veilMaskId}>
            <rect x="0" y="0" width={viewW} height={h} fill={`url(#${veilFadeId})`} />
          </mask>
          <linearGradient id={gridVId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="28%" stopColor="#ffffff" stopOpacity="0.065" />
            <stop offset="78%" stopColor="#ffffff" stopOpacity="0.045" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={peakDropId} x1="0" x2="0" y1={peakY} y2={h - 14} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="45%" stopColor={peakColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={peakColor} stopOpacity="0" />
          </linearGradient>
          {activeHover && (
            <>
              <linearGradient id={hoverDropId} x1="0" x2="0" y1={activeHover.y} y2={h - 10} gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
                <stop offset="45%" stopColor={activeHover.color} stopOpacity="0.34" />
                <stop offset="100%" stopColor={activeHover.color} stopOpacity="0" />
              </linearGradient>
              <radialGradient id={hoverHaloId} cx={activeHover.dotX} cy={activeHover.y} r="20" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
                <stop offset="35%" stopColor={activeHover.color} stopOpacity="0.48" />
                <stop offset="100%" stopColor={activeHover.color} stopOpacity="0" />
              </radialGradient>
            </>
          )}
          <radialGradient id={peakBloomId} cx={beaconX} cy={peakY} r={h * 1.45} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={peakColor} stopOpacity="0.28" />
            <stop offset="42%" stopColor={peakColor} stopOpacity="0.09" />
            <stop offset="100%" stopColor="#07070c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={leftBloomId} cx={viewW * 0.12} cy={h * 0.85} r={h * 1.15} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#07070c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={rightBloomId} cx={viewW * 0.9} cy={h * 0.82} r={h * 1.1} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#07070c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={beaconHaloId} cx={beaconX} cy={peakY} r="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
            <stop offset="35%" stopColor={peakColor} stopOpacity="0.38" />
            <stop offset="100%" stopColor={peakColor} stopOpacity="0" />
          </radialGradient>
          {!cheap && (
            <>
              <filter id={glowWideId} x="-15%" y="-80%" width="130%" height="260%">
                <feGaussianBlur stdDeviation="13" />
              </filter>
              <filter id={glowMidId} x="-10%" y="-50%" width="120%" height="200%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </>
          )}
        </defs>

        <rect x="0" y="0" width={viewW} height={h} fill={`url(#${bgId})`} />

        <rect x="0" y="0" width={viewW} height={h} fill={`url(#${leftBloomId})`} />
        <rect x="0" y="0" width={viewW} height={h} fill={`url(#${rightBloomId})`} />
        <rect x="0" y="0" width={viewW} height={h} fill={`url(#${peakBloomId})`} />

        {hLines.map((y, idx) => (
          <line key={idx} x1="0" y1={y} x2={viewW} y2={y} stroke="#ffffff" strokeOpacity="0.028" strokeWidth="1" />
        ))}
        {ticks.map((tk) => (
          <line
            key={tk.label}
            x1={tk.frac * viewW}
            y1={22}
            x2={tk.frac * viewW}
            y2={h - 18}
            stroke={`url(#${gridVId})`}
            strokeWidth="1"
          />
        ))}

        <path d={areaD} fill={`url(#${gradId})`} mask={`url(#${veilMaskId})`} />

        {/* True smooth feathered OLED aurora glow (static SVG filter; skipped in cheap mode) */}
        {!cheap && (
          <>
            <path d={mainD} fill="none" stroke={`url(#${gradId})`} strokeWidth="14" opacity="0.46" filter={`url(#${glowWideId})`} strokeLinecap="round" />
            <path d={mainD} fill="none" stroke={`url(#${gradId})`} strokeWidth="4.5" opacity="0.68" filter={`url(#${glowMidId})`} strokeLinecap="round" />
          </>
        )}

        <line
          x1={beaconX}
          y1={peakY}
          x2={beaconX}
          y2={h - 14}
          stroke={`url(#${peakDropId})`}
          strokeWidth="1"
          opacity={activeHover && !activeHover.isPeak ? 0.35 : 1}
        />

        <path d={mainD} fill="none" stroke={`url(#${gradId})`} strokeWidth="1.9" opacity="0.98" strokeLinecap="round" />
        <path d={mainD} fill="none" stroke="#ffffff" strokeWidth="0.75" opacity="0.56" strokeLinecap="round" />

        {/* Resting peak beacon (softens slightly while scrubbing another hour) */}
        <g opacity={activeHover && !activeHover.isPeak ? 0.38 : 1}>
          <circle cx={beaconX} cy={peakY} r="18" fill={`url(#${beaconHaloId})`} />
          <circle cx={beaconX} cy={peakY} r="5.5" fill="none" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1" />
          <circle cx={beaconX} cy={peakY} r="2.5" fill="#ffffff" opacity="0.96" />
        </g>

        {activeHover && (
          <g>
            <line x1={activeHover.dotX} y1={activeHover.y} x2={activeHover.dotX} y2={h - 10} stroke={`url(#${hoverDropId})`} strokeWidth="1.2" />
            <circle cx={activeHover.dotX} cy={activeHover.y} r="20" fill={`url(#${hoverHaloId})`} />
            <circle cx={activeHover.dotX} cy={activeHover.y} r="6.5" fill="none" stroke={activeHover.color} strokeOpacity="0.85" strokeWidth="1.25" />
            <circle cx={activeHover.dotX} cy={activeHover.y} r="3" fill="#ffffff" opacity="0.98" />
          </g>
        )}

        {ticks.map((tk) => (
          <text
            key={tk.label}
            x={tk.frac * viewW}
            y={h - 7}
            textAnchor="middle"
            fontFamily="var(--sn-watch-mono)"
            fontSize="8.5"
            letterSpacing="0.8"
            fill="rgba(240,236,255,0.28)"
          >
            {tk.label}
          </text>
        ))}
      </svg>

      {activeHover && (
        <div
          className="sn-watch-veil-tip"
          style={{
            left: tipLeft,
            top: tipTop,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                flexShrink: 0,
                background: activeHover.color,
                boxShadow: `0 0 8px ${activeHover.color}`,
              }}
            />
            <span className="sn-watch-veil-tip-time">
              {pad2(activeHover.hour24)}:00 - {pad2(activeHover.nextHour24)}:00{utc ? ' UTC' : ''}
            </span>
            {activeHover.isPeak && <span className="sn-watch-veil-tip-peak">{pt('watch-section-peak-badge', 'PEAK')}</span>}
          </div>
          <span className="sn-watch-veil-tip-sub">
            {dayPartName(activeHover.hour24, pt)} ·{' '}
            {activeHover.value > 0
              ? pt('watch-section-percent-of-peak', `${activeHover.value}% of peak`, { pct: activeHover.value })
              : pt('watch-section-quiet', 'quiet')}
          </span>
        </div>
      )}
    </div>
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
  const pt = usePrimitiveT();
  const [hoverHour, setHoverHour] = useState<number | null>(null);
  const c = size / 2;
  const dots: { x: number; y: number; r: number; on: boolean; hour: number; lit: boolean }[] = [];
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
        hour: h,
        lit,
      });
    }
  });

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist < rect.width * 0.14 || dist > rect.width * 0.5) {
      setHoverHour(null);
      return;
    }
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
    const h = Math.round(deg / 15) % 24;
    setHoverHour((prev) => (prev === h ? prev : h));
  };

  const hoveredVal = hoverHour !== null ? Math.round(rhythm.curve[hoverHour] ?? 0) : null;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={pt('watch-section-aria-by-hour', 'Watching by hour of the day')}
      onPointerMove={onMove}
      onPointerLeave={() => setHoverHour(null)}
      style={{ flex: '0 0 auto', cursor: 'pointer' }}
    >
      {dots.map((d, i) => {
        const isHoverSpoke = hoverHour === d.hour;
        const fill = isHoverSpoke
          ? d.lit
            ? 'var(--sn-watch-yellow)'
            : ink(42)
          : d.on
            ? 'var(--sn-watch-blue)'
            : ink(30);
        const opacity = hoverHour !== null && !isHoverSpoke ? 0.42 : 1;
        return (
          <circle
            key={i}
            cx={d.x}
            cy={d.y}
            r={isHoverSpoke && d.lit ? d.r + 0.55 : d.r}
            fill={fill}
            opacity={opacity}
          />
        );
      })}
      {hoverHour !== null ? (
        <g>
          <text
            x={c}
            y={c - 1}
            textAnchor="middle"
            fontFamily="var(--sn-watch-mono)"
            fontSize="11"
            fontWeight="700"
            fill="var(--sn-watch-t1)"
          >
            {pad2(hoverHour)}:00
          </text>
          <text
            x={c}
            y={c + 12}
            textAnchor="middle"
            fontFamily="var(--sn-watch-mono)"
            fontSize="9.5"
            fill="var(--sn-watch-yellow)"
          >
            {hoveredVal}%
          </text>
        </g>
      ) : (
        <Moon x={c - 9} y={c - 9} width={18} height={18} color="var(--sn-watch-yellow)" strokeWidth={2.2} />
      )}
      <text x={c} y={9} textAnchor="middle" fontFamily="var(--sn-watch-mono)" fontSize="9" fill="var(--sn-watch-t3)">00</text>
      <text x={size - 2} y={c + 3} textAnchor="end" fontFamily="var(--sn-watch-mono)" fontSize="9" fill="var(--sn-watch-t3)">06</text>
      <text x={c} y={size - 2} textAnchor="middle" fontFamily="var(--sn-watch-mono)" fontSize="9" fill="var(--sn-watch-t3)">12</text>
      <text x={2} y={c + 3} fontFamily="var(--sn-watch-mono)" fontSize="9" fill="var(--sn-watch-t3)">18</text>
    </svg>
  );
}

function WeekDots({
  week,
  w,
  hoverDay,
  onHoverDay,
}: {
  week: number[];
  w: number;
  hoverDay: number | null;
  onHoverDay: (day: number | null) => void;
}) {
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const rows = 9;
  const colW = w / 7;
  const max = Math.max(...week, 1);
  const topIdx = week.indexOf(Math.max(...week));
  const svgH = rows * 12 + 18;
  return (
    <svg
      width="100%"
      height={svgH}
      viewBox={`0 0 ${w} ${svgH}`}
      role="img"
      aria-label={pt('watch-section-aria-by-day', 'Watching by day of the week')}
      onPointerLeave={() => onHoverDay(null)}
      style={{ cursor: 'pointer' }}
    >
      {week.map((v, d) => {
        const lit = Math.round((v / max) * rows);
        const top = d === topIdx && v > 0;
        const hovered = hoverDay === d;
        const dimmed = hoverDay !== null && !hovered;
        return (
          <g key={d} onPointerEnter={() => onHoverDay(d)} opacity={dimmed ? 0.36 : 1}>
            <rect x={colW * d} y={0} width={colW} height={svgH} fill="transparent" />
            {Array.from({ length: rows }, (_, k) => (
              <circle
                key={`${d}-${k}`}
                cx={colW * d + colW / 2}
                cy={rows * 12 - k * 12}
                r={k < lit ? (hovered ? 4.7 : top ? 4.4 : 3.6) : 1.1}
                fill={k < lit ? (hovered || top ? 'var(--sn-watch-orange)' : ink(42)) : ink(16)}
              />
            ))}
          </g>
        );
      })}
      {Array.from({ length: 7 }, (_, d) => weekdayName(d, locale, 'narrow')).map((l, d) => (
        <text
          key={d}
          x={colW * d + colW / 2}
          y={rows * 12 + 16}
          textAnchor="middle"
          fontFamily="var(--sn-watch-mono)"
          fontSize="10"
          fill={hoverDay === d || (hoverDay === null && d === topIdx) ? 'var(--sn-watch-orange)' : 'var(--sn-watch-t3)'}
          style={{ pointerEvents: 'none' }}
        >
          {l}
        </text>
      ))}
    </svg>
  );
}

function StreakDots({
  grid,
  currentDays,
  w,
  hoverIdx,
  onHoverIdx,
}: {
  grid: number[];
  currentDays: number;
  w: number;
  hoverIdx: number | null;
  onHoverIdx: (idx: number | null) => void;
}) {
  const pt = usePrimitiveT();
  const cell = w / 16;
  const activeStart = Math.max(0, grid.length - currentDays);
  return (
    <svg
      width="100%"
      height={cell * 7}
      viewBox={`0 0 ${w} ${cell * 7}`}
      role="img"
      aria-label={pt('watch-section-aria-streak-grid', 'Days with a stream, last sixteen weeks')}
      onPointerLeave={() => onHoverIdx(null)}
      style={{ cursor: 'pointer' }}
    >
      {grid.map((level, i) => {
        const col = Math.floor(i / 7);
        const row = i % 7;
        const now = currentDays > 0 && i >= activeStart && level > 0;
        const frac = level / 3;
        const cx = col * cell + cell / 2;
        const cy = row * cell + cell / 2;
        const hovered = hoverIdx === i;
        return (
          <g key={i} onPointerEnter={() => onHoverIdx(i)}>
            <rect x={col * cell} y={row * cell} width={cell} height={cell} fill="transparent" />
            {hovered && (
              <circle cx={cx} cy={cy} r={cell * 0.46} fill="none" stroke="var(--sn-watch-orange)" strokeOpacity="0.85" strokeWidth="1.2" />
            )}
            <circle
              cx={cx}
              cy={cy}
              r={level === 0 ? (hovered ? 2 : 1) : 1.5 + frac * (cell * 0.3) + (hovered ? 0.6 : 0)}
              fill={now ? 'var(--sn-watch-orange)' : level === 0 ? ink(hovered ? 42 : 16) : tint('var(--sn-watch-orange)', 35 + frac * 45)}
            />
          </g>
        );
      })}
    </svg>
  );
}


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
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const mobile = skin === 'mobile';
  const bandH = mobile ? 120 : 150;
  const bandW = mobile ? 334 : skin === 'site' ? 1016 : 676;
  const tracked = view.hours.tracked;
  const displayHours = hero ? Math.max(hero.totalHours, tracked) : tracked;
  const recapDelta = hero ? Math.max(0, hero.totalHours - tracked) : 0;
  const refYear = view.since.slice(0, 4);
  const utcTag = view.utc ? ' · UTC' : '';
  const bandOwnerLabel =
    mode === 'owner'
      ? pt('watch-section-your-day', 'Your day, 06:00 to 06:00')
      : name
        ? pt('watch-section-their-day-named', `${possessive(name)} day, 06:00 to 06:00`, { name })
        : pt('watch-section-their-day', 'Their day, 06:00 to 06:00');
  const peakTime = view.rhythm ? `${pad2(view.rhythm.peak)}:00` : '';
  const trackedFmt = formatNumber(tracked, locale);
  const sinceFmt = formatDay(view.since, locale, refYear);
  const recapFmt = formatNumber(recapDelta, locale);

  const equivalents: Array<[string, string]> = [
    [pt('watch-section-eq-days', 'Days nonstop'), formatCount(Math.floor(displayHours / 24), locale)],
    [pt('watch-section-eq-movies', 'Movies'), formatCount(Math.floor(displayHours / 2), locale)],
    [pt('watch-section-eq-work-weeks', 'Work weeks'), formatCount(Math.floor(displayHours / 40), locale)],
    [pt('watch-section-eq-flights', 'Flights to Tokyo'), formatCount(Math.floor(displayHours / 14), locale)],
  ];

  const hasPlatforms = Boolean(view.platforms && view.platforms.length > 0);

  return (
    <Card skin={skin}>
      {view.rhythm?.curve && (
        <div style={{ marginBottom: 16 }}>
          <ArtBand h={bandH} cheap={cheap}>
            <Veil curve={view.rhythm.curve} peakHour={view.rhythm.peak} utc={view.utc} w={bandW} h={bandH} cheap={cheap} />
            <div style={{ position: 'absolute', left: 14, top: 11, right: 14, display: 'flex', justifyContent: 'space-between', gap: 8, pointerEvents: 'none' }}>
              <Mono style={{ color: 'rgba(240,236,255,0.58)', fontSize: 9.5 }}>{bandOwnerLabel}</Mono>
              <Mono style={{ color: 'rgba(240,236,255,0.74)', fontSize: 9.5 }}>
                {pt('watch-section-peak-hour', `peak ${peakTime}`, { time: peakTime })}{utcTag}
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
              {hero ? pt('watch-section-hours-watched', 'Hours watched') : pt('watch-section-tracked-hours', 'Tracked hours')}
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
                  {formatNumber(displayHours, locale)}
                </span>
                <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--sn-watch-t3)' }}>
                  {pt('watch-section-hours-unit', 'hrs')}
                </span>
              </div>
              <Mono style={{ color: 'var(--sn-watch-t2)', marginTop: 2 }}>
                {recapDelta > 0
                  ? pt(
                      'watch-section-tracked-since-recap',
                      `${trackedFmt} tracked since ${sinceFmt} · ${recapFmt} from Twitch Recap`,
                      { hours: trackedFmt, date: sinceFmt, recap: recapFmt },
                    )
                  : `${pt('watch-section-tracked-since', `${trackedFmt} tracked since ${sinceFmt}`, { hours: trackedFmt, date: sinceFmt })}${utcTag}`}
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
                    <Mono style={{ color: 'var(--sn-watch-t3)', fontSize: 10 }}>
                      {pt('watch-section-tap-for-another', 'tap for another')}
                    </Mono>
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
                {pt('watch-section-tracked-since-h', `${trackedFmt} h tracked since ${sinceFmt}`, {
                  hours: trackedFmt,
                  date: sinceFmt,
                })}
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
                    value={`${formatNumber(p.hours, locale)} h  ${String(p.share).padStart(2, ' ')}%`}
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
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const r = view.rhythm;
  if (!r) return null;
  const meta = personaCopy(r.persona, pt);
  const utcTag = view.utc ? ' · utc' : '';
  const partLabels = [
    pt('watch-section-part-morning', 'Morning'),
    pt('watch-section-part-afternoon', 'Afternoon'),
    pt('watch-section-part-evening', 'Evening'),
    pt('watch-section-part-late-night', 'Late night'),
  ] as const;
  const maxPart = Math.max(...r.parts, 1);
  const sinceLow = formatDay(view.since, locale).toLowerCase();
  const partPct = r.parts[meta.partIndex];
  const peakTime = `${pad2(r.peak)}:00`;

  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head
        mark={<Moon size={16} strokeWidth={2.3} color="var(--sn-watch-blue)" />}
        title={mode === 'owner' ? pt('watch-section-your-rhythm', 'Your rhythm') : pt('watch-section-rhythm', 'Rhythm')}
        fact={
          mode === 'owner'
            ? `${pt('watch-section-every-hour-since', `every hour since ${sinceLow}`, { date: sinceLow })}${utcTag}`
            : `${pt('watch-section-parts-of-day', 'parts of the day')}${utcTag}`
        }
        lock={mode === 'owner'}
      />
      {mode === 'owner' ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 16 }}>
          <RhythmDial rhythm={r} size={skin === 'mobile' ? 136 : 164} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span className="sn-watch-persona">{meta.name}</span>
            <Mono style={{ color: 'var(--sn-watch-t2)' }}>
              {pt(
                'watch-section-part-share',
                meta.partIndex === 0
                  ? `${partPct}% morning`
                  : meta.partIndex === 1
                    ? `${partPct}% afternoon`
                    : meta.partIndex === 2
                      ? `${partPct}% evening`
                      : `${partPct}% late night`,
                { pct: partPct, part: meta.partIndex },
              )}
            </Mono>
            <Mono>
              {pt('watch-section-busiest-hour', `busiest hour ${peakTime}`, { time: peakTime })}{utcTag}
            </Mono>
            <span style={{ fontSize: 13, color: 'var(--sn-watch-t2)', marginTop: 6, lineHeight: 1.4 }}>{meta.owner}</span>
          </div>
        </div>
      ) : (
        <>
          <span className="sn-watch-persona">{meta.name}</span>
          <span style={{ fontSize: 13, color: 'var(--sn-watch-t2)', marginTop: 4 }}>{meta.pub}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto', paddingTop: 14 }}>
            {partLabels.map((label, i) => (
              <FillRow key={i} skin={skin} label={label} value={`${r.parts[i]}%`} frac={r.parts[i] / maxPart} color="var(--sn-watch-blue)" height={32} />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function WeekCard({ view, mode, skin }: { view: PublicWatchView; mode: 'owner' | 'public'; skin: WatchSkin }) {
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const [hoverDay, setHoverDay] = useState<number | null>(null);
  const week = view.week;
  if (!week) return null;
  const order = week.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v || a.i - b.i);
  const top = order[0];
  const second = order[1];
  const topDayFull = weekdayName(top.i, locale, 'long');
  const headline =
    mode === 'owner'
      ? pt('watch-section-most-day-owner', `You watch most on ${topDayFull}s`, { dow: top.i })
      : pt('watch-section-most-day-public', `${topDayFull} is stream day`, { day: topDayFull });
  const refYear = view.since.slice(0, 4);
  const hoverDayFull = hoverDay !== null ? weekdayName(hoverDay, locale, 'long') : '';
  const longestFrom = view.longest ? formatDay(view.longest.from, locale, refYear) : '';
  const longestTo = view.longest ? formatDay(view.longest.to, locale, refYear) : '';

  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head
        mark={<CalendarDays size={16} strokeWidth={2.3} color="var(--sn-watch-orange)" />}
        title={mode === 'owner' ? pt('watch-section-your-week', 'Your week') : pt('watch-section-week', 'Week')}
        fact={pt('watch-section-share-by-day', 'share of watching by day')}
      />
      <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1.1 }}>{headline}</span>
      <Mono style={{ marginTop: 4, color: hoverDay !== null ? 'var(--sn-watch-orange)' : 'var(--sn-watch-t2)' }}>
        {hoverDay !== null
          ? hoverDay === top.i
            ? pt('watch-section-week-hover-top', `${hoverDayFull} · ${week[hoverDay]}% · top day`, {
                day: hoverDayFull,
                pct: week[hoverDay],
              })
            : pt('watch-section-week-hover', `${hoverDayFull} · ${week[hoverDay]}% of watching`, {
                day: hoverDayFull,
                pct: week[hoverDay],
              })
          : `${weekdayName(top.i, locale, 'short').toLowerCase()} ${top.v}% · ${weekdayName(second.i, locale, 'short').toLowerCase()} ${second.v}%`}
      </Mono>
      <div style={{ marginTop: 'auto', paddingTop: 12 }}>
        <WeekDots week={week} w={skin === 'mobile' ? 340 : 320} hoverDay={hoverDay} onHoverDay={setHoverDay} />
      </div>
      {mode === 'public' && view.longest && (
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Flame size={14} strokeWidth={2.3} color="var(--sn-watch-orange)" />
          <div style={{ flex: 1 }}>
            <Spec
              k={pt('watch-section-longest-streak', 'Longest streak')}
              v={pt('watch-section-days', view.longest.days === 1 ? `${view.longest.days} day` : `${view.longest.days} days`, {
                count: view.longest.days,
              })}
            />
            <Mono style={{ display: 'block', marginTop: 2 }}>
              {pt('watch-section-date-range', `${longestFrom} to ${longestTo}`, { from: longestFrom, to: longestTo })}
            </Mono>
          </div>
        </div>
      )}
    </Card>
  );
}

function LongestOnlyCard({ longest, since, skin }: { longest: WatchLongest; since: string; skin: WatchSkin }) {
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const refYear = since.slice(0, 4);
  const fromFmt = formatDay(longest.from, locale, refYear);
  const toFmt = formatDay(longest.to, locale, refYear);
  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head
        mark={<Flame size={16} strokeWidth={2.3} color="var(--sn-watch-orange)" />}
        title={pt('watch-section-longest-streak', 'Longest streak')}
        fact={pt('watch-section-days-in-a-row', 'days in a row with a stream')}
      />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--sn-watch-t1)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
          {longest.days}
        </span>
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--sn-watch-t3)' }}>
          {pt('watch-section-day-unit', longest.days === 1 ? 'day' : 'days', { count: longest.days })}
        </span>
      </div>
      <Mono style={{ marginTop: 6 }}>
        {pt('watch-section-date-range', `${fromFmt} to ${toFmt}`, { from: fromFmt, to: toFmt })}
      </Mono>
    </Card>
  );
}

function ChannelsCard({ view, mode, skin }: { view: PublicWatchView; mode: 'owner' | 'public'; skin: WatchSkin }) {
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const channels = view.channels;
  if (!channels?.length) return null;
  const [top, ...rest] = channels;
  const maxHours = Math.max(top.hours, 1);
  const count = view.channelCount;
  const ownerCount = count ?? channels.length;
  const ownerCountFmt = formatNumber(ownerCount, locale);
  const shownFmt = formatNumber(channels.length, locale);
  const totalFmt = count !== undefined ? formatNumber(count, locale) : '';
  const topHoursFmt = formatNumber(top.hours, locale);
  const fact =
    mode === 'owner'
      ? pt(
          'watch-section-channels-on-twitch',
          ownerCount === 1 ? `${ownerCountFmt} channel on Twitch` : `${ownerCountFmt} channels on Twitch`,
          { count: ownerCount, shown: ownerCountFmt },
        )
      : count
        ? pt('watch-section-top-of-on-twitch', `top ${shownFmt} of ${totalFmt} on Twitch`, {
            shown: shownFmt,
            total: totalFmt,
          })
        : pt('watch-section-top-on-twitch', `top ${shownFmt} on Twitch`, { shown: shownFmt });

  return (
    <Card skin={skin}>
      <Head
        mark={<Tv size={16} strokeWidth={2.3} color="var(--sn-watch-purple)" />}
        title={mode === 'owner' ? pt('watch-section-your-channels', 'Your channels') : pt('watch-section-channels', 'Channels')}
        fact={fact}
      />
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
            <Mono>{pt('watch-section-top-by-hours', '#1 by hours')}</Mono>
            <span className="sn-watch-ellipsis" style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1.05 }}>
              {top.name}
            </span>
            <Mono style={{ color: 'var(--sn-watch-t2)' }}>
              {mode === 'owner'
                ? pt('watch-section-top-share-owner', `${topHoursFmt} h · ${top.share}% of your hours`, {
                    hours: topHoursFmt,
                    share: top.share,
                  })
                : pt('watch-section-top-share-public', `${topHoursFmt} h · ${top.share}% of their hours`, {
                    hours: topHoursFmt,
                    share: top.share,
                  })}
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
                value={`${formatNumber(c.hours, locale)} h`}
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
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const longest = view.longest;
  const current = view.current;
  const refYear = view.today.slice(0, 4);
  const currentDays = current?.days ?? 0;
  const activeStart = Math.max(0, view.grid.length - currentDays);
  const levelCopy = [
    pt('watch-section-level-quiet', 'quiet day'),
    pt('watch-section-level-light', 'light session'),
    pt('watch-section-level-solid', 'solid session'),
    pt('watch-section-level-heavy', 'heavy session'),
  ] as const;

  const longestFrom = longest ? formatDay(longest.from, locale, refYear).toLowerCase() : '';
  const longestTo = longest ? formatDay(longest.to, locale, refYear).toLowerCase() : '';
  let streakSub = longest
    ? pt('watch-section-longest-sub', `longest · ${longestFrom} to ${longestTo}`, {
        from: longestFrom,
        to: longestTo,
      })
    : pt('watch-section-no-streak', 'no streak yet');
  if (hoverIdx !== null && hoverIdx >= 0 && hoverIdx < view.grid.length) {
    const daysAgo = view.grid.length - 1 - hoverIdx;
    const dayLabel =
      daysAgo === 0
        ? pt('watch-section-today', 'today')
        : formatDay(shiftIsoDay(view.today, -daysAgo), locale, refYear).toLowerCase();
    const level = Math.max(0, Math.min(3, view.grid[hoverIdx] ?? 0));
    const levelText = levelCopy[level];
    const inStreak = currentDays > 0 && hoverIdx >= activeStart && level > 0;
    streakSub = inStreak
      ? pt('watch-section-hover-day-streak', `${dayLabel} · ${levelText} · in streak`, {
          day: dayLabel,
          level: levelText,
        })
      : pt('watch-section-hover-day', `${dayLabel} · ${levelText}`, {
          day: dayLabel,
          level: levelText,
        });
  }
  const longestDays = longest ? longest.days : 0;

  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head
        mark={<Flame size={16} strokeWidth={2.3} color="var(--sn-watch-orange)" />}
        title={pt('watch-section-streaks', 'Streaks')}
        fact={pt('watch-section-days-in-a-row', 'days in a row with a stream')}
        lock
      />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--sn-watch-t1)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
          {longestDays}
        </span>
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--sn-watch-t3)' }}>
          {pt('watch-section-day-unit', longestDays === 1 ? 'day' : 'days', { count: longestDays })}
        </span>
      </div>
      <Mono style={{ marginTop: 4, color: hoverIdx !== null ? 'var(--sn-watch-orange)' : undefined }}>
        {streakSub}
      </Mono>
      <div style={{ marginTop: 14 }}>
        <StreakDots grid={view.grid} currentDays={currentDays} w={232} hoverIdx={hoverIdx} onHoverIdx={setHoverIdx} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', marginTop: 10, gap: 6 }}>
        <Lock size={12} strokeWidth={2.4} color="var(--sn-watch-t3)" aria-label={pt('watch-section-only-you', 'Only you see this')} />
        <span style={{ fontSize: 13, color: 'var(--sn-watch-t2)' }}>
          {current
            ? renderBoldTagged(
                pt(
                  'watch-section-streak-counting',
                  current.days === 1 ? `<b>${current.days} day</b> and counting.` : `<b>${current.days} days</b> and counting.`,
                  { count: current.days },
                ),
              )
            : pt('watch-section-start-streak', 'Start a streak today.')}
        </span>
      </div>
    </Card>
  );
}

function MonthCard({ view, skin }: { view: WatchStatsView; skin: WatchSkin }) {
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const { cur, prev } = monthNames(view.today, locale, pt);
  const { lastMinutes, soFarMinutes, paceMinutes, delta } = view.month;
  const maxM = Math.max(lastMinutes, paceMinutes, soFarMinutes, 1);
  const refYear = view.today.slice(0, 4);
  const curLow = cur.toLowerCase();
  const todayFmt = formatDay(view.today, locale, refYear);
  const todayTime = formatMinutes(view.todayMinutes);

  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head
        mark={<TrendingUp size={16} strokeWidth={2.3} color="var(--sn-watch-green)" />}
        title={pt('watch-section-this-month', 'This month')}
        fact={pt('watch-section-month-so-far', `${curLow} so far`, { month: curLow })}
        lock
      />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        {delta !== undefined ? (
          <>
            <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--sn-watch-t1)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
              {delta >= 0 ? `+${delta}%` : `${delta}%`}
            </span>
            <Mono style={{ color: 'var(--sn-watch-t2)' }}>{pt('watch-section-on-pace', 'on pace')}</Mono>
          </>
        ) : (
          <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1.1 }}>
            {pt('watch-section-new-this-month', 'New this month')}
          </span>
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
        {pt('watch-section-day-alone', `${todayFmt} alone: ${todayTime}.`, { date: todayFmt, time: todayTime })}
      </span>
    </Card>
  );
}

function NextCard({ view, skin }: { view: WatchStatsView; skin: WatchSkin }) {
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  const next = view.next;
  if (next.kind === 'done') {
    return (
      <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
        <Head
          mark={<Sprout size={16} strokeWidth={2.3} color="var(--sn-watch-green)" />}
          title={pt('watch-section-next-up', 'Next up')}
          fact={pt('watch-section-hours-accolades', 'hours accolades')}
          lock
        />
        <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1.15 }}>
          {pt('watch-section-all-accolades', 'Every hours accolade is yours')}
        </span>
      </Card>
    );
  }
  const pct = Math.min(100, Math.round((next.have / Math.max(next.target, 1)) * 100));
  const remaining = Math.max(0, next.target - next.have);
  const targetFmt = formatNumber(next.target, locale);
  const haveFmt = formatNumber(next.have, locale);
  const remainingFmt = formatNumber(remaining, locale);
  const etaFmt = next.eta ? formatYearMonth(next.eta, locale) : '';
  return (
    <Card skin={skin} style={{ display: 'flex', flexDirection: 'column' }}>
      <Head
        mark={<Sprout size={16} strokeWidth={2.3} color="var(--sn-watch-green)" />}
        title={pt('watch-section-next-up', 'Next up')}
        fact={pt(
          'watch-section-accolade-hours',
          next.target === 1 ? `accolade · ${targetFmt} hour` : `accolade · ${targetFmt} hours`,
          { count: next.target, hours: targetFmt },
        )}
        lock
      />
      <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--sn-watch-t1)', lineHeight: 1 }}>{next.name}</span>
      <div style={{ marginTop: 14 }}>
        <FillRow
          skin={skin}
          label={pt('watch-section-of-hours', `${haveFmt} of ${targetFmt} h`, { have: haveFmt, target: targetFmt })}
          value={`${pct}%`}
          frac={next.have / Math.max(next.target, 1)}
          color="var(--sn-watch-green)"
          height={32}
        />
      </div>
      <Mono style={{ marginTop: 10 }}>
        {next.eta
          ? pt('watch-section-to-go-pace', `${remainingFmt} h to go · ${etaFmt} at your pace`, {
              hours: remainingFmt,
              month: etaFmt,
            })
          : pt('watch-section-to-go-no-pace', `${remainingFmt} h to go · No pace yet`, { hours: remainingFmt })}
      </Mono>
    </Card>
  );
}


function publicSubLine(view: PublicWatchView, locale: string, pt: PrimitiveTranslateFn): string {
  const parts: string[] = [];
  if (view.platforms?.length) {
    const n = view.platforms.length;
    parts.push(pt('watch-section-platforms', n === 1 ? `${n} platform` : `${n} platforms`, { count: n }));
  }
  if (view.channelCount !== undefined) {
    const n = view.channelCount;
    const shown = formatNumber(n, locale);
    parts.push(
      pt('watch-section-channel-count', n === 1 ? `${shown} channel` : `${shown} channels`, { count: n, shown }),
    );
  }
  if (view.since) {
    const date = formatDay(view.since, locale).toLowerCase();
    parts.push(pt('watch-section-since', `since ${date}`, { date }));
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
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  if (answer.state !== 'shown') return null;
  const view = answer.view;
  const showOwnerCards = mode === 'owner' && isOwnerView(view);
  const lockCopy = hoursPublic
    ? pt('watch-section-lock-public', 'only you see these · the rest shows on your profile')
    : pt('watch-section-lock-private', 'only you see these');
  const pubSub = publicSubLine(view, locale, pt);
  const showLongestFallback = mode === 'public' && !view.week && !!view.longest;

  return (
    <section className="sn-watch-root" data-skin={skin} data-mode={mode} data-cheap={cheap ? 'true' : undefined}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, padding: '0 4px 2px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {head === 'full' && (
            <span style={{ fontSize: 20, fontWeight: 750, letterSpacing: '-0.015em', color: 'var(--sn-watch-t1)' }}>
              {mode === 'owner'
                ? pt('watch-section-how-you-watch', 'How you watch')
                : name
                  ? pt('watch-section-how-name-watches', `How ${name} watches`, { name })
                  : pt('watch-section-how-they-watch', 'How they watch')}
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
