// How a reply is drawn in chat and in the composer, as one thread line
// (styles/replyThread.css). Presentation only: Rust stamps what a reply
// answers (`reply_info`, its parent's name and color); this decides how the
// rows around it are drawn and runs the few pointer-driven effects.
//
// Kept in TS because it reads the drawn list (which rows sit next to each
// other once filters ran, ChatMessageList) and the page's own elements.
import { boundedAdd, boundedSet } from '../../utils/boundedMap';
import { isThemeDark } from '../../themes';

/** How the list drew one row's place in a reply thread. */
export interface ThreadLook {
  /** A reply to this row sits right under it, joined by a rail. */
  down: boolean;
  /** This reply answers the row right above it, so it draws no quote. */
  joinsAbove: boolean;
  /** The answered message was deleted or its author timed out or banned. */
  parentGone: boolean;
}

export const sameThreadLook = (a: ThreadLook | undefined, b: ThreadLook | undefined): boolean =>
  a === b || (!!a && !!b && a.down === b.down && a.joinsAbove === b.joinsAbove && a.parentGone === b.parentGone);

const DECIDED_MAX = 4000;
const joined = new Map<string, boolean>();

/**
 * Whether a reply joins the row drawn right above it with a rail instead of
 * repeating that row as a quote. Decided once, the first time the reply is
 * drawn, and kept: a row never changes height under someone reading it, and a
 * later reply to the same message (with other rows between) keeps its quote.
 */
export function decideThreadJoin(replyId: string, parentId: string, rowAboveId: string | undefined): boolean {
  const known = joined.get(replyId);
  if (known !== undefined) return known;
  const join = !!parentId && parentId === rowAboveId;
  boundedSet(joined, replyId, join, DECIDED_MAX);
  return join;
}

const ARRIVAL_WINDOW_MS = 2500;
const BUSY_PER_SECOND = 3;
const arrived = new Set<string>();
const recentArrivals: number[] = [];

/**
 * True once for a reply that just landed live, so its line draws in. Rows from
 * history, rows seen before (a list redrawn on a channel switch) and every
 * reply while chat runs faster than a few a second appear already drawn.
 */
export function isFreshArrival(id: string, sentAtMs: number, fromHistory: boolean): boolean {
  if (!id || fromHistory || arrived.has(id)) return false;
  boundedAdd(arrived, id, DECIDED_MAX);
  const now = Date.now();
  if (!(sentAtMs > 0) || now - sentAtMs > ARRIVAL_WINDOW_MS) return false;
  while (recentArrivals.length > 0 && now - recentArrivals[0] > 1000) recentArrivals.shift();
  recentArrivals.push(now);
  return recentArrivals.length <= BUSY_PER_SECOND;
}

const hexRgb = (h: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const luminance = ([r, g, b]: number[]) => {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
};

const inkCache = new Map<string, string>();

/**
 * The quoted author's color for the small quote and the reply bar: on a dark
 * theme softened toward the text color so a quote stays a step quieter than a
 * row's own name, on a light one darkened at the same hue until it reads at
 * 4.5:1 on the chat background.
 */
export function quoteInk(color: string | undefined, background: string): string | undefined {
  const rgb = color ? hexRgb(color) : null;
  if (!rgb) return undefined;
  const bg = hexRgb(background) ?? (isThemeDark() ? [17, 17, 19] : [255, 255, 255]);
  const key = `${color}|${bg.join(',')}`;
  const hit = inkCache.get(key);
  if (hit) return hit;
  let ink: string;
  if (luminance(bg) < 0.4) {
    ink = `color-mix(in srgb, ${color} 78%, var(--color-text-primary))`;
  } else {
    let out = rgb;
    for (let k = 1; k > 0.05 && contrast(out, bg) < 4.7; k -= 0.04) {
      out = rgb.map((v) => Math.round(v * k)) as typeof rgb;
    }
    ink = `rgb(${out.join(',')})`;
  }
  boundedSet(inkCache, key, ink, 500);
  return ink;
}

/**
 * The message box's edge color while a reply is being written: the answered
 * author's color, except a red one, which would read as an error there.
 */
export function replyTint(color: string | undefined): string {
  const rgb = color ? hexRgb(color) : null;
  if (!rgb) return 'var(--color-accent)';
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.25) return color!;
  let hue: number;
  if (max === r) hue = ((g - b) / d) % 6;
  else if (max === g) hue = (b - r) / d + 2;
  else hue = (r - g) / d + 4;
  hue = (hue * 60 + 360) % 360;
  return hue < 18 || hue > 335 ? 'var(--color-accent)' : color!;
}

export const themeBackground = (): string =>
  typeof document === 'undefined' || typeof getComputedStyle !== 'function'
    ? ''
    : getComputedStyle(document.documentElement).getPropertyValue('--color-background').trim();

const LIGHT_DELAY_MS = 110;
let litRow: HTMLElement | null = null;
let litTimer: ReturnType<typeof setTimeout> | null = null;

function rowFor(from: Element, messageId: string): HTMLElement | null {
  const list = from.closest('[data-scroll-root]') ?? document;
  return list.querySelector<HTMLElement>(`.chat-message-row[data-message-id="${CSS.escape(messageId)}"]`);
}

/** Lights the message a reply answers while the reply is pointed at, after a
 *  short beat so sweeping the pointer across chat does not flicker. */
export function lightAnsweredRow(reply: Element, parentId: string, color: string | undefined): void {
  clearAnsweredRow();
  litTimer = setTimeout(() => {
    litTimer = null;
    const row = rowFor(reply, parentId);
    if (!row) return;
    row.style.setProperty('--sn-lit', color || 'var(--color-accent)');
    const dark = isThemeDark();
    row.style.setProperty('--sn-lit-wash', dark ? '9%' : '13%');
    row.style.setProperty('--sn-lit-ring', dark ? '16%' : '24%');
    row.setAttribute('data-sn-lit', '');
    litRow = row;
  }, LIGHT_DELAY_MS);
}

export function clearAnsweredRow(): void {
  if (litTimer) clearTimeout(litTimer);
  litTimer = null;
  if (litRow) {
    litRow.removeAttribute('data-sn-lit');
    litRow = null;
  }
}

const motionAllowed = () => {
  const root = document.documentElement;
  if (root.dataset.motion === 'off' || root.hasAttribute('data-sn-perf')) return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
};

function firstTextLine(row: Element, content: string): { node: Text; rect: DOMRect } | null {
  const want = content.trim().slice(0, 6);
  if (!want) return null;
  const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.textContent ?? '').trim();
    if (text.length > 1 && want.startsWith(text.slice(0, Math.min(6, text.length)))) {
      const range = document.createRange();
      range.selectNodeContents(n);
      const rect = range.getClientRects()[0];
      if (rect && rect.width > 0) return { node: n as Text, rect };
    }
  }
  return null;
}

/**
 * The answered words lift off their row as a small card and settle into the
 * reply bar's quote line. Runs once when a reply starts; nothing happens when
 * the row is not on screen, or under Motion Off or Performance mode.
 */
export function glideIntoReplyBar(messageId: string, content: string, quote: HTMLElement): void {
  if (!messageId || !motionAllowed()) return;
  const rows = document.querySelectorAll<HTMLElement>(`.chat-message-row[data-message-id="${CSS.escape(messageId)}"]`);
  const target = quote.getBoundingClientRect();
  let row: HTMLElement | null = null;
  let best = Infinity;
  rows.forEach((r) => {
    const box = r.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= window.innerHeight || box.right < target.left || box.left > target.right) return;
    const gap = Math.abs(target.top - box.bottom);
    if (gap < best) {
      best = gap;
      row = r;
    }
  });
  if (!row) return;
  const line = firstTextLine(row, content);
  if (!line) return;
  const src = line.node.parentElement;
  if (!src) return;
  const from = line.rect;
  const srcStyle = getComputedStyle(src);
  const fromSize = parseFloat(srcStyle.fontSize) || 14;
  const quoteStyle = getComputedStyle(quote);
  const k = (parseFloat(quoteStyle.fontSize) || 12) / fromSize;
  const dark = isThemeDark();
  const fill = dark ? 'rgb(31,31,33)' : 'rgb(255,255,255)';
  const clear = dark ? 'rgba(31,31,33,0)' : 'rgba(255,255,255,0)';
  const ring = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
  const lifted = `0 14px 28px -8px rgba(0,0,0,0.6), 0 0 0 1px ${ring}`;
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.textContent = (line.node.textContent ?? '').trim();
  Object.assign(ghost.style, {
    position: 'fixed',
    left: `${from.left - 6}px`,
    top: `${from.top - 2}px`,
    margin: '0',
    padding: '2px 6px',
    borderRadius: '8px',
    backgroundColor: fill,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    zIndex: '2147483000',
    overflow: 'hidden',
    fontFamily: srcStyle.fontFamily,
    fontWeight: srcStyle.fontWeight,
    fontSize: `${fromSize}px`,
    lineHeight: `${from.height}px`,
    color: srcStyle.color,
    transformOrigin: '0 0',
    width: `${Math.min(from.width, target.width / k) + 12}px`,
    maskImage: 'linear-gradient(to right, #000 calc(100% - 24px), transparent)',
    webkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 24px), transparent)',
  } as Partial<CSSStyleDeclaration>);
  document.body.appendChild(ghost);
  quote.style.opacity = '0';
  const dx = target.left - from.left + 6 - 6 * k;
  const dy = target.top - from.top + 2 - 2 * k - (from.height * k - target.height) / 2;
  const flight = ghost.animate(
    [
      { transform: 'translate(0,0) scale(1)', color: srcStyle.color, backgroundColor: fill, boxShadow: `0 0 0 0 rgba(0,0,0,0), 0 0 0 1px ${ring}`, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      { offset: 0.16, transform: 'translate(0,-2px) scale(1.03)', color: srcStyle.color, backgroundColor: fill, boxShadow: lifted, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
      { offset: 0.8, backgroundColor: fill, boxShadow: lifted },
      { transform: `translate(${dx}px, ${dy}px) scale(${k})`, color: quoteStyle.color, backgroundColor: clear, boxShadow: '0 0 0 0 rgba(0,0,0,0), 0 0 0 0 rgba(0,0,0,0)' },
    ],
    { duration: 440, delay: 40, fill: 'both' },
  );
  const land = () => {
    quote.style.transition = 'opacity 120ms';
    quote.style.opacity = '';
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).onfinish = () => ghost.remove();
  };
  flight.onfinish = land;
  flight.oncancel = () => {
    quote.style.opacity = '';
    ghost.remove();
  };
}
