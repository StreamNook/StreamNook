// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { t } from '../../i18n';
import type { ChestResults, SeasonView } from '../../services/legendaryChests';
import { useAppStore } from '../../stores/AppStore';
import { setLowPowerSource } from '../../utils/lowPower';
import { ChestReel, type ChestReelProps } from './ChestReel';
import { resetReelSessionForTests } from './chestReelMath';
import { chestReelSound } from './chestReelSound';

const SEASON: SeasonView = {
  name: 'Season 1',
  owned: 2,
  total: 8,
  families: [
    {
      family: 'PogChamp',
      emotes: [
        { id: 'pu', token: 'PogChampUncommon', tier: 'uncommon', family: 'PogChamp', owned: true, animated: false, silhouette_url: null },
        { id: 'pr', token: 'PogChampRare', tier: 'rare', family: 'PogChamp', owned: false, animated: false, silhouette_url: null },
        { id: 'pe', token: 'PogChampEpic', tier: 'epic', family: 'PogChamp', owned: false, animated: false, silhouette_url: null },
        { id: 'pd', token: 'PogChampDivine', tier: 'divine', family: 'PogChamp', owned: false, animated: true, silhouette_url: null },
      ],
    },
  ],
  chests_line: null,
  can_open: true,
  bonus_line: null,
  bonus: null,
  ends_line: null,
  ends_at: null,
  how_to_earn: [],
};

const DIVINE_RESULTS: ChestResults = {
  pulls: [{ id: 'pd', token: 'PogChampDivine', tier: 'divine', family: 'PogChamp', count: 1, new: true }],
  duplicates: [],
  summary: 'You opened 1 Emote Chest',
  bonus_line: null,
  provisional: false,
  late_line: null,
  share_label: null,
  introductory: false,
};

describe('ChestReel', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onSettled = vi.fn();
  const onSkip = vi.fn();
  let rafQueue: Array<FrameRequestCallback> = [];
  let nowMs = 0;

  const stepFrames = (totalMs: number, stepMs = 40) => {
    const steps = Math.ceil(totalMs / stepMs);
    for (let i = 0; i < steps; i++) {
      nowMs += stepMs;
      const pending = rafQueue.splice(0);
      act(() => {
        for (const cb of pending) cb(nowMs);
      });
    }
  };

  const renderReel = async (props: Partial<ChestReelProps> = {}) => {
    await act(async () => {
      root.render(
        <ChestReel
          phase="spinning"
          results={null}
          season={SEASON}
          onSettled={onSettled}
          onSkip={onSkip}
          rng={() => 0.5}
          {...props}
        />,
      );
    });
  };

  beforeEach(() => {
    resetReelSessionForTests();
    rafQueue = [];
    nowMs = 0;
    onSettled.mockClear();
    onSkip.mockClear();
    chestReelSound.setMuted(false);
    useAppStore.setState((s) => ({ settings: { ...s.settings, motion_mode: 'full' } }));
    setLowPowerSource('battery', { quiet: false, still: false, flat: false });
    setLowPowerSource('performance', { quiet: false, still: false, flat: false });

    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
    useAppStore.setState((s) => ({ settings: { ...s.settings, motion_mode: 'full' } }));
    setLowPowerSource('battery', { quiet: false, still: false, flat: false });
    setLowPowerSource('performance', { quiet: false, still: false, flat: false });
  });

  it('never lands on a fake pull while Twitch has not answered, and shows the waiting status after 2.4 s of cruise', async () => {
    await renderReel({ phase: 'spinning', results: null });
    stepFrames(6_000, 40);
    expect(onSettled).not.toHaveBeenCalled();
    expect(container.querySelector('[data-reel-landed-banner]')).toBeNull();
    expect(container.querySelector('[data-reel-status]')?.textContent).toContain(t('legendary-reel-waiting'));
  });

  it('lands strictly on the real Divine pull once settled, renders Divine rays/core/stamp, then calls onSettled', async () => {
    await renderReel({ phase: 'spinning', results: null });
    stepFrames(2_400, 40);
    expect(onSettled).not.toHaveBeenCalled();

    // Rust settles with the real Divine pull.
    await renderReel({ phase: 'settled', results: DIVINE_RESULTS });
    // Advance through cruise -> decel -> settle -> beat -> landed celebration (before full hold finishes).
    stepFrames(4_200, 40);

    const stage = container.querySelector('[data-chest-reel]');
    expect(stage?.getAttribute('data-tier')).toBe('divine');
    expect(stage?.getAttribute('data-landed')).toBe('true');
    expect(container.querySelector('.sn-reel-divine-core')).not.toBeNull();
    expect(container.querySelector('.sn-reel-rays--spin')).not.toBeNull();
    expect(container.querySelector('[data-reel-landed-banner]')?.textContent).toContain('PogChampDivine');
    expect(container.querySelector('[data-reel-stamp="new"]')?.textContent).toBe(t('legendary-new'));

    // Complete hold duration -> settles into ChestReveal results.
    stepFrames(3_000, 40);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('handles Skip button immediately and Mute toggle without triggering Skip', async () => {
    await renderReel({ phase: 'spinning', results: null, initialChestCount: 3 });
    expect(container.querySelector('[data-reel-skip]')?.textContent).toContain(t('legendary-reel-skip-more', { count: 2 }));

    const muteBtn = container.querySelector('[data-reel-mute]') as HTMLButtonElement;
    expect(muteBtn.getAttribute('aria-pressed')).toBe('false');
    act(() => muteBtn.click());
    expect(muteBtn.getAttribute('aria-pressed')).toBe('true');
    expect(onSkip).not.toHaveBeenCalled();

    const skipBtn = container.querySelector('[data-reel-skip]') as HTMLButtonElement;
    act(() => skipBtn.click());
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('uses calm crossfade mode under Reduced motion without blur reel, then settles cleanly', async () => {
    vi.useFakeTimers();
    useAppStore.setState((s) => ({ settings: { ...s.settings, motion_mode: 'reduced' } }));
    await renderReel({ phase: 'settled', results: DIVINE_RESULTS });

    expect(container.querySelector('[data-chest-reel]')?.getAttribute('data-motion-kind')).toBe('calm');
    expect(container.querySelector('[data-reel-viewport]')).toBeNull();
    expect(container.querySelector('[data-reel-calm]')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(container.querySelector('[data-chest-reel]')?.getAttribute('data-tier')).toBe('divine');

    act(() => {
      vi.advanceTimersByTime(1_200);
    });
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('settles immediately without animation under Motion Off once results arrive', async () => {
    useAppStore.setState((s) => ({ settings: { ...s.settings, motion_mode: 'off' } }));
    await renderReel({ phase: 'spinning', results: null });
    expect(container.querySelector('[data-reel-off]')).not.toBeNull();
    expect(onSettled).not.toHaveBeenCalled();

    await renderReel({ phase: 'settled', results: DIVINE_RESULTS });
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('renders official Twitch closed/open chest artwork and falls back cleanly to the 3D Obsidian Vault SVG on image error', async () => {
    await renderReel({ phase: 'spinning', results: null, chestKind: 'free' });
    const closedImg = container.querySelector<HTMLImageElement>('[data-vault-art="closed"]');
    const openImg = container.querySelector<HTMLImageElement>('[data-vault-art="open"]');
    expect(closedImg?.getAttribute('src')).toContain('emote-chest-single-still-240.png');
    expect(openImg?.getAttribute('src')).toContain('premium-emote-chest-open-260x260.png');
    expect(container.querySelector('[data-vault-art="fallback-svg"]')).toBeNull();

    // Simulate offline / CDN refusal -> seamless fallback to bespoke 3D Obsidian Vault SVG.
    await act(async () => {
      closedImg!.dispatchEvent(new Event('error'));
    });
    expect(container.querySelector('[data-vault-art="closed"]')).toBeNull();
    expect(container.querySelector('[data-vault-art="fallback-svg"]')).not.toBeNull();
  });

  it('settles cleanly when Rust returns provisional late-only results with no pulls yet', async () => {
    await renderReel({
      phase: 'settled',
      results: {
        pulls: [],
        duplicates: [],
        summary: 'You opened 1 Emote Chest',
        bonus_line: null,
        provisional: true,
        late_line: 'Your emotes are on the way.',
        share_label: null,
        introductory: false,
      },
    });
    stepFrames(100, 40);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });
});
