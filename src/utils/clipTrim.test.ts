import { describe, expect, it } from 'vitest';
import fixture from './clipTrim.fixture.json';
import { clipTitle, defaultSelection, drag, gripAt, selectionLabel, settle, titleCut, type Grip } from './clipTrim';

// The same cases Rust `services/clip_trim.rs` and the iPhone's ClipTrimTests read.

type Num = number | string;
type Text = string | [string, number][];

function num(v: Num): number {
  if (typeof v === 'number') return v;
  if (v === 'inf') return Infinity;
  if (v === '-inf') return -Infinity;
  if (v === 'nan') return NaN;
  throw new Error(`not a fixture number: ${v}`);
}

function text(v: Text): string {
  return typeof v === 'string' ? v : v.map(([piece, times]) => piece.repeat(times)).join('');
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9;

describe('clip trim rule (shared fixture)', () => {
  it('default selection', () => {
    for (const c of fixture.default) {
      const [s, e] = defaultSelection(num(c.window));
      expect(close(s, num(c.want[0])) && close(e, num(c.want[1])), JSON.stringify(c)).toBe(true);
    }
  });

  it('settle', () => {
    for (const c of fixture.settle) {
      const got = settle(num(c.start), num(c.length), num(c.window));
      if (c.want === null) {
        expect(got, JSON.stringify(c)).toBeNull();
      } else {
        expect(got, JSON.stringify(c)).not.toBeNull();
        expect(close(got![0], num(c.want[0])) && close(got![1], num(c.want[1])), JSON.stringify(c)).toBe(true);
      }
    }
  });

  it('drag', () => {
    for (const c of fixture.drag) {
      const [s, e] = drag(c.grip as Grip, num(c.s0), num(c.e0), num(c.delta as Num), num(c.window));
      expect(close(s, num(c.want[0])) && close(e, num(c.want[1])), JSON.stringify(c)).toBe(true);
    }
  });

  it('grip at', () => {
    for (const c of fixture.gripAt) {
      expect(gripAt(c.x, c.startX, c.endX), JSON.stringify(c)).toBe(c.want);
    }
  });

  it('label', () => {
    for (const c of fixture.label) {
      expect(selectionLabel(c.start, c.end)).toBe(c.want);
    }
  });

  it('title cut and title', () => {
    for (const c of fixture.titleCut) {
      const got = titleCut(text(c.raw as Text));
      expect(got).toBe(text(c.want as Text));
      expect(got.length).toBeLessThanOrEqual(100);
    }
    for (const c of fixture.title) {
      expect(clipTitle(text(c.raw as Text))).toBe(text(c.want as Text));
    }
  });
});
