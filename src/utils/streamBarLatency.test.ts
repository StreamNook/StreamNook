// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import {
  buildLatencySnapshot,
  classifyLatencyHealth,
  computeBufferSeconds,
  computeLiveLatencySeconds,
  formatLatencyPill,
  LATENCY_PILL_HTML,
  paintLatencyPill,
  type HlsLatencySource,
} from './streamBarLatency';
import { LL_EDGE_DELAY } from './latency';

function fakeVideo(currentTime: number, bufferedEnd?: number): Pick<HTMLVideoElement, 'buffered' | 'currentTime'> {
  return {
    currentTime,
    buffered: {
      length: bufferedEnd != null ? 1 : 0,
      start: () => 0,
      end: () => bufferedEnd ?? 0,
    } as unknown as TimeRanges,
  };
}

describe('streamBarLatency', () => {
  it('computes LL latency with LL_EDGE_DELAY and plain latency directly', () => {
    const llHls: HlsLatencySource = { latency: 1.5, __snPathHint: 'll' };
    expect(computeLiveLatencySeconds(llHls, fakeVideo(10))).toBeCloseTo(1.5 + LL_EDGE_DELAY, 5);

    const plainHls: HlsLatencySource = { latency: 4.2 };
    expect(computeLiveLatencySeconds(plainHls, fakeVideo(10))).toBeCloseTo(4.2, 5);
  });

  it('falls back to playingDate and then level edge delta when hls.latency is absent', () => {
    const now = 1_700_000_000_000;
    const pdtHls: HlsLatencySource = { playingDate: new Date(now - 3400) };
    expect(computeLiveLatencySeconds(pdtHls, fakeVideo(10), now)).toBeCloseTo(3.4, 2);

    const edgeHls: HlsLatencySource = {
      currentLevel: 0,
      levels: [{ details: { edge: 25.5 } }],
    };
    expect(computeLiveLatencySeconds(edgeHls, fakeVideo(21.0), now)).toBeCloseTo(4.5, 2);
  });

  it('computes forward buffer safely and handles throwing buffered getters', () => {
    expect(computeBufferSeconds(fakeVideo(10, 13.75))).toBeCloseTo(3.75, 4);
    expect(computeBufferSeconds(fakeVideo(10))).toBeNull();
    const throwingVideo = {
      currentTime: 0,
      get buffered(): TimeRanges {
        throw new Error('teardown');
      },
    };
    expect(computeBufferSeconds(throwingVideo)).toBeNull();
  });

  it('classifies health relative to syncTarget, buffering, and paused state', () => {
    expect(classifyLatencyHealth(2.4, 2, false, false)).toBe('healthy');
    expect(classifyLatencyHealth(5.0, 2, false, false)).toBe('healthy');
    expect(classifyLatencyHealth(5.1, 2, false, false)).toBe('drifting');
    expect(classifyLatencyHealth(8.0, 2, false, false)).toBe('drifting');
    expect(classifyLatencyHealth(8.1, 2, false, false)).toBe('buffering');
    expect(classifyLatencyHealth(1.8, 2, true, false)).toBe('buffering');
    expect(classifyLatencyHealth(1.8, 2, true, true)).toBe('paused');
  });

  it('formats sub-minute, boundary 59.95s, paused, and multi-minute latencies cleanly', () => {
    expect(formatLatencyPill(1.84, t, false)).toBe('1.8s');
    expect(formatLatencyPill(59.94, t, false)).toBe('59.9s');
    expect(formatLatencyPill(59.96, t, false)).toBe('1m 0s');
    expect(formatLatencyPill(74.4, t, false)).toBe('1m 14s');
    expect(formatLatencyPill(null, t, false)).toBe('');
    expect(formatLatencyPill(null, t, true)).toBe('BUF');
    expect(formatLatencyPill(1.8, t, true, true)).toBe('Paused');
  });

  it('builds structured two-row tooltip with buffer, target, right-click/Shift+click, and paused state', () => {
    const snap = buildLatencySnapshot({
      hls: { latency: 1.5, __snPathHint: 'll', config: { liveSyncDuration: 2 } },
      video: fakeVideo(10, 13.4),
      buffering: false,
      statsOpen: false,
      t,
    });
    expect(snap).not.toBeNull();
    expect(snap!.label).toBe('1.8s');
    expect(snap!.health).toBe('healthy');
    expect(snap!.tooltipStatus).toBe('1.8s behind live · 3.4s loaded ahead · aiming for 2.0s');
    expect(snap!.tooltipHint).toBe('Click to jump to live · Right-click for stats');

    const openSnap = buildLatencySnapshot({
      hls: { latency: 9.2, config: { liveSyncDuration: 2 } },
      video: fakeVideo(10, 10.2),
      buffering: true,
      statsOpen: true,
      t,
    });
    expect(openSnap!.health).toBe('buffering');
    expect(openSnap!.tooltipStatus).toContain('Buffering');
    expect(openSnap!.tooltipHint).toContain('hide stats');

    const pausedSnap = buildLatencySnapshot({
      hls: { latency: 1.8, config: { liveSyncDuration: 2 } },
      video: fakeVideo(10, 12.0),
      buffering: true,
      paused: true,
      statsOpen: false,
      t,
    });
    expect(pausedSnap!.health).toBe('paused');
    expect(pausedSnap!.label).toBe('Paused');
    expect(pausedSnap!.buffering).toBe(false);
    expect(pausedSnap!.tooltipStatus).toContain('Paused');
    expect(pausedSnap!.tooltipHint).toBe('Click to resume · Right-click for stats');
  });

  it('a click on the Paused pill resumes in place instead of jumping to live', async () => {
    const { readFileSync } = await import('node:fs');
    const player = readFileSync(`${process.cwd()}/src/components/VideoPlayer.tsx`, 'utf8');
    expect(player).toMatch(/\} else if \(video\?\.paused\) \{\s+void video\.play\(\)\.catch\(\(\) => \{\}\);\s+\} else \{\s+liveActionRef\.current\(\);/);
  });

  it('paints structured tooltip rows and hides the DOM button idempotently', () => {
    const btn = document.createElement('button');
    btn.innerHTML = LATENCY_PILL_HTML;

    paintLatencyPill(btn, null);
    expect(btn.hidden).toBe(true);

    const snap = buildLatencySnapshot({
      hls: { latency: 6.5, config: { liveSyncDuration: 2 } },
      video: fakeVideo(10, 12.0),
      buffering: false,
      statsOpen: false,
      t,
    });
    paintLatencyPill(btn, snap);
    expect(btn.hidden).toBe(false);
    expect(btn.dataset.health).toBe('drifting');
    expect(btn.querySelector('.sn-latency-pill__value')?.textContent).toBe('6.5s');
    expect(btn.querySelector('[data-tip-status]')?.textContent).toContain('6.5s behind live');
    expect(btn.querySelector('[data-tip-hint]')?.textContent).toContain('Right-click for stats');
    expect(btn.getAttribute('aria-label')).toContain('6.5s behind live');
  });
});
