import { describe, expect, it } from 'vitest';
import type { ChestResults, SeasonView } from '../../services/legendaryChests';
import {
  REEL_TIMING,
  buildReelPool,
  chargeDurationMs,
  expandResultsToPullQueue,
  geometryForWidth,
  motionBlurPx,
  pickNearMissMode,
  pickRarerNeighbor,
  planLandingTrajectory,
} from './chestReelMath';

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
    {
      family: 'Kappa',
      emotes: [
        { id: 'ku', token: 'KappaUncommon', tier: 'uncommon', family: 'Kappa', owned: true, animated: false, silhouette_url: null },
        { id: 'kr', token: 'KappaRare', tier: 'rare', family: 'Kappa', owned: false, animated: false, silhouette_url: null },
        { id: 'ke', token: 'KappaEpic', tier: 'epic', family: 'Kappa', owned: false, animated: false, silhouette_url: null },
        { id: 'kd', token: 'KappaDivine', tier: 'divine', family: 'Kappa', owned: false, animated: true, silhouette_url: null },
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

describe('chestReelMath', () => {
  it('applies 30% near-miss split evenly between past and short on non-Divine tiers, and never on Divine', () => {
    expect(pickNearMissMode('uncommon', () => 0.05)).toBe('past');
    expect(pickNearMissMode('rare', () => 0.14)).toBe('past');
    expect(pickNearMissMode('epic', () => 0.2)).toBe('short');
    expect(pickNearMissMode('epic', () => 0.29)).toBe('short');
    expect(pickNearMissMode('uncommon', () => 0.31)).toBe('none');
    expect(pickNearMissMode('divine', () => 0.01)).toBe('none');
    expect(pickNearMissMode('divine', () => 0.2)).toBe('none');
  });

  it('places a strictly rarer neighbor at L-1 for past and L+1 for short near-misses', () => {
    const pool = buildReelPool(SEASON, null);
    const geom = geometryForWidth(372);
    const pull = {
      id: 'kr',
      token: 'KappaRare',
      tier: 'rare' as const,
      family: 'Kappa',
      animated: false,
      isNew: true,
      isDuplicate: false,
    };

    // Roll < 0.15 => 'past'
    const pastPlan = planLandingTrajectory({
      currentPosPx: 1200,
      geometry: geom,
      pull,
      pool,
      batchIndex: 0,
      rng: () => 0.05,
    });
    expect(pastPlan.nearMissMode).toBe('past');
    expect(pastPlan.neighborIndex).toBe(pastPlan.landingIndex - 1);
    expect(['epic', 'divine']).toContain(pastPlan.neighborEmote?.tier);
    expect(pastPlan.decelEndPosPx).toBe(pastPlan.finalPosPx);

    // Roll in [0.15, 0.30) => 'short'
    const shortPlan = planLandingTrajectory({
      currentPosPx: 1200,
      geometry: geom,
      pull,
      pool,
      batchIndex: 0,
      rng: () => 0.22,
    });
    expect(shortPlan.nearMissMode).toBe('short');
    expect(shortPlan.neighborIndex).toBe(shortPlan.landingIndex + 1);
    expect(['epic', 'divine']).toContain(shortPlan.neighborEmote?.tier);
    expect(shortPlan.decelEndPosPx).toBeGreaterThan(shortPlan.finalPosPx);

    // Roll >= 0.30 => 'none'
    const normalPlan = planLandingTrajectory({
      currentPosPx: 1200,
      geometry: geom,
      pull,
      pool,
      batchIndex: 0,
      rng: () => 0.65,
    });
    expect(normalPlan.nearMissMode).toBe('none');
    expect(normalPlan.neighborIndex).toBeNull();
    expect(normalPlan.decelEndPosPx).toBe(normalPlan.finalPosPx + REEL_TIMING.settleOvershootPx);
  });

  it('expands multi-chest results ascending by rarity with duplicates before new so the rarest new emote is the finale', () => {
    const results: ChestResults = {
      pulls: [
        { id: 'pd', token: 'PogChampDivine', tier: 'divine', family: 'PogChamp', count: 1, new: true },
        { id: 'kr', token: 'KappaRare', tier: 'rare', family: 'Kappa', count: 2, new: true },
      ],
      duplicates: [{ id: 'pu', token: 'PogChampUncommon', tier: 'uncommon', family: 'PogChamp', count: 2, new: false }],
      summary: 'You opened 5 Emote Chests',
      bonus_line: null,
      provisional: false,
      late_line: null,
      share_label: null,
      introductory: false,
    };
    const queue = expandResultsToPullQueue(results);
    expect(queue).toHaveLength(5);
    expect(queue.map((q) => [q.id, q.tier, q.isNew])).toEqual([
      ['pu', 'uncommon', false],
      ['pu', 'uncommon', false],
      ['kr', 'rare', false],
      ['kr', 'rare', true],
      ['pd', 'divine', true],
    ]);
  });

  it('scales geometry down cleanly on narrow mobile viewports and scales motion blur with velocity', () => {
    expect(geometryForWidth(320).tilePx).toBe(74);
    expect(geometryForWidth(372).tilePx).toBe(84);
    expect(motionBlurPx(200)).toBe(0);
    expect(motionBlurPx(REEL_TIMING.cruiseVelPxPerSec)).toBeCloseTo(2.8, 1);
    expect(chargeDurationMs(0, 0)).toBe(REEL_TIMING.chargeFirstMs);
    expect(chargeDurationMs(3, 0)).toBe(REEL_TIMING.chargeRepeatMs);
    expect(chargeDurationMs(0, 1)).toBe(REEL_TIMING.chargeBatchNextMs);
  });

  it('picks a rarer neighbor from pool without repeating the pulled emote', () => {
    const pool = buildReelPool(SEASON, null);
    const neighbor = pickRarerNeighbor('epic', pool, 'pe', () => 0.1);
    expect(neighbor?.tier).toBe('divine');
    expect(neighbor?.id).not.toBe('pe');
  });
});
