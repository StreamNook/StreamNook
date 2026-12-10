// @vitest-environment happy-dom
// Run with: npm test
//
// SN-299: the hover pause chip says why chat holds still, drains the time left
// in step with the Motion setting, and resumes on a click.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

import { HoverPauseChip } from './HoverPauseChip';
import { createHoverPause } from '../../utils/hoverPause';

/** A controller on a fake clock, frozen by `move`. */
function driven() {
  let t = 0;
  const c = createHoverPause({ now: () => t, every: () => () => {} });
  c.connect({ freeze: () => true, unfreeze: () => {} });
  c.configure({ mode: 'hover', resumeMs: 750, holdWhileHovered: false });
  return { c, at: (ms: number) => (t = ms) };
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  delete document.documentElement.dataset.motion;
  vi.restoreAllMocks();
});

const mount = (c: ReturnType<typeof driven>['c']) => act(() => root.render(<HoverPauseChip controller={c} />));
const chip = () => host.querySelector('.sn-hover-chip') as HTMLButtonElement | null;
const label = () => host.querySelector('.sn-hover-chip-label:not(.invisible)')?.textContent;

describe('what the chip says', () => {
  // Fails if the server render (React 19 markup tests) draws a chip or throws.
  it('draws nothing on the server', () => {
    const { c } = driven();
    c.move(1, 1);
    expect(renderToStaticMarkup(<HoverPauseChip controller={c} />)).toBe('');
  });

  // Fails without the chip, or with the wrong words for a reason.
  it('names the reason, keeps a press quiet, and resumes on a click', () => {
    const d = driven();
    mount(d.c);
    expect(chip()).toBeNull();
    act(() => d.c.move(1, 1));
    expect(label()).toBe('Paused on hover');
    act(() => d.c.hold('card'));
    expect(label()).toBe('Taking action');
    act(() => d.c.release('card'));
    act(() => d.c.hold('press'));
    expect(label()).toBe('Paused on hover');
    expect(host.querySelector('.sn-hover-chip-track')).toBeNull();
    const resume = vi.spyOn(d.c, 'resumeClick');
    act(() => chip()!.click());
    expect(resume).toHaveBeenCalledTimes(1);
    expect(chip()).toBeNull();
  });
});

describe('the drain', () => {
  const realAnimate = Element.prototype.animate;
  let runs: Array<{ keyframes: Keyframe[]; options: KeyframeAnimationOptions; cancel: ReturnType<typeof vi.fn> }>;

  beforeEach(() => {
    runs = [];
    Element.prototype.animate = function (keyframes: Keyframe[], options: KeyframeAnimationOptions) {
      const run = { keyframes, options, cancel: vi.fn() };
      runs.push(run);
      return run as unknown as Animation;
    } as unknown as typeof Element.prototype.animate;
    vi.spyOn(performance, 'now').mockReturnValue(1150);
  });

  afterEach(() => {
    Element.prototype.animate = realAnimate;
  });

  /** Frozen at 1000 and left at once: the countdown runs from 1000 for 750 ms. */
  const counting = () => {
    const d = driven();
    d.at(1000);
    d.c.move(1, 1);
    d.c.leave();
    return d;
  };
  const shrink = () => runs.find((r) => r.keyframes[0]?.transform === 'scaleX(1)');
  const fade = () => runs.find((r) => r.keyframes[0]?.opacity === 1);
  const trackIn = () => runs.find((r) => r.keyframes[0]?.opacity === 0);

  // Fails if the drain pops in empty, restarts full, or ignores the time already gone.
  it('shrinks the fill from where it is under Full motion, and fades the track in', () => {
    for (const motion of ['full', undefined]) {
      runs = [];
      if (motion) document.documentElement.dataset.motion = motion;
      else delete document.documentElement.dataset.motion;
      const d = counting();
      mount(d.c);
      expect(shrink()?.options, String(motion)).toEqual({ duration: 750, delay: -150, easing: 'linear', fill: 'forwards' });
      expect(trackIn()?.options).toEqual({ duration: 150, fill: 'backwards' });
      act(() => root.render(<span />));
    }
  });

  // Fails if the drain moves under Reduced motion.
  it('fades the fill out instead under Reduced motion', () => {
    document.documentElement.dataset.motion = 'reduced';
    mount(counting().c);
    expect(shrink()).toBeUndefined();
    expect(fade()?.options).toEqual({ duration: 750, delay: -150, easing: 'linear', fill: 'forwards' });
  });

  // Fails if Off motion still animates, or collapses the bar to empty at once.
  it('draws no drain under Off motion', () => {
    document.documentElement.dataset.motion = 'off';
    mount(counting().c);
    expect(runs).toEqual([]);
    expect((host.querySelector('.sn-hover-chip-track') as HTMLElement).style.display).toBe('none');
    expect(label()).toBe('Paused on hover');
  });

  // Fails if a new delay keeps draining on the old one.
  it('cancels and restarts the drain when the delay changes', () => {
    const d = counting();
    mount(d.c);
    const first = runs.slice();
    act(() => d.c.configure({ mode: 'hover', resumeMs: 2500, holdWhileHovered: false }));
    for (const run of first) expect(run.cancel).toHaveBeenCalledTimes(1);
    expect(runs.filter((r) => r.keyframes[0]?.transform === 'scaleX(1)').at(-1)?.options.duration).toBe(2500);
  });
});
