// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { glideFrom, pictureBox, slideFrom, useChatPanelSlide } from './useChatPanelSlide';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const started: { from: unknown; end: () => void; cancel: ReturnType<typeof vi.fn> }[] = [];
let commits = 0;
let host: HTMLDivElement;
let root: Root;

function Chat({ open, instant }: { open: boolean; instant?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useChatPanelSlide(ref, { open, edge: 'right', instant, glideVideo: false });
  commits += 1;
  return (
    <div ref={ref} data-testid="chat" style={{ width: open ? 'auto' : 0, overflow: 'hidden' }}>
      <div />
    </div>
  );
}
const draw = (open: boolean, instant?: boolean) => act(async () => root.render(<Chat open={open} instant={instant} />));
const chat = () => host.querySelector<HTMLElement>('[data-testid="chat"]')!;

beforeEach(() => {
  started.length = 0;
  commits = 0;
  document.documentElement.dataset.motion = 'full';
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400);
  HTMLElement.prototype.animate = function (frames: Keyframe[]) {
    const run = { onfinish: null as null | (() => void), cancel: vi.fn() };
    started.push({ from: frames[0].transform, end: () => run.onfinish?.(), cancel: run.cancel });
    return run as unknown as Animation;
  } as typeof HTMLElement.prototype.animate;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.motion;
});

describe('chat opening and closing', () => {
  it('gives up its width in one step and leaves as a transform', async () => {
    await draw(true);
    started[0].end();
    commits = 0;
    await draw(false);
    expect(chat().style.width).toBe('0px');
    expect(started[1].from).toBe('translateX(-400px)');
    expect(chat().style.overflow).toBe('visible');
    started[1].end();
    expect(chat().style.overflow).toBe('hidden');
    expect(chat().style.visibility).toBe('hidden');
    expect(commits).toBe(1);
  });

  it('comes back from outside its edge, visible from the first frame', async () => {
    await draw(false);
    await draw(true);
    expect(started.at(-1)!.from).toBe('translateX(400px)');
    expect(chat().style.visibility).toBe('');
  });

  it('a press mid-slide turns it around instead of stacking slides', async () => {
    await draw(true);
    await draw(false);
    expect(started[0].cancel).toHaveBeenCalled();
    expect(started).toHaveLength(2);
  });

  it('does not slide when the layout change is instant or Motion is off', async () => {
    await draw(true, true);
    document.documentElement.dataset.motion = 'off';
    await draw(false);
    expect(started).toHaveLength(0);
    expect(chat().style.visibility).toBe('hidden');
  });
});

describe('where things start from', () => {
  it('slides in from the edge chat is docked to', () => {
    expect(slideFrom('right', true, 400)).toBe('translateX(400px)');
    expect(slideFrom('left', true, 400)).toBe('translateX(-400px)');
    expect(slideFrom('left', false, 400)).toBe('translateX(400px)');
    expect(slideFrom('bottom', true, 300)).toBe('translateY(300px)');
  });

  it('starts the picture exactly where it was drawn before', () => {
    const was = pictureBox({ x: 0, y: 0, width: 1600, height: 900 }, 1920, 1080);
    const now = pictureBox({ x: 0, y: 0, width: 1200, height: 900 }, 1920, 1080);
    expect(now).toEqual({ x: 0, y: 112.5, width: 1200, height: 675 });
    expect(glideFrom(was, now)).toBe(`translate(200px, 0px) scale(${1600 / 1200})`);
  });
});
