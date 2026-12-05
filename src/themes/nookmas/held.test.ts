// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
import { nookLive } from './held';

const BASE = {
  hidden: false,
  away: false,
  lowPower: false,
  motionMode: 'full' as const,
  seen: true,
  stageShown: true,
};

describe('nookLive', () => {
  it('is live only when every condition clears and holds on any single condition', () => {
    expect(nookLive(BASE)).toBe(true);
    expect(nookLive({ ...BASE, hidden: true })).toBe(false);
    expect(nookLive({ ...BASE, away: true })).toBe(false);
    expect(nookLive({ ...BASE, lowPower: true })).toBe(false);
    expect(nookLive({ ...BASE, motionMode: 'reduced' })).toBe(false);
    expect(nookLive({ ...BASE, motionMode: 'off' })).toBe(false);
    expect(nookLive({ ...BASE, seen: false })).toBe(false);
    expect(nookLive({ ...BASE, stageShown: false })).toBe(false);
  });
});
