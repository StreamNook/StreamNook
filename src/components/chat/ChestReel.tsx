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
  const woodGradId = `${uid}-wood`;
  const trimGradId = `${uid}-trim`;
  const leakGradId = `${uid}-leak`;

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

  const stageRef = useRef<HTMLDivElement>(null);
  const stageInnerRef = useRef<HTMLDivElement>(null);
  const chestWrapRef = useRef<HTMLDivElement>(null);
  const chestBodyRef = useRef<SVGGElement>(null);
  const chestLidRef = useRef<SVGGElement>(null);
  const chestLatchRef = useRef<SVGGElement>(null);
  const chestLeakRef = useRef<SVGGElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tileElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const tileImgRefs = useRef<Array<HTMLImageElement | null>>([]);

  const phaseRef = useRef(phase);
  const resultsRef = useRef(results);
  const seasonRef = useRef(season);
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
    onSettledRef.current = onSettled;
    onSkipRef.current = onSkip;
    darkRef.current = dark;
    stillRef.current = still;
    rngRef.current = rng;
  }, [phase, results, season, onSettled, onSkip, dark, still, rng]);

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

  // Calm (Reduced / Performance mode) path: soft chest light -> crossfade reveal -> settle.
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
      stampThudPlayed = false;
      resetSlots();
      chestReelSound.resetCycle();
      setVisualPhase('chest');
      setLandedPull(null);
      setWaitingLong(false);
      setBatchIndex(nextBatchIdx);
      const dur = chargeDurationMs(sessionIndexRef.current, nextBatchIdx);
      chestReelSound.playCharge(dur);
    };

    startChestStage(0);

    const paintChest = (chargeProgress: number, unlockProgress: number, handoffProgress: number) => {
      const wrap = chestWrapRef.current;
      const body = chestBodyRef.current;
      const lid = chestLidRef.current;
      const latch = chestLatchRef.current;
      const leak = chestLeakRef.current;
      if (!wrap || !body || !lid || !latch || !leak) return;

      if (stage === 'charge') {
        const amp = chargeProgress * chargeProgress * 4.5;
        const sx = (rngRef.current() * 2 - 1) * amp;
        const sy = (rngRef.current() * 2 - 1) * amp * 0.65;
        const rot = (rngRef.current() * 2 - 1) * amp * 0.45;
        wrap.style.opacity = '1';
        wrap.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(1 + chargeProgress * 0.06).toFixed(3)})`;
        lid.style.transform = `translateY(${(-chargeProgress * 2.5).toFixed(2)}px)`;
        latch.style.opacity = '1';
        latch.style.transform = 'none';
        leak.style.opacity = `${Math.min(1, chargeProgress * 1.15).toFixed(3)}`;
      } else if (stage === 'unlock') {
        const e = easeOutCubic(unlockProgress);
        wrap.style.opacity = '1';
        wrap.style.transform = `scale(${(1.06 + e * 0.04).toFixed(3)})`;
        lid.style.transform = `translate(${(-e * 3).toFixed(1)}px, ${(-e * 15).toFixed(1)}px) rotate(${(-e * 14).toFixed(1)}deg)`;
        latch.style.opacity = `${Math.max(0, 1 - e * 2.2).toFixed(3)}`;
        latch.style.transform = `translateY(${(-e * 8).toFixed(1)}px) scale(${(1 - e * 0.3).toFixed(3)})`;
        leak.style.opacity = `${Math.max(0.2, 1 - e * 0.5).toFixed(3)}`;
      } else if (stage === 'handoff') {
        const e = easeInOutCubic(handoffProgress);
        wrap.style.opacity = `${Math.max(0, 1 - e).toFixed(3)}`;
        wrap.style.transform = `scale(${(1.1 - e * 0.24).toFixed(3)})`;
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
        const scale = isWinner ? 1.14 : isLanded ? 0.94 : 1;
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
      const cy = (stageRect?.height ?? 296) * 0.48;
      spawnTierBurst(particles, pull.tier, cx, cy, rngRef.current);

      if (pull.tier === 'epic') {
        flashOpacity = 0.32;
        shakeRemainMs = 260;
        shakeAmp = 3;
      } else if (pull.tier === 'divine') {
        flashOpacity = 0.72;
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

      const stageWidth = stageRef.current?.clientWidth || 348;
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
        paintChest(p, 0, 0);
        if (p >= 1) {
          stage = 'unlock';
          stageElapsedMs = 0;
          flashOpacity = 0.24;
          chestReelSound.playUnlock();
        }
      } else if (stage === 'unlock') {
        const p = Math.min(1, stageElapsedMs / REEL_TIMING.unlockMs);
        paintChest(1, p, 0);
        if (p >= 1) {
          stage = 'handoff';
          stageElapsedMs = 0;
          setVisualPhase('reel');
        }
      } else if (stage === 'handoff') {
        const p = Math.min(1, stageElapsedMs / REEL_TIMING.handoffMs);
        paintChest(1, 1, p);
        const vp = viewportRef.current;
        if (vp) {
          const e = easeOutCubic(p);
          vp.style.opacity = `${e.toFixed(3)}`;
          vp.style.transform = `scale(${(0.95 + e * 0.05).toFixed(3)})`;
        }
        paintReel(geom, false);
        if (p >= 1) {
          stage = 'windup';
          stageElapsedMs = 0;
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
          // Clear cached entries at landing & neighbor slots so real emotes bind immediately.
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
            const stageRect = stageRef.current?.getBoundingClientRect();
            const cx = (stageRect?.width ?? 348) / 2;
            const cy = (stageRect?.height ?? 296) * 0.5;
            emitDivineFountain(particles, cx, cy, 4, rngRef.current);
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
              <div ref={chestWrapRef} className="sn-reel-chest-wrap" aria-hidden="true">
                <svg viewBox="0 0 120 108" className="sn-reel-chest-svg" data-kind={chestKind}>
                  <defs>
                    <linearGradient id={woodGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--sn-reel-chest-wood)" />
                      <stop offset="100%" stopColor="var(--sn-reel-chest-wood-deep)" />
                    </linearGradient>
                    <linearGradient id={trimGradId} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="var(--sn-reel-chest-trim-hi)" />
                      <stop offset="100%" stopColor="var(--sn-reel-chest-trim)" />
                    </linearGradient>
                    <radialGradient id={leakGradId} cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                      <stop offset="45%" stopColor="var(--sn-reel-chest-glow)" stopOpacity="0.72" />
                      <stop offset="100%" stopColor="var(--sn-reel-chest-trim)" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <g ref={chestLeakRef} opacity="0">
                    <ellipse cx="60" cy="48" rx="46" ry="20" fill={`url(#${leakGradId})`} />
                    <path d="M60 46 L18 10 L36 46 Z M60 46 L102 10 L84 46 Z M60 46 L52 2 L68 2 Z" fill="var(--sn-reel-chest-glow)" opacity="0.45" />
                  </g>
                  <g ref={chestBodyRef}>
                    <rect x="18" y="48" width="84" height="44" rx="7" fill={`url(#${woodGradId})`} stroke={`url(#${trimGradId})`} strokeWidth="3" />
                    <rect x="34" y="48" width="7" height="44" fill={`url(#${trimGradId})`} opacity="0.85" />
                    <rect x="79" y="48" width="7" height="44" fill={`url(#${trimGradId})`} opacity="0.85" />
                    <rect x="18" y="46" width="84" height="5" fill="#fff6dc" opacity="0.55" />
                  </g>
                  <g ref={chestLidRef} style={{ transformOrigin: '24px 48px' }}>
                    <path d="M16 48 C16 26, 30 18, 60 18 C90 18, 104 26, 104 48 Z" fill={`url(#${woodGradId})`} stroke={`url(#${trimGradId})`} strokeWidth="3" />
                    <path d="M34 21 L41 21 L41 48 L34 48 Z M79 21 L86 21 L86 48 L79 48 Z" fill={`url(#${trimGradId})`} opacity="0.88" />
                    <path d="M26 30 Q60 22 94 30" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" strokeLinecap="round" />
                  </g>
                  <g ref={chestLatchRef}>
                    <rect x="51" y="42" width="18" height="19" rx="4" fill={`url(#${trimGradId})`} stroke="#23170b" strokeWidth="1.5" />
                    <circle cx="60" cy="50" r="2.6" fill="#23170b" />
                    <path d="M58.5 52 L61.5 52 L62.2 57 L57.8 57 Z" fill="#23170b" />
                  </g>
                </svg>
              </div>

              <div
                ref={viewportRef}
                className="sn-reel-viewport"
                style={{ opacity: visualPhase === 'chest' ? 0 : 1 }}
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
                <EmoteChestGlyph size={48} className="text-accent-on-surface" />
              )}
            </div>
          ) : (
            <div className="sn-reel-calm" data-reel-off="">
              <EmoteChestGlyph size={44} className="text-accent-on-surface" />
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
