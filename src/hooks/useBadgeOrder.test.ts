// SN-296: the badge order selector hands every non-row surface one rank object
// per resolved order, so a settings reread with an unchanged order re-renders
// none of them.
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from '../stores/AppStore';
import { selectBadgeOrderRank } from './useBadgeOrder';
import { BADGE_TIER_DEFAULT_ORDER, DEFAULT_BADGE_ORDER_RANK, moveTier } from '../utils/badgeOrder';
import type { Settings } from '../types';

/** Puts `order` in the store as a settings reread would (a new settings object), and selects. */
function reread(order: string[] | undefined) {
  const settings = useAppStore.getState().settings;
  useAppStore.setState({
    settings: { ...settings, chat_design: { ...settings.chat_design, badge_order: order } } as unknown as Settings,
  });
  return selectBadgeOrderRank(useAppStore.getState());
}

describe('selectBadgeOrderRank', () => {
  // Fails without the change: there is no selector (and a plain array selector
  // would hand every subscriber a new value on every reread).
  it('a reread with an equal new array gives the same object', () => {
    const first = reread(['streamnook', 'platform']);
    const again = reread(['streamnook', 'platform']);
    expect(again).toBe(first);
    expect(first.order[0]).toBe('streamnook');
  });

  it('a changed order gives a new object', () => {
    const first = reread(['streamnook', 'platform']);
    const moved = reread(moveTier(BADGE_TIER_DEFAULT_ORDER, '7tv', 0));
    expect(moved).not.toBe(first);
    expect(moved.order[0]).toBe('7tv');
  });

  it('no saved order is the default rank', () => {
    expect(reread(undefined)).toBe(DEFAULT_BADGE_ORDER_RANK);
    expect(reread([])).toBe(DEFAULT_BADGE_ORDER_RANK);
  });
});
