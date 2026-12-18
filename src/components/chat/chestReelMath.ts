import type { ChestResults, CollectionEmote, ResultPull, SeasonView } from '../../services/legendaryChests';
import type { LegendaryTier } from '../../utils/legendaryName';

export type ChestKind = 'ftue' | 'paid' | 'free';

// Official Twitch high-res 3D Emote Chest renders (static-cdn.jtvnw.net).
export const TWITCH_CHEST_URLS = {
  freeClosed: 'https://static-cdn.jtvnw.net/twilight-static-assets/emote-chest-single-still-240.png',
  paidClosed: 'https://static-cdn.jtvnw.net/twilight-static-assets/premium-emote-chest-single-still-240.png',
  paidOpen: 'https://static-cdn.jtvnw.net/twilight-static-assets/premium-emote-chest-open-260x260.png',
} as const;

export function twitchChestImageUrl(kind: ChestKind, open = false): string {
  if (open) return TWITCH_CHEST_URLS.paidOpen;
  return kind === 'free' ? TWITCH_CHEST_URLS.freeClosed : TWITCH_CHEST_URLS.paidClosed;
}
export type NearMissMode = 'none' | 'past' | 'short';
export type ReelStage =
  | 'charge'
  | 'unlock'
  | 'handoff'
  | 'windup'
  | 'spinup'
  | 'cruise'
  | 'decel'
  | 'hold_short'
  | 'snap_back'
  | 'settle'
  | 'beat'
  | 'landed';

export interface ReelEmote {
  id: string;
  token: string;
  tier: LegendaryTier;
  family: string;
  animated: boolean;
}

export interface QueuedPull extends ReelEmote {
  isNew: boolean;
  isDuplicate: boolean;
}

export interface ReelGeometry {
  tilePx: number;
  gapPx: number;
  pitchPx: number;
  emotePx: number;
}

export interface ReelTiming {
  chargeFirstMs: number;
  chargeRepeatMs: number;
  chargeBatchNextMs: number;
  unlockMs: number;
  handoffMs: number;
  windupMs: number;
  spinupFirstMs: number;
  spinupRepeatMs: number;
  cruiseVelPxPerSec: number;
  waitSlowVelPxPerSec: number;
  waitThresholdMs: number;
  decelBaseMs: number;
  decelNearMissMs: number;
  shortHoldMs: number;
  shortSnapMs: number;
  settleOvershootPx: number;
  settleMs: number;
  divineBeatMs: number;
  calmChargeMs: number;
  calmRevealMs: number;
  skipGuardMs: number;
}

export const REEL_TIMING: ReelTiming = {
  chargeFirstMs: 1450,
  chargeRepeatMs: 880,
  chargeBatchNextMs: 420,
  unlockMs: 360,
  handoffMs: 260,
  windupMs: 140,
  spinupFirstMs: 320,
  spinupRepeatMs: 220,
  cruiseVelPxPerSec: 2450,
  waitSlowVelPxPerSec: 860,
  waitThresholdMs: 2400,
  decelBaseMs: 2650,
  decelNearMissMs: 3050,
  shortHoldMs: 220,
  shortSnapMs: 560,
  settleOvershootPx: 7,
  settleMs: 310,
  divineBeatMs: 170,
  calmChargeMs: 600,
  calmRevealMs: 620,
  skipGuardMs: 350,
};

export const LANDED_HOLD_MS: Record<LegendaryTier, number> = {
  uncommon: 1300,
  rare: 1550,
  epic: 1900,
  divine: 2450,
};

export const BATCH_MID_HOLD_MS: Record<LegendaryTier, number> = {
  uncommon: 850,
  rare: 1000,
  epic: 1250,
  divine: 1750,
};

export const TIER_ORDER: Record<LegendaryTier, number> = {
  uncommon: 0,
  rare: 1,
  epic: 2,
  divine: 3,
};

export const REEL_ODDS: Record<LegendaryTier, number> = {
  uncommon: 0.62,
  rare: 0.25,
  epic: 0.1,
  divine: 0.03,
};

export const NEAR_MISS_PROBABILITY = 0.3;

export function geometryForWidth(stageWidth: number): ReelGeometry {
  if (stageWidth > 0 && stageWidth < 340) {
    return { tilePx: 74, gapPx: 8, pitchPx: 82, emotePx: 46 };
  }
  return { tilePx: 84, gapPx: 10, pitchPx: 94, emotePx: 52 };
}

export function chargeDurationMs(sessionOpenCount: number, batchIndex: number): number {
  if (batchIndex > 0) return REEL_TIMING.chargeBatchNextMs;
  return sessionOpenCount >= 3 ? REEL_TIMING.chargeRepeatMs : REEL_TIMING.chargeFirstMs;
}

export function spinupDurationMs(sessionOpenCount: number, batchIndex: number): number {
  if (batchIndex > 0 || sessionOpenCount >= 3) return REEL_TIMING.spinupRepeatMs;
  return REEL_TIMING.spinupFirstMs;
}

export function pickNearMissMode(tier: LegendaryTier, rng: () => number = Math.random): NearMissMode {
  if (tier === 'divine') return 'none';
  const roll = rng();
  if (roll < NEAR_MISS_PROBABILITY / 2) return 'past';
  if (roll < NEAR_MISS_PROBABILITY) return 'short';
  return 'none';
}

export function buildReelPool(season: SeasonView | null, results: ChestResults | null): ReelEmote[] {
  const seen = new Set<string>();
  const pool: ReelEmote[] = [];
  const add = (emote: ReelEmote) => {
    if (!emote.id || seen.has(emote.id)) return;
    seen.add(emote.id);
    pool.push(emote);
  };
  if (season) {
    for (const family of season.families) {
      for (const emote of family.emotes) {
        add(fromCollection(emote));
      }
    }
  }
  if (results) {
    for (const pull of results.pulls) add(fromPull(pull));
    for (const dup of results.duplicates) add(fromPull(dup));
  }
  return pool;
}

function fromCollection(emote: CollectionEmote): ReelEmote {
  return {
    id: emote.id,
    token: emote.token,
    tier: emote.tier,
    family: emote.family,
    animated: emote.animated,
  };
}

function fromPull(pull: ResultPull): ReelEmote {
  return {
    id: pull.id,
    token: pull.token,
    tier: pull.tier,
    family: pull.family,
    animated: pull.tier === 'divine',
  };
}

export function drawPoolEmote(pool: readonly ReelEmote[], rng: () => number = Math.random): ReelEmote | null {
  if (pool.length === 0) return null;
  const roll = rng();
  let acc = 0;
  let desired: LegendaryTier = 'uncommon';
  for (const tier of ['uncommon', 'rare', 'epic', 'divine'] as const) {
    acc += REEL_ODDS[tier];
    if (roll <= acc) {
      desired = tier;
      break;
    }
  }
  const bucket = pool.filter((e) => e.tier === desired);
  const source = bucket.length > 0 ? bucket : pool;
  return source[Math.floor(rng() * source.length) % source.length];
}

export function pickRarerNeighbor(
  pullTier: LegendaryTier,
  pool: readonly ReelEmote[],
  excludeId: string,
  rng: () => number = Math.random,
): ReelEmote | null {
  const minRank = TIER_ORDER[pullTier] + 1;
  const rarer = pool.filter((e) => TIER_ORDER[e.tier] >= minRank && e.id !== excludeId);
  if (rarer.length === 0) {
    const fallback = pool.filter((e) => e.id !== excludeId);
    return fallback.length > 0 ? fallback[Math.floor(rng() * fallback.length) % fallback.length] : null;
  }
  const top = rarer.filter((e) => e.tier === 'divine' || e.tier === 'epic');
  const source = top.length > 0 && rng() < 0.7 ? top : rarer;
  return source[Math.floor(rng() * source.length) % source.length];
}

export function expandResultsToPullQueue(results: ChestResults): QueuedPull[] {
  const queue: QueuedPull[] = [];
  for (const pull of results.pulls) {
    const total = Math.max(1, pull.count);
    for (let i = 0; i < total; i++) {
      const firstOfPull = i === 0;
      queue.push({
        id: pull.id,
        token: pull.token,
        tier: pull.tier,
        family: pull.family,
        animated: pull.tier === 'divine',
        isNew: pull.new && firstOfPull,
        isDuplicate: !pull.new || !firstOfPull,
      });
    }
  }
  for (const dup of results.duplicates) {
    const total = Math.max(1, dup.count);
    for (let i = 0; i < total; i++) {
      queue.push({
        id: dup.id,
        token: dup.token,
        tier: dup.tier,
        family: dup.family,
        animated: dup.tier === 'divine',
        isNew: false,
        isDuplicate: true,
      });
    }
  }
  // Ascending rarity order so the rarest new pull is always the finale.
  queue.sort((a, b) => {
    const tierDiff = TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
    if (tierDiff !== 0) return tierDiff;
    if (a.isNew !== b.isNew) return a.isNew ? 1 : -1;
    return 0;
  });
  return queue;
}

export interface LandingPlan {
  landingIndex: number;
  nearMissMode: NearMissMode;
  neighborIndex: number | null;
  neighborEmote: ReelEmote | null;
  startPosPx: number;
  decelEndPosPx: number;
  finalPosPx: number;
  decelDurationMs: number;
}

export function planLandingTrajectory(params: {
  currentPosPx: number;
  geometry: ReelGeometry;
  pull: QueuedPull;
  pool: readonly ReelEmote[];
  batchIndex: number;
  rng?: () => number;
}): LandingPlan {
  const { currentPosPx, geometry, pull, pool, batchIndex } = params;
  const rng = params.rng ?? Math.random;
  const currentIndex = Math.floor(currentPosPx / geometry.pitchPx);
  const aheadMin = batchIndex > 0 ? 11 : 14;
  const aheadSpan = 4;
  const landingIndex = currentIndex + aheadMin + Math.floor(rng() * aheadSpan);
  const nearMissMode = pickNearMissMode(pull.tier, rng);
  const centerOf = (idx: number) => idx * geometry.pitchPx + geometry.tilePx / 2;
  const landingCenter = centerOf(landingIndex);
  const halfTile = geometry.tilePx / 2;

  let neighborIndex: number | null = null;
  let neighborEmote: ReelEmote | null = null;
  let finalPosPx = landingCenter;
  let decelEndPosPx = landingCenter;
  let decelDurationMs = REEL_TIMING.decelBaseMs;

  if (nearMissMode === 'past') {
    neighborIndex = landingIndex - 1;
    neighborEmote = pickRarerNeighbor(pull.tier, pool, pull.id, rng);
    // Stop near the leading edge of L, barely past the rarer neighbor at L-1.
    const edgeOffset = -(halfTile * (0.58 + rng() * 0.2));
    finalPosPx = landingCenter + edgeOffset;
    decelEndPosPx = finalPosPx;
    decelDurationMs = REEL_TIMING.decelNearMissMs;
  } else if (nearMissMode === 'short') {
    neighborIndex = landingIndex + 1;
    neighborEmote = pickRarerNeighbor(pull.tier, pool, pull.id, rng);
    // Overshoot across the gap to hover on the edge of the rarer tile at L+1, then snap back to L.
    const seamToNext = landingCenter + halfTile + geometry.gapPx * 0.5;
    decelEndPosPx = seamToNext + geometry.tilePx * (0.14 + rng() * 0.1);
    finalPosPx = landingCenter + halfTile * (0.48 + rng() * 0.22);
    decelDurationMs = REEL_TIMING.decelNearMissMs;
  } else {
    const jitter = (rng() * 2 - 1) * halfTile * 0.56;
    finalPosPx = landingCenter + jitter;
    decelEndPosPx = finalPosPx + REEL_TIMING.settleOvershootPx;
    decelDurationMs = REEL_TIMING.decelBaseMs;
  }

  return {
    landingIndex,
    nearMissMode,
    neighborIndex,
    neighborEmote,
    startPosPx: currentPosPx,
    decelEndPosPx,
    finalPosPx,
    decelDurationMs,
  };
}

export function easeOutQuint(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 5);
}

export function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function motionBlurPx(velocityPxPerSec: number): number {
  const absV = Math.abs(velocityPxPerSec);
  if (absV < 520) return 0;
  const norm = Math.min(1, (absV - 520) / (REEL_TIMING.cruiseVelPxPerSec - 520));
  return Number((norm * 2.8).toFixed(2));
}

let sessionOpeningsCount = 0;

export function claimReelSessionIndex(): number {
  const idx = sessionOpeningsCount;
  sessionOpeningsCount += 1;
  return idx;
}

export function resetReelSessionForTests(): void {
  sessionOpeningsCount = 0;
}
