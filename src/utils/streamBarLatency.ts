import type { TranslateFn } from '../i18n';
import { behindLiveFromEdge } from './latency';

export type LatencyHealth = 'healthy' | 'drifting' | 'buffering' | 'paused';

export interface HlsLatencySource {
  latency?: number;
  playingDate?: Date | null;
  currentLevel?: number;
  levels?: Array<{ details?: { edge?: number } }>;
  config?: { liveSyncDuration?: number };
  __snPathHint?: string;
}

export interface StreamBarLatencySnapshot {
  latency: number | null;
  buffer: number | null;
  syncTarget: number | null;
  buffering: boolean;
  paused: boolean;
  health: LatencyHealth;
  label: string;
  tooltipStatus: string;
  tooltipHint: string;
  tooltip: string;
  ariaLabel: string;
}

export const LATENCY_PILL_HTML =
  '<span class="sn-latency-pill__dot" aria-hidden="true"></span>' +
  '<span class="sn-latency-pill__value"></span>' +
  '<span class="plyr__tooltip" role="tooltip">' +
  '<span class="sn-latency-tip__row" data-tip-status></span>' +
  '<span class="sn-latency-tip__row sn-latency-tip__hint" data-tip-hint></span>' +
  '</span>';

export function computeBufferSeconds(
  video: Pick<HTMLVideoElement, 'buffered' | 'currentTime'> | null,
): number | null {
  if (!video) return null;
  try {
    const b = video.buffered;
    if (!b || b.length === 0) return null;
    const end = b.end(b.length - 1);
    if (!Number.isFinite(end) || !Number.isFinite(video.currentTime)) return null;
    return Math.max(0, end - video.currentTime);
  } catch {
    return null;
  }
}

export function computeLiveLatencySeconds(
  hls: HlsLatencySource | null,
  video: Pick<HTMLVideoElement, 'currentTime'> | null,
  nowMs: number = Date.now(),
): number | null {
  if (!hls) return null;
  const hlsLat =
    typeof hls.latency === 'number' && Number.isFinite(hls.latency) && hls.latency > 0
      ? hls.latency
      : null;
  if (hls.__snPathHint === 'll' && hlsLat != null) {
    return behindLiveFromEdge(hlsLat);
  }
  if (hlsLat != null) {
    return hlsLat;
  }
  const playingDate = hls.playingDate;
  if (playingDate instanceof Date) {
    const pdtLat = (nowMs - playingDate.getTime()) / 1000;
    if (Number.isFinite(pdtLat) && pdtLat > 0.2 && pdtLat < 60) {
      return pdtLat;
    }
  }
  const lvl =
    typeof hls.currentLevel === 'number' && hls.currentLevel >= 0
      ? hls.levels?.[hls.currentLevel]
      : undefined;
  const edge = lvl?.details?.edge;
  if (typeof edge === 'number' && Number.isFinite(edge) && video && Number.isFinite(video.currentTime)) {
    return Math.max(0, edge - video.currentTime);
  }
  return null;
}

export function classifyLatencyHealth(
  latency: number | null,
  syncTarget: number | null,
  buffering: boolean = false,
  paused: boolean = false,
): LatencyHealth {
  if (paused) return 'paused';
  if (buffering) return 'buffering';
  if (latency == null || !Number.isFinite(latency)) return 'healthy';
  const target = syncTarget != null && Number.isFinite(syncTarget) ? syncTarget : 4;
  if (latency <= target + 3) return 'healthy';
  if (latency <= target + 6) return 'drifting';
  return 'buffering';
}

export function formatLatencyPill(
  latency: number | null,
  t: TranslateFn,
  buffering: boolean = false,
  paused: boolean = false,
): string {
  if (paused) return t('stream-bar-latency-paused');
  if (latency == null || !Number.isFinite(latency)) {
    return buffering ? t('stream-bar-latency-buf') : '';
  }
  const clamped = Math.max(0, latency);
  if (clamped < 59.95) {
    return t('stream-bar-latency-seconds', { seconds: clamped.toFixed(1) });
  }
  const totalSecs = Math.round(clamped);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return t('stream-bar-latency-min-sec', { minutes: mins, seconds: secs });
}

export function buildLatencySnapshot(opts: {
  hls: HlsLatencySource | null;
  video: Pick<HTMLVideoElement, 'buffered' | 'currentTime'> | null;
  buffering: boolean;
  statsOpen: boolean;
  t: TranslateFn;
  paused?: boolean;
  nowMs?: number;
}): StreamBarLatencySnapshot | null {
  const { t } = opts;
  const paused = Boolean(opts.paused);
  const effectiveBuffering = !paused && opts.buffering;
  const latency = computeLiveLatencySeconds(opts.hls, opts.video, opts.nowMs);
  const label = formatLatencyPill(latency, t, effectiveBuffering, paused);
  if (label.length === 0) return null;

  const buffer = computeBufferSeconds(opts.video);
  const rawSync = opts.hls?.config?.liveSyncDuration;
  const syncTarget = typeof rawSync === 'number' && Number.isFinite(rawSync) ? rawSync : null;
  const health = classifyLatencyHealth(latency, syncTarget, effectiveBuffering, paused);

  const statusParts: string[] = [];
  if (paused) {
    statusParts.push(t('stream-bar-latency-paused'));
  } else if (effectiveBuffering) {
    statusParts.push(
      latency != null
        ? t('stream-bar-latency-buffering-behind', { time: label })
        : t('stream-bar-latency-buffering'),
    );
  } else {
    statusParts.push(t('stream-bar-latency-behind-live', { time: label }));
  }
  if (buffer != null) {
    statusParts.push(t('stream-bar-latency-loaded-ahead', { seconds: buffer.toFixed(1) }));
  }
  if (syncTarget != null) {
    statusParts.push(t('stream-bar-latency-aiming-for', { seconds: syncTarget.toFixed(1) }));
  }
  const tooltipStatus = statusParts.join(' · ');
  const clickHint = paused ? t('stream-bar-latency-click-resume') : t('stream-bar-latency-click-live');
  const statsHint = opts.statsOpen
    ? t('stream-bar-latency-right-click-hide-stats')
    : t('stream-bar-latency-right-click-stats');
  const tooltipHint = `${clickHint} · ${statsHint}`;
  const tooltip = `${tooltipStatus}\n${tooltipHint}`;
  const ariaLabel = t('stream-bar-latency-aria', { status: statusParts.join(', '), hint: tooltipHint });

  return {
    latency,
    buffer,
    syncTarget,
    buffering: effectiveBuffering,
    paused,
    health,
    label,
    tooltipStatus,
    tooltipHint,
    tooltip,
    ariaLabel,
  };
}

export function paintLatencyPill(
  btn: HTMLButtonElement,
  snap: StreamBarLatencySnapshot | null,
): void {
  if (!snap || snap.label.length === 0) {
    if (!btn.hidden) btn.hidden = true;
    return;
  }
  if (btn.hidden) btn.hidden = false;
  if (btn.dataset.health !== snap.health) {
    btn.dataset.health = snap.health;
  }
  const val = btn.querySelector('.sn-latency-pill__value');
  if (val && val.textContent !== snap.label) {
    val.textContent = snap.label;
  }
  const statusRow = btn.querySelector('[data-tip-status]');
  const hintRow = btn.querySelector('[data-tip-hint]');
  if (statusRow && hintRow) {
    if (statusRow.textContent !== snap.tooltipStatus) statusRow.textContent = snap.tooltipStatus;
    if (hintRow.textContent !== snap.tooltipHint) hintRow.textContent = snap.tooltipHint;
  } else {
    const tip = btn.querySelector('.plyr__tooltip');
    if (tip && tip.textContent !== snap.tooltip) {
      tip.textContent = snap.tooltip;
    }
  }
  if (btn.getAttribute('aria-label') !== snap.ariaLabel) {
    btn.setAttribute('aria-label', snap.ariaLabel);
  }
}
