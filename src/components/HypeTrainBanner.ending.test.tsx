// @vitest-environment happy-dom
// How a train ends and levels up on the bar, with the answers recorded from live trains:
// an empty bar is never a new level, and only Rust takes a running train down.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('./ConfettiBurst', () => ({ default: () => null }));

import HypeTrainBanner from './HypeTrainBanner';
import type { HypeTrainData } from '../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOW = Date.parse('2026-12-12T23:00:00Z');
const train = (o: Partial<HypeTrainData>): HypeTrainData => ({
  id: 't1',
  broadcaster_user_id: '1',
  broadcaster_user_login: 'chan',
  broadcaster_user_name: 'Chan',
  level: 13,
  total: 76120,
  progress: 11820,
  goal: 14700,
  top_contributions: [],
  started_at: new Date(NOW - 600_000).toISOString(),
  expires_at: new Date(NOW + 60_000).toISOString(),
  ...o,
});

let host: HTMLDivElement;
let root: Root;
const onLevelUp = vi.fn();
const onExpire = vi.fn();
const draw = (o: Partial<HypeTrainData>) =>
  act(async () => root.render(<HypeTrainBanner train={train(o)} onLevelUp={onLevelUp} onExpire={onExpire} />));

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  onLevelUp.mockClear();
  onExpire.mockClear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

it('never celebrates progress that only fell away', async () => {
  await draw({});
  await draw({ progress: 0, goal: 0, expires_at: '' });
  expect(onLevelUp).not.toHaveBeenCalled();
});

it('celebrates a jump of several levels once, at the level it reached', async () => {
  await draw({});
  await draw({ level: 16, progress: 10460, goal: 22400, total: 126260 });
  await draw({ level: 16, progress: 11460, goal: 22400, total: 127260 });
  expect(onLevelUp).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain('16');
});

it('holds at 0:00 for Rust to say how it went, and gives up only long after', async () => {
  await draw({ expires_at: new Date(NOW + 2_000).toISOString() });
  await act(async () => vi.advanceTimersByTime(4_000));
  expect(host.textContent).toContain('0:00');
  expect(onExpire).not.toHaveBeenCalled();
  await act(async () => vi.advanceTimersByTime(9_000));
  expect(onExpire).toHaveBeenCalled();
});
