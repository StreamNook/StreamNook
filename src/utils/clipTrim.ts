// The clip editor's trim rule, ported from Rust `services/clip_trim.rs` for the
// per-frame drag (an invoke per pointer move would lag the handle). Rust owns the
// rule and settles everything the editor sends; this port and the iPhone's are
// pinned to the same cases in `clipTrim.fixture.json`. Bounds are an explicit
// max then min, never a clamp helper, so crossed bounds behave as in Rust.

export const MIN_SECONDS = 5;
export const MAX_SECONDS = 60;
export const DEFAULT_SECONDS = 30;
/** How far outside the selection a grip still takes a touch (px). */
export const GRIP_ZONE = 36;
/** The longest title, in UTF-16 units. */
export const TITLE_UTF16 = 100;

export type Grip = 'start' | 'end' | 'body' | 'track';

export function defaultSelection(window: number): [number, number] {
  const len = Math.min(DEFAULT_SECONDS, window);
  return [window - len, window];
}

/** `[start, length]` made valid for the window, or null. */
export function settle(start: number, length: number, window: number): [number, number] | null {
  if (!Number.isFinite(start) || !Number.isFinite(length) || !Number.isFinite(window) || window < MIN_SECONDS) {
    return null;
  }
  const len = Math.min(Math.max(length, MIN_SECONDS), Math.min(MAX_SECONDS, window));
  const s = Math.min(Math.max(start, 0), window - len);
  return [s, len];
}

/** Where a drag of `delta` seconds on `grip` leaves `[s0, e0]`: `[start, end]`. */
export function drag(grip: Grip, s0: number, e0: number, delta: number, window: number): [number, number] {
  if (!Number.isFinite(delta)) return [s0, e0];
  switch (grip) {
    case 'start': {
      const s = Math.max(Math.min(s0 + delta, e0 - MIN_SECONDS), Math.max(e0 - MAX_SECONDS, 0));
      return e0 - s < MIN_SECONDS ? [Math.max(e0 - MIN_SECONDS, 0), e0] : [s, e0];
    }
    case 'end': {
      const e = Math.min(Math.max(Math.min(e0 + delta, s0 + MAX_SECONDS), s0 + MIN_SECONDS), window);
      return [s0, e];
    }
    case 'body': {
      const len = e0 - s0;
      const s = Math.max(Math.min(s0 + delta, window - len), 0);
      return [s, Math.min(s + len, window)];
    }
    default:
      return [s0, e0];
  }
}

/** What a touch at `x` takes; the grips sit outside the selection. */
export function gripAt(x: number, startX: number, endX: number): Grip {
  if (x >= startX && x <= endX) return 'body';
  if (x < startX && x >= startX - GRIP_ZONE) return 'start';
  if (x > endX && x <= endX + GRIP_ZONE) return 'end';
  return 'track';
}

function clock(t: number): string {
  const whole = Math.floor(Math.max(0, t));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** "0:22 to 0:51 · 28.9s". */
export function selectionLabel(start: number, end: number): string {
  const tenths = Math.floor(Math.max(0, end - start) * 10 + 0.5);
  return `${clock(start)} to ${clock(end)} · ${Math.floor(tenths / 10)}.${tenths % 10}s`;
}

// Unicode White_Space, the set Rust's char::is_whitespace tests.
function isWhiteSpace(cp: number): boolean {
  return (
    (cp >= 0x09 && cp <= 0x0d) ||
    cp === 0x20 ||
    cp === 0x85 ||
    cp === 0xa0 ||
    cp === 0x1680 ||
    (cp >= 0x2000 && cp <= 0x200a) ||
    cp === 0x2028 ||
    cp === 0x2029 ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x3000
  );
}

// The invisible characters Rust's is_default_ignorable lists.
function isDefaultIgnorable(cp: number): boolean {
  return (
    cp === 0xad ||
    cp === 0x34f ||
    cp === 0x61c ||
    cp === 0x115f ||
    cp === 0x1160 ||
    cp === 0x17b4 ||
    cp === 0x17b5 ||
    (cp >= 0x180b && cp <= 0x180f) ||
    (cp >= 0x200b && cp <= 0x200f) ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2060 && cp <= 0x206f) ||
    cp === 0x3164 ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    cp === 0xfeff ||
    cp === 0xffa0
  );
}

type Segmenter = { segment(input: string): Iterable<{ segment: string }> };

let segmenter: Segmenter | null | undefined;

/** Whole characters as people see them; code points on an engine without Intl.Segmenter. */
function graphemes(text: string): Iterable<string> {
  if (segmenter === undefined) {
    const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => Segmenter })
      .Segmenter;
    segmenter = Seg ? new Seg(undefined, { granularity: 'grapheme' }) : null;
  }
  if (!segmenter) return Array.from(text);
  const s = segmenter;
  return (function* () {
    for (const part of s.segment(text)) yield part.segment;
  })();
}

/** The longest start of `raw` within the title limit, never splitting a character. */
export function titleCut(raw: string): string {
  let out = '';
  let used = 0;
  for (const g of graphemes(raw)) {
    const n = g.length;
    if (used + n <= TITLE_UTF16) {
      out += g;
      used += n;
      continue;
    }
    if (n > TITLE_UTF16) {
      for (const c of Array.from(g)) {
        if (used + c.length > TITLE_UTF16) break;
        out += c;
        used += c.length;
      }
    }
    break;
  }
  return out;
}

/** The title a clip is made with (Rust applies the same at finish). */
export function clipTitle(raw: string): string {
  let out = '';
  let space = false;
  for (const c of Array.from(raw)) {
    const cp = c.codePointAt(0) ?? 0;
    if (isWhiteSpace(cp)) {
      space = true;
      continue;
    }
    if (space && out.length > 0) out += ' ';
    space = false;
    out += c;
  }
  // Spaces between invisible characters are no title either.
  if (Array.from(out).every((c) => c === ' ' || isDefaultIgnorable(c.codePointAt(0) ?? 0))) return '';
  const cut = Array.from(titleCut(out));
  while (cut.length > 0 && isWhiteSpace(cut[cut.length - 1].codePointAt(0) ?? 0)) cut.pop();
  return cut.join('');
}
