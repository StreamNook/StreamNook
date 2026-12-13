// @vitest-environment happy-dom
// A hidden window draws no frames, so rows past a list's cap must leave without
// waiting for an exit animation that can never end.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, MotionGlobalConfig, motion } from 'framer-motion';
import { afterEach, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const frames = vi.hoisted(() => {
  const held = { on: false };
  const real = globalThis.requestAnimationFrame?.bind(globalThis);
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) =>
    held.on ? 0 : real ? real(cb) : setTimeout(() => cb(Date.now()), 4)) as typeof requestAnimationFrame;
  return held;
});
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({ listen: vi.fn(async () => () => {}) }),
}));
vi.mock('../themes/nookmas/useMotionMode', () => ({ useMotionMode: () => 'full' }));

import { MotionScope } from './MotionScope';

let visibility: DocumentVisibilityState = 'visible';
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
const setVisibility = (next: DocumentVisibilityState) =>
  act(async () => {
    visibility = next;
    frames.on = next === 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
  });

const List = ({ rows }: { rows: number[] }) => (
  <MotionScope>
    <AnimatePresence initial={false}>
      {rows.map((n) => (
        <motion.div key={n} data-row={n} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      ))}
    </AnimatePresence>
  </MotionScope>
);

afterEach(() => {
  visibility = 'visible';
  frames.on = false;
});

it('rows past the cap leave a hidden window, and animate again once it is back', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const show = async (from: number) => {
    await act(async () => root.render(<List rows={Array.from({ length: 10 }, (_, i) => from + i)} />));
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  };
  await show(0);
  await setVisibility('hidden');
  for (let from = 10; from <= 200; from += 10) await show(from);
  expect(host.querySelectorAll('[data-row]').length).toBe(10);
  expect(host.querySelector('[data-row="209"]')).not.toBeNull();

  await setVisibility('visible');
  expect(MotionGlobalConfig.skipAnimations).toBe(false);
  await act(async () => root.unmount());
  host.remove();
});

it('a window that has not been shown yet keeps its opening animations', async () => {
  await setVisibility('hidden');
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(<List rows={[1]} />));
  expect(MotionGlobalConfig.skipAnimations).toBe(false);
  await setVisibility('visible');
  await setVisibility('hidden');
  expect(MotionGlobalConfig.skipAnimations).toBe(true);
  await act(async () => root.unmount());
  expect(MotionGlobalConfig.skipAnimations).toBe(false);
});
