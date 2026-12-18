// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { EvolutionBoard } from '../../services/evolution';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockBoard = vi.hoisted(() => ({ current: { tracks: [] } as EvolutionBoard }));
const getEvolutionBoardSpy = vi.hoisted(() => vi.fn(async () => mockBoard.current));
const equipEvolutionLaneSpy = vi.hoisted(() => vi.fn(async () => {}));
const setEvolutionClosedSpy = vi.hoisted(() => vi.fn(async () => {}));
const flipAutoSwapSpy = vi.hoisted(() => vi.fn());

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn().mockResolvedValue(null),
  convertFileSrc: (p: string) => p,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
}));
vi.mock('../../services/evolution', async () => {
  const actual = await vi.importActual<typeof import('../../services/evolution')>('../../services/evolution');
  return {
    ...actual,
    getEvolutionBoard: getEvolutionBoardSpy,
    equipEvolutionLane: equipEvolutionLaneSpy,
    setEvolutionClosed: setEvolutionClosedSpy,
    useAutoSwap: () => [true, flipAutoSwapSpy] as [boolean, () => void],
  };
});

import { EvolutionPicker } from './EvolutionPicker';

const SAMPLE_BOARD: EvolutionBoard = {
  tracks: [
    {
      track_id: 'pokemon#t',
      campaign_id: 'holiday-evo',
      campaign_name: 'Pokemon Holiday Collection',
      ends_ms: Date.parse('2027-03-02T07:59:59Z'),
      equipped_lane: 'lane-piplup',
      lanes: [
        {
          lane_id: 'lane-piplup',
          base: { title: 'Piplup', image_url: '', owned: true },
          stages: [
            {
              group_id: 'g-prinplup',
              title: 'Prinplup',
              image_url: '',
              earned: false,
              days_done: 1,
              total_days: 3,
              ready_to_claim: false,
              instance_id: null,
              claim_label: 'Claim',
            },
          ],
          current: 0,
          equipped: true,
          can_equip: true,
          blocked_by: null,
          from: 'Piplup',
          line: 'Day 1 of 3 · 12/20 min today',
          day_done: false,
        },
        {
          lane_id: 'lane-squirtle',
          base: { title: 'Squirtle', image_url: '', owned: true },
          stages: [
            {
              group_id: 'g-wartortle',
              title: 'Wartortle',
              image_url: '',
              earned: false,
              days_done: 0,
              total_days: 3,
              ready_to_claim: false,
              instance_id: null,
              claim_label: 'Claim',
            },
          ],
          current: 0,
          equipped: false,
          can_equip: true,
          blocked_by: null,
          from: 'Squirtle',
          line: null,
          day_done: false,
        },
        {
          lane_id: 'lane-psyduck',
          base: null,
          stages: [
            {
              group_id: 'g-golduck',
              title: 'Golduck',
              image_url: '',
              earned: false,
              days_done: 0,
              total_days: 3,
              ready_to_claim: false,
              instance_id: null,
              claim_label: 'Claim',
            },
          ],
          current: 0,
          equipped: false,
          can_equip: false,
          blocked_by: 'base badge',
          from: null,
          line: null,
          day_done: false,
        },
      ],
    },
  ],
};

describe('EvolutionPicker Drops Center compact mode', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockBoard.current = SAMPLE_BOARD;
    getEvolutionBoardSpy.mockClear();
    equipEvolutionLaneSpy.mockClear();
    setEvolutionClosedSpy.mockClear();
    flipAutoSwapSpy.mockClear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });

  it('mounts matching evolution tracks in compact Drops Center mode with 1-click swap, Auto-swap toggle, and clear locked text', async () => {
    await act(async () => {
      root.render(
        createElement(EvolutionPicker, {
          compact: true,
          campaignIds: ['holiday-evo'],
          dropIds: ['g-prinplup', 'g-golduck'],
        }),
      );
    });

    // Renders inside a glass-panel without the Badges-overlay dismiss button, and asks Rust
    // to include campaigns hidden on the Badges banner so Drops Center always shows the switcher.
    expect(getEvolutionBoardSpy).toHaveBeenCalledWith(true, true);
    expect(host.querySelector('.glass-panel')).not.toBeNull();
    expect(host.querySelector('button[aria-label="Hide Evolution"]')).toBeNull();

    // Shows equipped line, unlocked line, locked line ("Needs base badge"), and Auto-swap toggle.
    expect(host.textContent).toContain('Prinplup');
    expect(host.textContent).toContain('Wartortle');
    expect(host.textContent).toContain('Golduck');
    expect(host.textContent).toContain('Needs base badge');
    expect(host.querySelector('#drops-auto-swap-pokemon\\#t')).not.toBeNull();

    // 1-click swap on unlocked Wartortle lane calls equipEvolutionLane immediately.
    const wartortleBtn = host.querySelector('[role="button"][aria-label*="Wartortle"]') as HTMLElement | null;
    expect(wartortleBtn).not.toBeNull();
    await act(async () => {
      wartortleBtn!.click();
    });
    expect(equipEvolutionLaneSpy).toHaveBeenCalledWith('pokemon#t', 'lane-squirtle');

    // Locked Golduck is not interactive for equip.
    expect(host.querySelector('[role="button"][aria-label*="Golduck"]')).toBeNull();
  });

  it('hides itself completely for non-matching games in filtered Drops Center mode', async () => {
    await act(async () => {
      root.render(
        createElement(EvolutionPicker, {
          compact: true,
          campaignIds: ['unrelated-valorant-campaign'],
          dropIds: ['unrelated-drop'],
        }),
      );
    });
    expect(host.textContent).toBe('');
  });

  it('preserves BadgesOverlay default mode with its dismiss button', async () => {
    await act(async () => {
      root.render(createElement(EvolutionPicker));
    });
    expect(getEvolutionBoardSpy).toHaveBeenCalledWith(true, false);
    expect(host.querySelector('.glass-panel')).toBeNull();
    expect(host.querySelector('button[aria-label="Hide Evolution"]')).not.toBeNull();
  });
});
