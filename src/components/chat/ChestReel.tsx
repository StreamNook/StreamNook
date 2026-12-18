import { useCallback, useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { FastForward, SpeakerHigh, SpeakerSlash } from 'phosphor-react';
import { useT } from '../../i18n';
import type { ChestResults, SeasonView } from '../../services/legendaryChests';
import { useThemeDark } from '../../mobile/chat/overVideo';
import { useMotionMode } from '../../themes/nookmas/useMotionMode';
import { usePerformanceQuiet, useStillChat } from '../../utils/lowPower';
import { IMG_DECODING, IS_MOBILE } from '../../utils/platform';
import { twitchEmoteImageUrl, type LegendaryTier } from '../../utils/legendaryName';
import { EmoteChestGlyph } from '../icons/EmoteChestGlyph';
import { LegendaryName, LegendaryTierWord } from './LegendaryName';
import type { ChestPhase } from './useChestOpenFlow';
import {
  BATCH_MID_HOLD_MS,
  LANDED_HOLD_MS,
  REEL_TIMING,
  buildReelPool,
  chargeDurationMs,
  claimReelSessionIndex,
  drawPoolEmote,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuint,
  expandResultsToPullQueue,
  geometryForWidth,
  motionBlurPx,
  planLandingTrajectory,
  spinupDurationMs,
  twitchChestImageUrl,
  type ChestKind,
  type LandingPlan,
  type QueuedPull,
  type ReelEmote,
  type ReelGeometry,
  type ReelStage,
} from './chestReelMath';
import { chestReelSound } from './chestReelSound';
import './chestReel.css';

export interface ChestReelProps {
  phase: Exclude<ChestPhase, 'idle'>;
  results: ChestResults | null;
  season: SeasonView | null;
  chestKind?: ChestKind;
  initialChestCount?: number;
  onSettled: () => void;
  onSkip: () => void;
  rng?: () => number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  spark: boolean;
  twinkle: boolean;
}

const SLOT_COUNT = 12;
const SLOT_INDICES = Array.from({ length: SLOT_COUNT }, (_, i) => i);

const TIER_PARTICLE_COLORS: Record<LegendaryTier, readonly string[]> = {
  uncommon: ['#4ade80', '#86efac', '#bbf7d0'],
  rare: ['#60a5fa', '#93c5fd', '#dbeafe'],
  epic: ['#c084fc', '#e879f9', '#f5d0fe', '#ffffff'],
  divine: ['#fbbf24', '#fde68a', '#ffffff', '#7fe7ff', '#ff7ad9'],
};

const VAULT_PARTICLE_COLORS: Record<ChestKind, readonly string[]> = {
  paid: ['#ffffff', '#7fe7ff', '#ffc46b', '#ff7ad9'],
  free: ['#ffffff', '#7fe7ff', '#b79cff', '#dce7ff'],
  ftue: ['#ffffff', '#7fe7ff', '#ff7ad9', '#ffc46b'],
};

function spawnChargeMote(
  particles: Particle[],
  cx: number,
  cy: number,
  kind: ChestKind,
  rng: () => number,
): void {
  const palette = VAULT_PARTICLE_COLORS[kind];
  const angle = rng() * Math.PI * 2;
  const dist = 62 + rng() * 48;
  const x = cx + Math.cos(angle) * dist;
  const y = cy + Math.sin(angle) * dist * 0.72;
  const speed = 42 + rng() * 54;
  particles.push({
    x,
    y,
    vx: -Math.cos(angle) * speed,
    vy: -Math.sin(angle) * speed * 0.72,
    size: 1.6 + rng() * 2.1,
    alpha: 0.85,
    life: 0,
    maxLife: 0.45 + rng() * 0.35,
    color: palette[Math.floor(rng() * palette.length) % palette.length],
    gravity: 0,
    spark: rng() < 0.35,
    twinkle: rng() < 0.3,
  });
}

function spawnLockShatter(
  particles: Particle[],
  cx: number,
  cy: number,
  kind: ChestKind,
  rng: () => number,
): void {
  const palette = VAULT_PARTICLE_COLORS[kind];
  for (let i = 0; i < 36; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 110 + rng() * 260;
    const r0 = 8 + rng() * 14;
    particles.push({
      x: cx + Math.cos(angle) * r0,
      y: cy + Math.sin(angle) * r0 * 0.75,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 48,
      size: 1.8 + rng() * 2.6,
      alpha: 1,
      life: 0,
      maxLife: 0.42 + rng() * 0.36,
      color: palette[Math.floor(rng() * palette.length) % palette.length],
      gravity: 130,
      spark: i % 3 !== 0,
      twinkle: i % 6 === 0,
    });
  }
}

function spawnTierBurst(
  particles: Particle[],
  tier: LegendaryTier,
  cx: number,
  cy: number,
  rng: () => number,
): void {
  const palette = TIER_PARTICLE_COLORS[tier];
  const pickColor = () => palette[Math.floor(rng() * palette.length) % palette.length];

  if (tier === 'uncommon') {
    for (let i = 0; i < 24; i++) {
      const angle = rng() * Math.PI * 2;
      const speed = 35 + rng() * 95;
      particles.push({
        x: cx + (rng() - 0.5) * 32,
        y: cy + (rng() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 2 + rng() * 2.5,
        alpha: 0.9,
        life: 0,
        maxLife: 0.65 + rng() * 0.45,
        color: pickColor(),
        gravity: 35,
        spark: false,
        twinkle: false,
      });
    }
    return;
  }

  if (tier === 'rare') {
    for (let i = 0; i < 56; i++) {
      const angle = rng() * Math.PI * 2;
      const speed = 75 + rng() * 195;
      const r0 = 26 + rng() * 18;
      particles.push({
        x: cx + Math.cos(angle) * r0,
        y: cy + Math.sin(angle) * r0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        size: 2 + rng() * 2.8,
        alpha: 1,
        life: 0,
        maxLife: 0.65 + rng() * 0.55,
        color: pickColor(),
        gravity: 110,
        spark: i % 3 === 0,
        twinkle: false,
      });
    }
    return;
  }

  if (tier === 'epic') {
    for (let i = 0; i < 86; i++) {
      const angle = rng() * Math.PI * 2;
      const speed = 90 + rng() * 265;
      const r0 = 28 + rng() * 22;
      particles.push({
        x: cx + Math.cos(angle) * r0,
        y: cy + Math.sin(angle) * r0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        size: 2 + rng() * 3.2,
        alpha: 1,
        life: 0,
        maxLife: 0.75 + rng() * 0.65,
        color: pickColor(),
        gravity: 135,
        spark: i % 2 === 0,
        twinkle: false,
      });
    }
    for (let i = 0; i < 18; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 54 + rng() * 78;
      particles.push({
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist * 0.68,
        vx: (rng() - 0.5) * 18,
        vy: -12 - rng() * 24,
        size: 3 + rng() * 3,
        alpha: 1,
        life: 0,
        maxLife: 0.55 + rng() * 0.65,
        color: '#ffffff',
        gravity: 0,
        spark: false,
        twinkle: true,
      });
    }
    return;
  }

  // Divine initial shock burst.
  for (let i = 0; i < 54; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 120 + rng() * 320;
    const r0 = 32 + rng() * 20;
    particles.push({
      x: cx + Math.cos(angle) * r0,
      y: cy + Math.sin(angle) * r0,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 35,
      size: 2.2 + rng() * 3.5,
      alpha: 1,
      life: 0,
      maxLife: 0.8 + rng() * 0.75,
      color: pickColor(),
      gravity: 145,
      spark: true,
      twinkle: false,
    });
  }
}

function emitDivineFountain(
  particles: Particle[],
  cx: number,
  cy: number,
  count: number,
  rng: () => number,
): void {
  const palette = TIER_PARTICLE_COLORS.divine;
  for (let i = 0; i < count; i++) {
    const spread = (rng() - 0.5) * 1.65;
    const speed = 145 + rng() * 205;
    particles.push({
      x: cx + (rng() - 0.5) * 68,
      y: cy + (rng() - 0.5) * 28,
      vx: Math.sin(spread) * speed,
      vy: -Math.cos(spread) * speed,
      size: 2 + rng() * 2.8,
      alpha: 1,
      life: 0,
      maxLife: 0.85 + rng() * 0.65,
      color: palette[Math.floor(rng() * palette.length) % palette.length],
      gravity: 245,
      spark: i % 2 === 0,
      twinkle: i % 5 === 0,
    });
  }
}

function stepAndDrawParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  particles: Particle[],
  dtSec: number,
): void {
  ctx.clearRect(0, 0, width, height);
  let write = 0;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.life += dtSec;
    if (p.life >= p.maxLife) continue;
    p.vy += p.gravity * dtSec;
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    p.vx *= 1 - 0.55 * dtSec;

    const norm = p.life / p.maxLife;
    const alpha = p.twinkle ? Math.sin(norm * Math.PI) * p.alpha : (1 - norm) * p.alpha;
    if (alpha <= 0.01) continue;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = p.color;

    if (p.twinkle) {
      const r = p.size * (0.6 + 0.5 * Math.sin(norm * Math.PI));
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r * 0.32, p.y - r * 0.32);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x + r * 0.32, p.y + r * 0.32);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r * 0.32, p.y + r * 0.32);
      ctx.lineTo(p.x - r, p.y);
      ctx.lineTo(p.x - r * 0.32, p.y - r * 0.32);
      ctx.closePath();
      ctx.fill();
    } else if (p.spark) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, p.size * 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - norm * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    particles[write++] = p;
  }
  particles.length = write;
}

export function ChestReel({
  phase,
  results,
  season,
  chestKind = 'paid',
  initialChestCount = 1,
  onSettled,
  onSkip,
  rng = Math.random,
}: ChestReelProps) {
  const t = useT();
  const dark = useThemeDark();
  const still = useStillChat();
  const motionMode = useMotionMode();
  const perfQuiet = usePerformanceQuiet();
  const uid = useId();
  const bodyGradId = `${uid}-body`;
  const crownGradId = `${uid}-crown`;
  const lidGradId = `${uid}-lid`;
  const trimGradId = `${uid}-trim`;
  const seamGradId = `${uid}-seam`;
  const cavityGradId = `${uid}-cavity`;
  const gemGradId = `${uid}-gem`;
  const bevelGradId = `${uid}-bevel`;
  const sweepGradId = `${uid}-sweep`;
  const lidClipId = `${uid}-lid-clip`;

  const effectiveMode: 'full' | 'calm' | 'off' =
    motionMode === 'off' ? 'off' : motionMode === 'reduced' || perfQuiet ? 'calm' : 'full';
  const fullRunning = effectiveMode === 'full' && phase !== 'results';

  const [muted, setMuted] = useState(() => chestReelSound.isMuted());
  const [visualPhase, setVisualPhase] = useState<'chest' | 'reel' | 'landed'>('chest');
  const [waitingLong, setWaitingLong] = useState(false);
  const [landedPull, setLandedPull] = useState<QueuedPull | null>(null);
  const [landedTier, setLandedTier] = useState<LegendaryTier | null>(null);
  const [ringKey, setRingKey] = useState(0);
  const [batchIndex, setBatchIndex] = useState(0);
  const [batchTotal, setBatchTotal] = useState(() => Math.max(1, initialChestCount));
  const [completedTiers, setCompletedTiers] = useState<LegendaryTier[]>([]);
  const [calmReveal, setCalmReveal] = useState<QueuedPull | null>(null);
  const [geometry, setGeometry] = useState<ReelGeometry>(() => geometryForWidth(360));
  const [artFailed, setArtFailed] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const stageInnerRef = useRef<HTMLDivElement>(null);
  const chestWrapRef = useRef<HTMLDivElement>(null);
  const vaultRigRef = useRef<HTMLDivElement>(null);
  const vaultClosedImgRef = useRef<HTMLImageElement>(null);
  const vaultOpenImgRef = useRef<HTMLImageElement>(null);
  const vaultAuraRef = useRef<HTMLDivElement>(null);
  const vaultLidWrapRef = useRef<HTMLDivElement>(null);
  const vaultLockWrapRef = useRef<HTMLDivElement>(null);
  const vaultBeamRef = useRef<HTMLDivElement>(null);
  const vaultFlareRef = useRef<HTMLDivElement>(null);
  const vaultFloorGlowRef = useRef<HTMLDivElement>(null);
  const vaultPressureRef = useRef<HTMLDivElement>(null);
  const vaultSeamRef = useRef<SVGGElement>(null);
  const vaultFractureRef = useRef<SVGGElement>(null);
  const vaultCavityRef = useRef<SVGGElement>(null);
  const vaultSweepRef = useRef<SVGRectElement>(null);
  const bayRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tileElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const tileImgRefs = useRef<Array<HTMLImageElement | null>>([]);

  const phaseRef = useRef(phase);
  const resultsRef = useRef(results);
  const seasonRef = useRef(season);
  const chestKindRef = useRef(chestKind);
  const onSettledRef = useRef(onSettled);
  const onSkipRef = useRef(onSkip);
  const darkRef = useRef(dark);
  const stillRef = useRef(still);
  const rngRef = useRef(rng);
  const mountedAtRef = useRef(0);
  const sessionIndexRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
    resultsRef.current = results;
    seasonRef.current = season;
    chestKindRef.current = chestKind;
    onSettledRef.current = onSettled;
    onSkipRef.current = onSkip;
    darkRef.current = dark;
    stillRef.current = still;
    rngRef.current = rng;
  }, [phase, results, season, chestKind, onSettled, onSkip, dark, still, rng]);

  useEffect(() => {
    mountedAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    sessionIndexRef.current = claimReelSessionIndex();
    return () => {
      chestReelSound.cutAudio();
    };
  }, []);

  useEffect(() => {
    if (phase === 'results') {
      chestReelSound.cutAudio();
    }
  }, [phase]);

  // Keep canvas and tile geometry responsive across desktop (372px), popout (560px+), and mobile (360dp).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const syncSize = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0) {
        setGeometry((prev) => {
          const next = geometryForWidth(rect.width);
          return prev.tilePx === next.tilePx ? prev : next;
        });
      }
      const canvas = canvasRef.current;
      if (canvas && rect.width > 0 && rect.height > 0) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.round(rect.width * dpr);
        const h = Math.round(rect.height * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      }
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncSize);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // Motion Off path: settle immediately once Rust answers with results.
  useEffect(() => {
    if (effectiveMode !== 'off') return;
    if (phase === 'settled' && results) {
      onSettledRef.current();
    }
  }, [effectiveMode, phase, results]);

  // Calm (Reduced / Performance mode) path: soft vault glow -> crossfade reveal -> settle.
  useEffect(() => {
    if (effectiveMode !== 'calm') return;
    if (phase !== 'settled' || !results) return;

    const queue = expandResultsToPullQueue(results);
    if (queue.length === 0) {
      onSettledRef.current();
      return;
    }
    const topPull = queue[queue.length - 1];
    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - mountedAtRef.current;
    const waitCharge = Math.max(0, REEL_TIMING.calmChargeMs - elapsed);

    let revealTimer: ReturnType<typeof setTimeout> | null = null;
    const chargeTimer = setTimeout(() => {
      setCalmReveal(topPull);
      setLandedTier(topPull.tier);
      chestReelSound.playTierHit(topPull.tier);
      revealTimer = setTimeout(() => {
        onSettledRef.current();
      }, REEL_TIMING.calmRevealMs + 350);
    }, waitCharge);

    return () => {
      clearTimeout(chargeTimer);
      if (revealTimer !== null) clearTimeout(revealTimer);
    };
  }, [effectiveMode, phase, results]);

  // Full CS2 opening rAF engine.
  useEffect(() => {
    if (!fullRunning) return;

    let stopped = false;
    let rafId = 0;

    let stage: ReelStage = 'charge';
    let stageElapsedMs = 0;
    let cruiseElapsedMs = 0;
    let posPx = 0;
    let velPx = 0;
    let lastCrossedIdx = -1;
    let currentBatchIdx = 0;
    let queue: QueuedPull[] | null = null;
    let plan: LandingPlan | null = null;
    let landedHoldElapsed = 0;
    let waitingBannerShown = false;
    let flashOpacity = 0;
    let shakeRemainMs = 0;
    let shakeAmp = 0;
    let fountainRemainMs = 0;
    let fountainAccumMs = 0;
    let chargeMoteAccumMs = 0;
    let stampThudPlayed = false;

    const slotAssignedIdx = new Int32Array(SLOT_COUNT).fill(-999999);
    const tileCache = new Map<number, ReelEmote>();
    const particles: Particle[] = [];

    const getPool = () => buildReelPool(seasonRef.current, resultsRef.current);

    const resolveEmoteForIndex = (idx: number): ReelEmote | null => {
      if (plan && queue && idx === plan.landingIndex) {
        return queue[currentBatchIdx] ?? null;
      }
      if (plan && plan.neighborIndex === idx && plan.neighborEmote) {
        return plan.neighborEmote;
      }
      const cached = tileCache.get(idx);
      if (cached) return cached;
      const drawn = drawPoolEmote(getPool(), rngRef.current);
      if (drawn) tileCache.set(idx, drawn);
      return drawn;
    };

    const resetSlots = () => {
      slotAssignedIdx.fill(-999999);
      tileCache.clear();
    };

    const startChestStage = (nextBatchIdx: number) => {
      stage = 'charge';
      stageElapsedMs = 0;
      cruiseElapsedMs = 0;
      posPx = 0;
      velPx = 0;
      lastCrossedIdx = -1;
      plan = null;
      landedHoldElapsed = 0;
      waitingBannerShown = false;
      fountainRemainMs = 0;
      fountainAccumMs = 0;
      chargeMoteAccumMs = 0;
      stampThudPlayed = false;
      resetSlots();
      chestReelSound.resetCycle();
      setVisualPhase('chest');
      setLandedPull(null);
      setWaitingLong(false);
      setBatchIndex(nextBatchIdx);
      const bay = bayRef.current;
      if (bay) {
        bay.style.opacity = '0';
        bay.style.transform = 'scaleX(0.94) scaleY(0.92)';
      }
      const dur = chargeDurationMs(sessionIndexRef.current, nextBatchIdx);
      chestReelSound.playCharge(dur);
    };

    startChestStage(0);

    const paintVault = (chargeProgress: number, unlockProgress: number, handoffProgress: number, elapsedSec: number) => {
      const wrap = chestWrapRef.current;
      const rig = vaultRigRef.current;
      const closedImg = vaultClosedImgRef.current;
      const openImg = vaultOpenImgRef.current;
      const aura = vaultAuraRef.current;
      const lidWrap = vaultLidWrapRef.current;
      const lockWrap = vaultLockWrapRef.current;
      const beam = vaultBeamRef.current;
      const flare = vaultFlareRef.current;
      const floorGlow = vaultFloorGlowRef.current;
      const pressure = vaultPressureRef.current;
      const seam = vaultSeamRef.current;
      const fracture = vaultFractureRef.current;
      const cavity = vaultCavityRef.current;
      const sweep = vaultSweepRef.current;
      if (!wrap || !rig) return;

      if (stage === 'charge') {
        const p = chargeProgress;
        const p2 = p * p;
        // High-frequency pressurized mechanical micro-vibration + anticipation squash near peak.
        const amp = p2 * 3.4;
        const vibX = Math.sin(elapsedSec * 82) * amp + (rngRef.current() - 0.5) * amp * 0.4;
        const vibY = Math.cos(elapsedSec * 97) * amp * 0.5;
        const tilt = Math.sin(elapsedSec * 64) * amp * 0.42;
        const squash = p > 0.72 ? ((p - 0.72) / 0.28) * 0.045 : 0;
        const sx = 1 + p * 0.05 + squash;
        const sy = 1 + p * 0.05 - squash * 0.85;

        wrap.style.opacity = '1';
        wrap.style.transform = 'none';
        rig.style.transform = `translate3d(${vibX.toFixed(2)}px, ${(vibY + squash * 40).toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

        if (closedImg) {
          closedImg.style.opacity = '1';
          closedImg.style.transform = 'none';
          const glowPx = (6 + p2 * 16).toFixed(1);
          const glowAlpha = (0.14 + p2 * 0.54).toFixed(2);
          closedImg.style.filter = `brightness(${(1 + p2 * 0.24).toFixed(2)}) drop-shadow(0 0 ${glowPx}px rgba(255,255,255,${glowAlpha}))`;
        }
        if (openImg) {
          openImg.style.opacity = '0';
          openImg.style.transform = 'scale(0.92)';
        }
        if (aura) {
          aura.style.opacity = `${(0.16 + p2 * 0.78).toFixed(3)}`;
          aura.style.transform = `scale(${(0.74 + p * 0.42).toFixed(3)})`;
        }
        if (lidWrap) {
          lidWrap.style.transform = `perspective(640px) rotateX(${(p2 * 10).toFixed(2)}deg) translateY(${(-p2 * 4.5).toFixed(2)}px)`;
        }
        if (lockWrap) {
          lockWrap.style.opacity = '1';
          lockWrap.style.transform = `scale(${(1 + p2 * 0.11).toFixed(3)})`;
        }

        if (seam) seam.style.opacity = `${(0.45 + p * 0.55).toFixed(3)}`;
        if (fracture) {
          const fp = p > 0.18 ? Math.pow((p - 0.18) / 0.82, 1.35) : 0;
          fracture.style.opacity = `${Math.min(1, fp).toFixed(3)}`;
        }
        if (cavity) cavity.style.opacity = `${(p2 * 0.55).toFixed(3)}`;
        if (sweep) {
          const sxPos = -110 + p * 280;
          sweep.setAttribute('transform', `translate(${sxPos.toFixed(1)} 0)`);
        }
        if (beam) {
          const bp = p > 0.52 ? (p - 0.52) / 0.48 : 0;
          beam.style.opacity = `${(bp * 0.36).toFixed(3)}`;
          beam.style.transform = `scaleY(${(0.28 + bp * 0.24).toFixed(3)}) scaleX(${(0.68 + bp * 0.12).toFixed(3)})`;
        }
        if (flare) {
          flare.style.opacity = `${(0.14 + p2 * 0.78).toFixed(3)}`;
          flare.style.transform = `scaleX(${(0.26 + p * 0.56).toFixed(3)})`;
        }
        if (floorGlow) {
          floorGlow.style.opacity = `${(0.16 + p2 * 0.68).toFixed(3)}`;
          floorGlow.style.transform = `scale(${(0.76 + p * 0.28).toFixed(3)})`;
        }
        if (pressure) {
          const ringCycle = (p * 1.65) % 1;
          const ringAlpha = Math.sin(ringCycle * Math.PI) * (0.24 + p * 0.42);
          const ringScale = 1.24 - ringCycle * 0.48;
          pressure.style.opacity = `${ringAlpha.toFixed(3)}`;
          pressure.style.transform = `scale(${ringScale.toFixed(3)})`;
        }
      } else if (stage === 'unlock') {
        const e = easeOutCubic(unlockProgress);
        const pop = Math.sin(Math.min(1, unlockProgress * 1.35) * Math.PI) * 0.08;
        wrap.style.opacity = '1';
        wrap.style.transform = 'none';
        rig.style.transform = `translate3d(0, ${(-e * 5).toFixed(1)}px, 0) scale(${(1.04 + pop).toFixed(3)})`;

        if (closedImg) {
          closedImg.style.opacity = `${Math.max(0, 1 - unlockProgress * 4.2).toFixed(3)}`;
          closedImg.style.transform = `scale(${(1 + e * 0.08).toFixed(3)})`;
        }
        if (openImg) {
          const openVis = Math.min(1, unlockProgress * 3.8);
          openImg.style.opacity = `${openVis.toFixed(3)}`;
          openImg.style.transform = `scale(${(0.94 + e * 0.1 + pop * 0.5).toFixed(3)})`;
          openImg.style.filter = `brightness(${(1.26 - e * 0.18).toFixed(2)}) drop-shadow(0 0 24px rgba(255,255,255,0.48))`;
        }
        if (aura) {
          aura.style.opacity = `${(0.94 - e * 0.16).toFixed(3)}`;
          aura.style.transform = `scale(${(1.16 + e * 0.36).toFixed(3)})`;
        }
        if (lidWrap) {
          lidWrap.style.transform = `perspective(640px) rotateX(${(10 + e * 58).toFixed(1)}deg) translateY(${(-4.5 - e * 22).toFixed(1)}px) scaleY(${(1 - e * 0.14).toFixed(3)})`;
        }
        if (lockWrap) {
          lockWrap.style.opacity = `${Math.max(0, 1 - e * 2.25).toFixed(3)}`;
          lockWrap.style.transform = `translate3d(0, ${(-e * 18).toFixed(1)}px, 0) scale(${(1.11 + e * 0.45).toFixed(3)})`;
        }

        if (seam) seam.style.opacity = '1';
        if (fracture) fracture.style.opacity = `${Math.max(0.25, 1 - e * 0.6).toFixed(3)}`;
        if (cavity) cavity.style.opacity = '1';
        if (beam) {
          beam.style.opacity = `${Math.min(1, 0.42 + e * 0.66).toFixed(3)}`;
          beam.style.transform = `scaleY(${(0.54 + e * 0.54).toFixed(3)}) scaleX(${(0.82 + e * 0.28).toFixed(3)})`;
        }
        if (flare) {
          flare.style.opacity = '1';
          flare.style.transform = `scaleX(${(0.84 + e * 0.64).toFixed(3)})`;
        }
        if (floorGlow) {
          floorGlow.style.opacity = `${(0.84 + e * 0.12).toFixed(3)}`;
          floorGlow.style.transform = `scale(${(1.06 + e * 0.28).toFixed(3)})`;
        }
        if (pressure) {
          pressure.style.opacity = `${Math.max(0, 0.52 - e * 1.15).toFixed(3)}`;
          pressure.style.transform = `scale(${(0.84 + e * 0.92).toFixed(3)})`;
        }
      } else if (stage === 'handoff') {
        const e = easeInOutCubic(handoffProgress);
        wrap.style.opacity = `${Math.max(0, 1 - e).toFixed(3)}`;
        wrap.style.transform = `translate3d(0, ${(e * 14).toFixed(1)}px, 0) scale(${(1 - e * 0.16).toFixed(3)})`;
        if (beam) {
          beam.style.opacity = `${Math.max(0, 1 - e * 1.3).toFixed(3)}`;
        }
        if (flare) {
          flare.style.opacity = `${Math.max(0, 1 - e).toFixed(3)}`;
          flare.style.transform = `scaleX(${(1.48 + e * 0.65).toFixed(3)})`;
        }
        if (pressure) pressure.style.opacity = '0';
      } else {
        wrap.style.opacity = '0';
      }
    };

    const paintReel = (geom: ReelGeometry, isLanded: boolean) => {
      const viewport = viewportRef.current;
      const track = trackRef.current;
      if (!viewport || !track) return;

      const viewWidth = viewport.clientWidth || 348;
      const halfView = viewWidth / 2;
      const blur = isLanded ? 0 : motionBlurPx(velPx);
      track.style.filter = blur > 0 ? `blur(${blur}px)` : '';

      const firstIdx = Math.floor((posPx - halfView) / geom.pitchPx) - 1;
      for (let offset = 0; offset < SLOT_COUNT; offset++) {
        const idx = firstIdx + offset;
        const slot = ((idx % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
        const tileEl = tileElsRef.current[slot];
        const imgEl = tileImgRefs.current[slot];
        if (!tileEl || !imgEl) continue;

        const emote = resolveEmoteForIndex(idx);
        if (slotAssignedIdx[slot] !== idx) {
          slotAssignedIdx[slot] = idx;
          if (emote) {
            tileEl.dataset.tier = emote.tier;
            tileEl.dataset.emoteId = emote.id;
            const nextSrc = twitchEmoteImageUrl(emote.id, {
              still: stillRef.current || (!isLanded && emote.animated),
              dark: darkRef.current,
              tier: '2x',
            });
            if (imgEl.getAttribute('src') !== nextSrc) {
              imgEl.src = nextSrc;
            }
            imgEl.style.opacity = '1';
          } else {
            tileEl.dataset.tier = 'uncommon';
            imgEl.removeAttribute('src');
            imgEl.style.opacity = '0';
          }
        }

        const tileLeft = idx * geom.pitchPx - posPx + halfView;
        const isWinner = isLanded && plan !== null && idx === plan.landingIndex;
        const scale = isWinner ? 1.15 : isLanded ? 0.94 : 1;
        tileEl.style.width = `${geom.tilePx}px`;
        tileEl.style.height = `${geom.tilePx}px`;
        tileEl.style.transform = `translate3d(${tileLeft.toFixed(1)}px, -50%, 0) scale(${scale})`;
        tileEl.classList.toggle('sn-reel-tile--winner', isWinner);
        tileEl.classList.toggle('sn-reel-tile--dimmed', isLanded && !isWinner);

        if (isWinner && emote && emote.animated && !stillRef.current) {
          const animSrc = twitchEmoteImageUrl(emote.id, { still: false, dark: darkRef.current, tier: '3x' });
          if (imgEl.getAttribute('src') !== animSrc) {
            imgEl.src = animSrc;
          }
        }
      }

      // Prune stale off-screen cache entries well behind the viewport.
      if (tileCache.size > 48) {
        const cutoff = firstIdx - 6;
        for (const key of tileCache.keys()) {
          if (key < cutoff) tileCache.delete(key);
        }
      }
    };

    const triggerLanding = (pull: QueuedPull, geom: ReelGeometry) => {
      stage = 'landed';
      stageElapsedMs = 0;
      landedHoldElapsed = 0;
      stampThudPlayed = false;
      setVisualPhase('landed');
      setLandedPull(pull);
      setLandedTier(pull.tier);
      setRingKey((k) => k + 1);
      setCompletedTiers((prev) => [...prev, pull.tier]);

      chestReelSound.playTierHit(pull.tier);

      const stageRect = stageRef.current?.getBoundingClientRect();
      const cx = (stageRect?.width ?? 348) / 2;
      const cy = (stageRect?.height ?? 304) * 0.48;
      spawnTierBurst(particles, pull.tier, cx, cy, rngRef.current);

      if (pull.tier === 'epic') {
        flashOpacity = 0.34;
        shakeRemainMs = 260;
        shakeAmp = 3;
      } else if (pull.tier === 'divine') {
        flashOpacity = 0.74;
        shakeRemainMs = 420;
        shakeAmp = 5;
        fountainRemainMs = 1200;
        fountainAccumMs = 0;
      } else {
        flashOpacity = 0.14;
      }

      paintReel(geom, true);
    };

    let lastFrameAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const frame = (now: number) => {
      if (stopped) return;
      const dtMs = Math.min(48, Math.max(1, now - lastFrameAt));
      const dtSec = dtMs / 1000;
      lastFrameAt = now;
      stageElapsedMs += dtMs;

      const stageRect = stageRef.current?.getBoundingClientRect();
      const stageWidth = stageRect?.width || stageRef.current?.clientWidth || 348;
      const stageHeight = stageRect?.height || stageRef.current?.clientHeight || 304;
      const geom = geometryForWidth(stageWidth);

      const currentChargeMs = chargeDurationMs(sessionIndexRef.current, currentBatchIdx);
      const currentSpinupMs = spinupDurationMs(sessionIndexRef.current, currentBatchIdx);

      // Lazily populate real pull queue ONLY once Rust settles with actual results.
      if (!queue && phaseRef.current === 'settled' && resultsRef.current) {
        const expanded = expandResultsToPullQueue(resultsRef.current);
        if (expanded.length === 0) {
          stopped = true;
          chestReelSound.cutAudio();
          onSettledRef.current();
          return;
        }
        queue = expanded;
        setBatchTotal(expanded.length);
      }

      if (stage === 'charge') {
        const p = Math.min(1, stageElapsedMs / currentChargeMs);
        paintVault(p, 0, 0, stageElapsedMs / 1000);
        if (p > 0.1) {
          chargeMoteAccumMs += dtMs;
          const interval = Math.max(26, 68 - p * 38);
          if (chargeMoteAccumMs >= interval) {
            chargeMoteAccumMs = 0;
            spawnChargeMote(particles, stageWidth / 2, stageHeight * 0.47, chestKindRef.current, rngRef.current);
          }
        }
        if (p >= 1) {
          stage = 'unlock';
          stageElapsedMs = 0;
          flashOpacity = 0.28;
          shakeRemainMs = 160;
          shakeAmp = 2.2;
          spawnLockShatter(particles, stageWidth / 2, stageHeight * 0.46, chestKindRef.current, rngRef.current);
          chestReelSound.playUnlock();
        }
      } else if (stage === 'unlock') {
        const p = Math.min(1, stageElapsedMs / REEL_TIMING.unlockMs);
        paintVault(1, p, 0, stageElapsedMs / 1000);
        if (p >= 1) {
          stage = 'handoff';
          stageElapsedMs = 0;
          setVisualPhase('reel');
        }
      } else if (stage === 'handoff') {
        const p = Math.min(1, stageElapsedMs / REEL_TIMING.handoffMs);
        paintVault(1, 1, p, stageElapsedMs / 1000);
        const bay = bayRef.current;
        if (bay) {
          const e = easeOutCubic(p);
          bay.style.opacity = `${e.toFixed(3)}`;
          bay.style.transform = `scaleX(${(0.94 + e * 0.06).toFixed(3)}) scaleY(${(0.92 + e * 0.08).toFixed(3)})`;
        }
        paintReel(geom, false);
        if (p >= 1) {
          stage = 'windup';
          stageElapsedMs = 0;
          if (bay) {
            bay.style.opacity = '1';
            bay.style.transform = 'none';
          }
        }
      } else if (stage === 'windup') {
        const p = Math.min(1, stageElapsedMs / REEL_TIMING.windupMs);
        const pullBack = -22 * Math.sin(p * Math.PI);
        posPx = pullBack;
        velPx = 0;
        paintReel(geom, false);
        if (p >= 1) {
          stage = 'spinup';
          stageElapsedMs = 0;
          posPx = 0;
          lastCrossedIdx = 0;
        }
      } else if (stage === 'spinup') {
        const p = Math.min(1, stageElapsedMs / currentSpinupMs);
        velPx = easeOutCubic(p) * REEL_TIMING.cruiseVelPxPerSec;
        posPx += velPx * dtSec;
        paintReel(geom, false);
        if (p >= 1) {
          stage = 'cruise';
          stageElapsedMs = 0;
          cruiseElapsedMs = 0;
        }
      } else if (stage === 'cruise') {
        cruiseElapsedMs += dtMs;
        if (!queue && cruiseElapsedMs > REEL_TIMING.waitThresholdMs) {
          const targetVel = REEL_TIMING.waitSlowVelPxPerSec;
          velPx += (targetVel - velPx) * Math.min(1, dtSec * 2.4);
          if (!waitingBannerShown) {
            waitingBannerShown = true;
            setWaitingLong(true);
          }
        } else {
          velPx = REEL_TIMING.cruiseVelPxPerSec;
        }
        posPx += velPx * dtSec;

        // Only lock in the landing trajectory when real results exist and minimum cruise beat has passed.
        const minCruiseMs = currentBatchIdx > 0 ? 180 : 340;
        if (queue && cruiseElapsedMs >= minCruiseMs) {
          const pull = queue[currentBatchIdx];
          plan = planLandingTrajectory({
            currentPosPx: posPx,
            geometry: geom,
            pull,
            pool: getPool(),
            batchIndex: currentBatchIdx,
            rng: rngRef.current,
          });
          tileCache.delete(plan.landingIndex);
          if (plan.neighborIndex !== null) tileCache.delete(plan.neighborIndex);
          slotAssignedIdx.fill(-999999);
          stage = 'decel';
          stageElapsedMs = 0;
          if (waitingBannerShown) {
            waitingBannerShown = false;
            setWaitingLong(false);
          }
          chestReelSound.playDecelSwell(plan.decelDurationMs);
        }
        paintReel(geom, false);
      } else if (stage === 'decel' && plan && queue) {
        const prevPos = posPx;
        const p = Math.min(1, stageElapsedMs / plan.decelDurationMs);
        const eased = easeOutQuint(p);
        posPx = plan.startPosPx + (plan.decelEndPosPx - plan.startPosPx) * eased;
        velPx = (posPx - prevPos) / dtSec;
        paintReel(geom, false);
        if (p >= 1) {
          stageElapsedMs = 0;
          if (plan.nearMissMode === 'short') {
            stage = 'hold_short';
          } else if (plan.nearMissMode === 'none') {
            stage = 'settle';
          } else {
            const pull = queue[currentBatchIdx];
            if (pull.tier === 'divine') {
              stage = 'beat';
            } else {
              triggerLanding(pull, geom);
            }
          }
        }
      } else if (stage === 'hold_short' && plan) {
        velPx = 0;
        paintReel(geom, false);
        if (stageElapsedMs >= REEL_TIMING.shortHoldMs) {
          stage = 'snap_back';
          stageElapsedMs = 0;
        }
      } else if (stage === 'snap_back' && plan && queue) {
        const prevPos = posPx;
        const p = Math.min(1, stageElapsedMs / REEL_TIMING.shortSnapMs);
        const e = easeInOutCubic(p);
        posPx = plan.decelEndPosPx + (plan.finalPosPx - plan.decelEndPosPx) * e;
        velPx = (posPx - prevPos) / dtSec;
        paintReel(geom, false);
        if (p >= 1) {
          stageElapsedMs = 0;
          const pull = queue[currentBatchIdx];
          if (pull.tier === 'divine') {
            stage = 'beat';
          } else {
            triggerLanding(pull, geom);
          }
        }
      } else if (stage === 'settle' && plan && queue) {
        const prevPos = posPx;
        const p = Math.min(1, stageElapsedMs / REEL_TIMING.settleMs);
        const e = easeOutCubic(p);
        posPx = plan.decelEndPosPx + (plan.finalPosPx - plan.decelEndPosPx) * e;
        velPx = (posPx - prevPos) / dtSec;
        paintReel(geom, false);
        if (p >= 1) {
          stageElapsedMs = 0;
          const pull = queue[currentBatchIdx];
          if (pull.tier === 'divine') {
            stage = 'beat';
          } else {
            triggerLanding(pull, geom);
          }
        }
      } else if (stage === 'beat' && queue) {
        velPx = 0;
        paintReel(geom, false);
        if (stageElapsedMs >= REEL_TIMING.divineBeatMs) {
          triggerLanding(queue[currentBatchIdx], geom);
        }
      } else if (stage === 'landed' && queue) {
        const pull = queue[currentBatchIdx];
        landedHoldElapsed += dtMs;
        if (!stampThudPlayed && landedHoldElapsed >= 190) {
          stampThudPlayed = true;
          chestReelSound.playStampThud();
        }
        if (fountainRemainMs > 0) {
          fountainRemainMs = Math.max(0, fountainRemainMs - dtMs);
          fountainAccumMs += dtMs;
          if (fountainAccumMs >= 42) {
            fountainAccumMs = 0;
            emitDivineFountain(particles, stageWidth / 2, stageHeight * 0.5, 4, rngRef.current);
          }
        }
        const isLast = currentBatchIdx >= queue.length - 1;
        const holdGoal = isLast ? LANDED_HOLD_MS[pull.tier] : BATCH_MID_HOLD_MS[pull.tier];
        if (landedHoldElapsed >= holdGoal) {
          if (!isLast) {
            currentBatchIdx += 1;
            startChestStage(currentBatchIdx);
          } else {
            stopped = true;
            onSettledRef.current();
            return;
          }
        }
      }

      // Trigger tile-crossing tick audio + mobile haptics while reel is moving.
      if (stage === 'spinup' || stage === 'cruise' || stage === 'decel' || stage === 'snap_back') {
        const tileIdx = Math.floor(posPx / geom.pitchPx);
        if (tileIdx !== lastCrossedIdx) {
          lastCrossedIdx = tileIdx;
          const vNorm = Math.min(1, Math.abs(velPx) / REEL_TIMING.cruiseVelPxPerSec);
          chestReelSound.playTick(vNorm, IS_MOBILE);
        }
      }

      // Flash decay & stage micro-shake.
      if (flashRef.current) {
        if (flashOpacity > 0.005) {
          flashOpacity = Math.max(0, flashOpacity - dtSec * 2.6);
          flashRef.current.style.opacity = flashOpacity.toFixed(3);
        } else if (flashRef.current.style.opacity !== '0') {
          flashRef.current.style.opacity = '0';
        }
      }

      if (stageInnerRef.current) {
        if (shakeRemainMs > 0) {
          shakeRemainMs = Math.max(0, shakeRemainMs - dtMs);
          const decay = shakeRemainMs / 350;
          const sx = (rngRef.current() * 2 - 1) * shakeAmp * decay;
          const sy = (rngRef.current() * 2 - 1) * shakeAmp * decay;
          stageInnerRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        } else if (stageInnerRef.current.style.transform !== '') {
          stageInnerRef.current.style.transform = '';
        }
      }

      // Render particles canvas.
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          stepAndDrawParticles(ctx, canvas.width / dpr, canvas.height / dpr, particles, dtSec);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
    };
  }, [fullRunning]);

  const handleToggleMute = useCallback((e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const next = !chestReelSound.isMuted();
    chestReelSound.setMuted(next);
    setMuted(next);
  }, []);

  const handleSkipButton = useCallback((e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    chestReelSound.cutAudio();
    onSkipRef.current();
  }, []);

  const handleStageClick = useCallback((e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - mountedAtRef.current;
    if (elapsed < REEL_TIMING.skipGuardMs) return;
    chestReelSound.cutAudio();
    onSkipRef.current();
  }, []);

  const remainingAfterCurrent = Math.max(0, batchTotal - batchIndex - 1);
  const skipLabel =
    remainingAfterCurrent > 0
      ? t('legendary-reel-skip-more', { count: remainingAfterCurrent })
      : t('legendary-reel-skip');

  const statusText = waitingLong
    ? t('legendary-reel-waiting')
    : batchTotal > 1
      ? t('legendary-reel-chest-of', { index: batchIndex + 1, total: batchTotal })
      : null;

  const showRays = effectiveMode === 'full' && visualPhase === 'landed' && landedTier !== null && landedTier !== 'uncommon';
  const spinRays = landedTier === 'epic' || landedTier === 'divine';
  const showSecondRing = landedTier === 'epic' || landedTier === 'divine';

  return (
    <div
      ref={stageRef}
      role="region"
      aria-label={t('legendary-reel-stage-label')}
      data-chest-reel=""
      data-motion-kind={effectiveMode}
      data-visual-phase={effectiveMode === 'full' ? visualPhase : calmReveal ? 'landed' : 'chest'}
      data-tier={landedTier ?? undefined}
      data-landed={visualPhase === 'landed' || !!calmReveal ? 'true' : 'false'}
      className="sn-reel-stage"
      onClick={handleStageClick}
    >
      <div ref={stageInnerRef} className="sn-reel-stage-inner">
        <div className="sn-reel-fx" aria-hidden="true">
          <div className="sn-reel-wash" />
          {showRays && <div className={`sn-reel-rays${spinRays ? ' sn-reel-rays--spin' : ''}`} />}
          {effectiveMode === 'full' && landedTier === 'divine' && <div className="sn-reel-divine-core" />}
          {effectiveMode === 'full' && visualPhase === 'landed' && ringKey > 0 && (
            <>
              <div key={`r1-${ringKey}`} className="sn-reel-ring" />
              {showSecondRing && <div key={`r2-${ringKey}`} className="sn-reel-ring sn-reel-ring--second" />}
            </>
          )}
        </div>

        <canvas ref={canvasRef} className="sn-reel-particles" aria-hidden="true" />
        <div ref={flashRef} className="sn-reel-flash" aria-hidden="true" />

        <div className="sn-reel-hud">
          {statusText ? (
            <span className="sn-reel-status-pill" data-reel-status="">
              <span className="truncate">{statusText}</span>
            </span>
          ) : (
            <span aria-hidden="true" />
          )}
          <div className="sn-reel-hud-actions">
            {effectiveMode !== 'off' && (
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? t('legendary-reel-unmute') : t('legendary-reel-mute')}
                aria-pressed={muted}
                data-reel-mute=""
                className="sn-reel-hud-btn sn-reel-hud-btn--icon"
              >
                {muted ? <SpeakerSlash size={14} weight="bold" aria-hidden /> : <SpeakerHigh size={14} weight="bold" aria-hidden />}
              </button>
            )}
            <button
              type="button"
              onClick={handleSkipButton}
              data-reel-skip=""
              className="sn-reel-hud-btn"
            >
              <FastForward size={13} weight="bold" aria-hidden />
              <span>{skipLabel}</span>
            </button>
          </div>
        </div>

        <div className="sn-reel-center">
          {effectiveMode === 'full' ? (
            <>
              <div
                ref={chestWrapRef}
                className="sn-reel-chest-wrap"
                data-kind={chestKind}
                data-vault-scene=""
                aria-hidden="true"
              >
                <div className="sn-vault-pedestal">
                  <div className="sn-vault-shadow" />
                  <div ref={vaultFloorGlowRef} className="sn-vault-floor-glow" />
                </div>

                <div ref={vaultPressureRef} className="sn-vault-pressure" />

                <div ref={vaultBeamRef} className="sn-vault-beam">
                  <div className="sn-vault-beam-cone" />
                  <div className="sn-vault-beam-flutes" />
                </div>

                <div ref={vaultFlareRef} className="sn-vault-flare" />

                <div ref={vaultRigRef} className="sn-vault-rig">
                  <div ref={vaultAuraRef} className="sn-vault-art-aura" />

                  {!artFailed ? (
                    <>
                      <img
                        ref={vaultClosedImgRef}
                        src={twitchChestImageUrl(chestKind, false)}
                        alt=""
                        draggable={false}
                        decoding={IMG_DECODING}
                        referrerPolicy="no-referrer"
                        onError={() => setArtFailed(true)}
                        className="sn-vault-art-layer sn-vault-art-layer--closed"
                        data-vault-art="closed"
                      />
                      <img
                        ref={vaultOpenImgRef}
                        src={twitchChestImageUrl(chestKind, true)}
                        alt=""
                        draggable={false}
                        decoding={IMG_DECODING}
                        referrerPolicy="no-referrer"
                        onError={() => setArtFailed(true)}
                        className="sn-vault-art-layer sn-vault-art-layer--open"
                        data-vault-art="open"
                      />
                    </>
                  ) : (
                    <>
                      {/* Offline fallback: Faceted 3D Obsidian & Prismatic-Glass Loot Vault */}
                      <svg viewBox="0 0 180 132" className="sn-vault-layer" data-vault-art="fallback-svg">
                        <defs>
                          <linearGradient id={bodyGradId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--sn-vault-body-hi)" />
                            <stop offset="56%" stopColor="var(--sn-vault-body-mid)" />
                            <stop offset="100%" stopColor="var(--sn-vault-body-lo)" />
                          </linearGradient>
                          <linearGradient id={trimGradId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--sn-vault-trim-hi)" />
                            <stop offset="44%" stopColor="var(--sn-vault-trim-mid)" />
                            <stop offset="100%" stopColor="var(--sn-vault-trim-lo)" />
                          </linearGradient>
                          <linearGradient id={seamGradId} x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="var(--sn-vault-core-left)" stopOpacity="0.1" />
                            <stop offset="22%" stopColor="var(--sn-vault-core-left)" stopOpacity="0.95" />
                            <stop offset="45%" stopColor="#ffffff" stopOpacity="1" />
                            <stop offset="55%" stopColor="#ffffff" stopOpacity="1" />
                            <stop offset="78%" stopColor="var(--sn-vault-core-right)" stopOpacity="0.95" />
                            <stop offset="100%" stopColor="var(--sn-vault-core-right)" stopOpacity="0.1" />
                          </linearGradient>
                          <radialGradient id={cavityGradId} cx="50%" cy="62%" r="54%">
                            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                            <stop offset="40%" stopColor="var(--sn-vault-core-left)" stopOpacity="0.82" />
                            <stop offset="72%" stopColor="var(--sn-vault-core-right)" stopOpacity="0.45" />
                            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                          </radialGradient>
                        </defs>

                        <g ref={vaultCavityRef} opacity="0">
                          <path d="M29 52 H151 L155 64 H25 Z" fill="#0d0d11" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                          <ellipse cx="90" cy="60" rx="58" ry="14" fill={`url(#${cavityGradId})`} />
                          <rect x="44" y="57" width="92" height="5" rx="2.5" fill="#ffffff" opacity="0.95" />
                        </g>

                        <path
                          d="M24 62 H156 V105 L140 119 H40 L24 105 Z"
                          fill={`url(#${bodyGradId})`}
                          stroke="#41414D"
                          strokeWidth="1.4"
                          strokeLinejoin="round"
                        />
                        <path d="M25.5 63.5 H44 V117.5 L40.5 117.8 L25.5 104.5 Z" fill="rgba(255,255,255,0.045)" />
                        <path d="M154.5 63.5 H136 V117.5 L139.5 117.8 L154.5 104.5 Z" fill="rgba(0,0,0,0.34)" />
                        <path d="M44 108 H136 L132 117.5 H48 Z" fill="rgba(0,0,0,0.38)" />
                        <path d="M46 63 H56.5 V118 H46 Z" fill={`url(#${trimGradId})`} opacity="0.92" />
                        <path d="M123.5 63 H134 V118 H123.5 Z" fill={`url(#${trimGradId})`} opacity="0.92" />
                        <path d="M47 64 V117 M124.5 64 V117" stroke="rgba(255,255,255,0.34)" strokeWidth="0.9" />

                        <g ref={vaultFractureRef} opacity="0">
                          <g stroke={`url(#${seamGradId})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.45">
                            <path d="M90 66 L76 76 L67 74 L59 86" />
                            <path d="M90 66 L104 76 L113 74 L121 86" />
                            <path d="M90 72 L83 88 L87 101" />
                            <path d="M90 72 L97 88 L93 101" />
                          </g>
                          <g stroke="#ffffff" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M90 66 L76 76 L67 74 L59 86" />
                            <path d="M90 66 L104 76 L113 74 L121 86" />
                            <path d="M90 72 L83 88 L87 101" />
                            <path d="M90 72 L97 88 L93 101" />
                          </g>
                        </g>

                        <g ref={vaultSeamRef} opacity="0.48">
                          <rect x="24" y="59.5" width="132" height="5.2" rx="2.6" fill={`url(#${seamGradId})`} />
                          <rect x="40" y="61.1" width="100" height="2" rx="1" fill="#ffffff" />
                        </g>
                      </svg>

                      <div ref={vaultLidWrapRef} className="sn-vault-lid-wrap">
                        <svg viewBox="0 0 180 132" className="sn-vault-layer">
                          <defs>
                            <linearGradient id={crownGradId} x1="0.1" y1="0" x2="0.2" y2="1">
                              <stop offset="0%" stopColor="var(--sn-vault-metal-hi)" />
                              <stop offset="52%" stopColor="var(--sn-vault-metal-mid)" />
                              <stop offset="100%" stopColor="var(--sn-vault-metal-lo)" />
                            </linearGradient>
                            <linearGradient id={lidGradId} x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="var(--sn-vault-body-hi)" />
                              <stop offset="50%" stopColor="var(--sn-vault-metal-mid)" />
                              <stop offset="100%" stopColor="var(--sn-vault-body-lo)" />
                            </linearGradient>
                            <linearGradient id={bevelGradId} x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.06" />
                              <stop offset="28%" stopColor="var(--sn-vault-core-left)" stopOpacity="0.55" />
                              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.96" />
                              <stop offset="72%" stopColor="var(--sn-vault-core-right)" stopOpacity="0.55" />
                              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.06" />
                            </linearGradient>
                            <linearGradient id={sweepGradId} x1="0" y1="0" x2="1" y2="0.35">
                              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                              <stop offset="38%" stopColor="var(--sn-vault-core-left)" stopOpacity="0.26" />
                              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.55" />
                              <stop offset="62%" stopColor="var(--sn-vault-core-right)" stopOpacity="0.22" />
                              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                            </linearGradient>
                            <clipPath id={lidClipId}>
                              <path d="M44 19 H136 L158 51 V61.5 H22 V51 Z" />
                            </clipPath>
                          </defs>

                          <path
                            d="M44 19 H136 L158 51 V61.5 H22 V51 Z"
                            fill={`url(#${lidGradId})`}
                            stroke="#525260"
                            strokeWidth="1.4"
                            strokeLinejoin="round"
                          />
                          <path d="M45 20.4 H135 L153.5 48.5 H26.5 Z" fill={`url(#${crownGradId})`} />
                          <path d="M23.5 50.5 H156.5 V60.5 H23.5 Z" fill="rgba(8,8,11,0.52)" />
                          <path d="M46 20.4 H134" stroke={`url(#${bevelGradId})`} strokeWidth="1.8" strokeLinecap="round" />
                          <path d="M28 49.4 H152" stroke="rgba(255,255,255,0.22)" strokeWidth="1" strokeLinecap="round" />
                          <path d="M54 19.8 H64 L56.5 60.8 H45.8 Z" fill={`url(#${trimGradId})`} opacity="0.95" />
                          <path d="M126 19.8 H116 L123.5 60.8 H134.2 Z" fill={`url(#${trimGradId})`} opacity="0.95" />
                          <g clipPath={`url(#${lidClipId})`}>
                            <rect
                              ref={vaultSweepRef}
                              x="0"
                              y="12"
                              width="76"
                              height="60"
                              fill={`url(#${sweepGradId})`}
                              transform="translate(-110 0)"
                            />
                          </g>
                        </svg>
                      </div>

                      <div ref={vaultLockWrapRef} className="sn-vault-lock-wrap">
                        <svg viewBox="0 0 180 132" className="sn-vault-layer">
                          <defs>
                            <linearGradient id={gemGradId} x1="0.1" y1="0" x2="0.9" y2="1">
                              <stop offset="0%" stopColor="#ffffff" />
                              <stop offset="32%" stopColor="var(--sn-vault-core-left)" />
                              <stop offset="68%" stopColor="var(--sn-vault-core-right)" />
                              <stop offset="100%" stopColor="#ff7ad9" />
                            </linearGradient>
                          </defs>
                          <rect x="63" y="59.5" width="9" height="5" rx="1.5" fill={`url(#${trimGradId})`} />
                          <rect x="108" y="59.5" width="9" height="5" rx="1.5" fill={`url(#${trimGradId})`} />
                          <path
                            d="M90 42.5 L109.5 62 L90 81.5 L70.5 62 Z"
                            fill="#111116"
                            stroke={`url(#${trimGradId})`}
                            strokeWidth="2.1"
                            strokeLinejoin="round"
                          />
                          <path d="M90 48.2 L103.8 62 L90 75.8 L76.2 62 Z" fill={`url(#${gemGradId})`} />
                          <path d="M90 48.2 L76.2 62 L90 62 Z" fill="rgba(255,255,255,0.82)" />
                          <path d="M90 48.2 L103.8 62 L90 62 Z" fill="rgba(255,255,255,0.46)" />
                          <path d="M90 54.5 L92.6 62 L90 69.5 L87.4 62 Z" fill="#ffffff" />
                          <path d="M82.5 62 L90 59.6 L97.5 62 L90 64.4 Z" fill="#ffffff" />
                        </svg>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div
                ref={bayRef}
                className="sn-reel-bay"
                style={{ opacity: visualPhase === 'chest' ? 0 : 1 }}
              >
                <div
                  ref={viewportRef}
                  className="sn-reel-viewport"
                  data-reel-viewport=""
                >
                  <div ref={trackRef} className="sn-reel-track">
                    {SLOT_INDICES.map((slot) => (
                      <div
                        key={slot}
                        ref={(el) => {
                          tileElsRef.current[slot] = el;
                        }}
                        className="sn-reel-tile"
                        style={{ width: geometry.tilePx, height: geometry.tilePx }}
                        data-reel-slot={slot}
                      >
                        <img
                          ref={(el) => {
                            tileImgRefs.current[slot] = el;
                          }}
                          alt=""
                          draggable={false}
                          decoding={IMG_DECODING}
                          referrerPolicy="no-referrer"
                          className="sn-reel-tile-img"
                          style={{ width: geometry.emotePx, height: geometry.emotePx }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div
                  className={`sn-reel-needle${visualPhase === 'landed' ? ' sn-reel-needle--faded' : ''}`}
                  aria-hidden="true"
                />
              </div>
            </>
          ) : effectiveMode === 'calm' ? (
            <div className="sn-reel-calm" data-reel-calm="">
              <div className="sn-reel-calm-glow" aria-hidden="true" />
              {calmReveal ? (
                <div className="sn-reel-calm-card" data-tier={calmReveal.tier}>
                  <img
                    src={twitchEmoteImageUrl(calmReveal.id, { still, dark, tier: '3x' })}
                    alt=""
                    draggable={false}
                    decoding={IMG_DECODING}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 object-contain"
                  />
                  <span className="sn-reel-banner-name">
                    <LegendaryName
                      name={calmReveal.token}
                      legendary={{ tier: calmReveal.tier, family: calmReveal.family }}
                    />
                  </span>
                  <span className="sn-reel-banner-meta">
                    <LegendaryTierWord tier={calmReveal.tier} />
                  </span>
                </div>
              ) : (
                <EmoteChestGlyph variant="artwork" chestKind={chestKind} active size={76} />
              )}
            </div>
          ) : (
            <div className="sn-reel-calm" data-reel-off="">
              <EmoteChestGlyph variant="artwork" chestKind={chestKind} active size={68} />
              <p className="text-[12.5px] font-medium text-textSecondary">{t('legendary-reel-waiting')}</p>
            </div>
          )}
        </div>

        <div className="sn-reel-footer">
          {effectiveMode === 'full' && visualPhase === 'landed' && landedPull && (
            <div className="sn-reel-banner" data-reel-landed-banner="">
              <span className="sn-reel-banner-name">
                <LegendaryName
                  name={landedPull.token}
                  legendary={{ tier: landedPull.tier, family: landedPull.family }}
                />
              </span>
              <span className="sn-reel-banner-meta">
                <LegendaryTierWord tier={landedPull.tier} />
                {landedPull.isNew ? (
                  <span className="sn-reel-stamp" data-reel-stamp="new">
                    {t('legendary-new')}
                  </span>
                ) : (
                  <span className="sn-reel-stamp sn-reel-stamp--dup" data-reel-stamp="duplicate">
                    {t('legendary-duplicate')}
                  </span>
                )}
              </span>
            </div>
          )}
          {batchTotal > 1 && (
            <div className="sn-reel-dots" aria-hidden="true" data-reel-dots="">
              {Array.from({ length: batchTotal }, (_, i) => {
                const doneTier = completedTiers[i];
                const isActive = i === batchIndex && !doneTier;
                return (
                  <span
                    key={i}
                    data-tier={doneTier}
                    className={`sn-reel-dot${doneTier ? ' sn-reel-dot--done' : isActive ? ' sn-reel-dot--active' : ''}`}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
