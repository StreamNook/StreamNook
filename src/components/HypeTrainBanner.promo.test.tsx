// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const openExternalMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('framer-motion', async () => {
  const React = await import('react');
  const strip = (props: Record<string, unknown>) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(props)) {
      if (!['initial', 'animate', 'exit', 'transition', 'variants', 'layout', 'layoutId'].includes(k)) {
        out[k] = v;
      }
    }
    return out;
  };
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    motion: {
      div: ({ children, ...p }: Record<string, unknown> & { children?: React.ReactNode }) =>
        React.createElement('div', strip(p), children),
      span: ({ children, ...p }: Record<string, unknown> & { children?: React.ReactNode }) =>
        React.createElement('span', strip(p), children),
    },
  };
});
vi.mock('./ConfettiBurst', () => ({ default: () => null }));
vi.mock('../utils/openExternal', () => ({ openExternal: openExternalMock }));

import HypeTrainBanner from './HypeTrainBanner';
import type { HypeTrainData, PromoLevelReward, PromoTrainDetails } from '../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOW = Date.parse('2026-12-18T08:15:00Z');

function makeRewards(currentLevel: number, eligible: boolean): PromoLevelReward[] {
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => {
    const unlocked = currentLevel >= level;
    const claimed = unlocked && eligible;
    const isBadgeLevel = level === 1 || level === 6 || level === 9;
    return {
      level,
      unlocked,
      claimed,
      badges: isBadgeLevel
        ? [
            {
              id: String(level),
              set_id: 'bonus-round-2026',
              title: level === 1 ? 'Epic Gifter' : level === 6 ? 'Ultra Gifter' : 'Ultimate Gifter',
              description: null,
              image_url: `https://static-cdn.jtvnw.net/badges/v1/bonus-${level}/2`,
            },
          ]
        : [],
      emotes: [
        {
          id: `30595415${level}`,
          token: `BonusEmote${level}`,
          image_url: `https://static-cdn.jtvnw.net/emoticons/v2/30595415${level}/default/dark/2.0`,
        },
      ],
    };
  });
}

function makePromoTrain(promoOverrides: Partial<PromoTrainDetails> = {}): HypeTrainData {
  const level = promoOverrides.level ?? 6;
  const eligible = promoOverrides.is_eligible_for_rewards === true;
  return {
    id: 'bonus-1',
    broadcaster_user_id: '150731000',
    broadcaster_user_login: 'shroud',
    broadcaster_user_name: 'shroud',
    level,
    total: 18500,
    progress: 1250,
    goal: 3000,
    top_contributions: [],
    started_at: new Date(NOW - 120_000).toISOString(),
    expires_at: new Date(NOW + 180_000).toISOString(),
    look: {
      kind: 'promo',
      theme: null,
      shared: false,
      all_time_high: false,
      treasure: null,
      name: 'Bonus Round',
      short_name: 'Bonus',
      kickoff: null,
      treasure_words: null,
      bar_name: 'Bonus Round',
      bar_name_short: 'Bonus',
      treasure_short: null,
      palette: {
        fill: ['#7c3aed', '#38bdf8', '#ec4899', '#38bdf8', '#7c3aed'],
        accent: '#c084fc',
        badge: '#a855f7',
      },
      icon: null,
      trophy_icon: null,
      channel_color: '#9146FF',
    },
    promo: {
      level,
      progression: 1250,
      goal: 3000,
      gifts_to_next: 4,
      is_eligible_for_rewards: eligible,
      rewards: makeRewards(level, eligible),
      top_gifters: [
        { rank: 1, score: 25, login: 'alice', display_name: 'Alice' },
        { rank: 2, score: 10, login: 'bob', display_name: 'Bob' },
      ],
      discount_percent: 35,
      ends_at: new Date(NOW + 180_000).toISOString(),
      ...promoOverrides,
    },
  };
}

describe('HypeTrainBanner Bonus Round 2026', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    openExternalMock.mockClear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => {
      vi.advanceTimersByTime(300);
      root.unmount();
    });
    host.remove();
    vi.useRealTimers();
  });

  it('shows condensed Bonus Round status and expands Levels 1-9 milestone counter with external links', async () => {
    await act(async () => {
      root.render(<HypeTrainBanner train={makePromoTrain({ level: 6, is_eligible_for_rewards: false })} />);
    });

    const card = host.querySelector('[data-promo]');
    expect(card).not.toBeNull();
    expect(card?.className).toContain('pointer-events-auto');
    expect(host.querySelector('[data-bonus-status="gift"]')?.textContent).toContain('L1-L6');
    expect(host.querySelector('[data-bonus-round-drawer]')).toBeNull();

    const toggle = host.querySelector<HTMLButtonElement>('button[aria-expanded="false"]');
    expect(toggle).not.toBeNull();
    await act(async () => {
      toggle!.click();
    });

    const drawer = host.querySelector('[data-bonus-round-drawer]');
    expect(drawer).not.toBeNull();
    expect(drawer?.textContent).toContain('Gift at least 1 community sub here');
    expect(drawer?.textContent).toContain('35% off gift subs');
    expect(drawer?.textContent).toContain('4 gifts to Level 7');
    expect(drawer?.textContent).toContain('Alice');

    const tiles = drawer!.querySelectorAll('[data-promo-level]');
    expect(tiles.length).toBe(9);
    expect(drawer!.querySelector('[data-promo-level="1"]')?.getAttribute('data-promo-state')).toBe('reached');
    expect(drawer!.querySelector('[data-promo-level="6"]')?.getAttribute('data-promo-state')).toBe('reached');
    expect(drawer!.querySelector('[data-promo-level="7"]')?.getAttribute('data-promo-state')).toBe('locked');
    expect(drawer!.querySelector('[data-promo-level="9"]')?.getAttribute('data-promo-state')).toBe('locked');

    const cta = drawer!.querySelector<HTMLButtonElement>('.bonus-round-cta');
    expect(cta).not.toBeNull();
    await act(async () => {
      cta!.click();
    });
    expect(openExternalMock).toHaveBeenCalledWith('https://www.twitch.tv/subs/shroud');

    const rulesBtn = Array.from(drawer!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Bonus Round rules'),
    );
    expect(rulesBtn).toBeDefined();
    await act(async () => {
      rulesBtn!.click();
    });
    expect(openExternalMock).toHaveBeenCalledWith('https://legal.twitch.com/en/legal/bonus-round/');
  });

  it('marks reached levels as claimed when viewer is already eligible', async () => {
    await act(async () => {
      root.render(<HypeTrainBanner train={makePromoTrain({ level: 9, is_eligible_for_rewards: true, gifts_to_next: 0 })} />);
    });

    expect(host.querySelector('[data-bonus-status="unlocked"]')?.textContent).toContain('Unlocked');
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')?.click();
    });

    const drawer = host.querySelector('[data-bonus-round-drawer]');
    expect(drawer?.textContent).toContain("You're eligible");
    expect(drawer!.querySelector('[data-promo-level="1"]')?.getAttribute('data-promo-state')).toBe('claimed');
    expect(drawer!.querySelector('[data-promo-level="6"]')?.getAttribute('data-promo-state')).toBe('claimed');
    expect(drawer!.querySelector('[data-promo-level="9"]')?.getAttribute('data-promo-state')).toBe('claimed');
  });

  it('keeps regular trains non-interactive with no promo drawer', async () => {
    const regular = makePromoTrain();
    regular.promo = null;
    regular.look = {
      ...regular.look!,
      kind: 'regular',
      name: 'Hype Train',
      short_name: '',
      bar_name: '',
      bar_name_short: '',
      palette: null,
    };
    await act(async () => {
      root.render(<HypeTrainBanner train={regular} />);
    });
    expect(host.querySelector('[data-promo]')).toBeNull();
    expect(host.querySelector('button[aria-expanded]')).toBeNull();
    expect(host.querySelector('.hype-train-card')?.className).toContain('pointer-events-none');
  });
});
