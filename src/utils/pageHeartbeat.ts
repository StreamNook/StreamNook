import { invoke } from '@tauri-apps/api/core';
import { Logger } from './logger';
import { isWindowHidden, onWindowVisibility } from './windowVisibility';

const TICK_MS = 250;
const REPORT_MS = 60_000;
/** How often the page tells Rust it is alive (`page_watchdog.rs` writes a
 *  `[PageHang]` line when these stop while the window is on screen). */
const BEAT_MS = 2000;

const seen = () => !isWindowHidden() && document.hasFocus();

function beat() {
  void invoke('page_heartbeat', { focused: seen() }).catch(() => {});
}

/** p95 and max of lateness samples (ms), rounded. */
export function latenessSummary(samples: number[]): { p95: number; max: number } {
  if (samples.length === 0) return { p95: 0, max: 0 };
  const s = [...samples].sort((a, b) => a - b);
  const p95 = s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
  return { p95: Math.round(p95), max: Math.round(s[s.length - 1]) };
}

let started = false;

/** Once a minute: how late the page's main thread ran a 250 ms timer (what
 *  chat waits on) and its long tasks. Warn level, so it reaches every report.
 *  A hidden window says so once and then runs none of these timers. */
export function startPageHeartbeat(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  let late: number[] = [];
  let longTasks = 0;
  let longest = 0;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        longTasks += 1;
        longest = Math.max(longest, entry.duration);
      }
    }).observe({ type: 'longtask', buffered: false });
  } catch {
    /* no long-task timing in this engine */
  }
  let expected = 0;
  let timers: number[] = [];
  const tick = () => {
    const now = performance.now();
    late.push(Math.max(0, now - expected));
    expected = now + TICK_MS;
    timers[0] = window.setTimeout(tick, TICK_MS);
  };
  const report = () => {
    if (late.length === 0) return;
    const { p95, max } = latenessSummary(late);
    Logger.warn(
      `[ChatPerf] page main thread: late p95 ${p95}ms max ${max}ms (n=${late.length}); long tasks ${longTasks} (max ${Math.round(longest)}ms)`,
    );
    late = [];
    longTasks = 0;
    longest = 0;
  };
  const follow = () => {
    beat();
    if (isWindowHidden()) {
      timers.forEach((id) => window.clearTimeout(id));
      timers = [];
    } else if (timers.length === 0) {
      expected = performance.now() + TICK_MS;
      timers = [
        window.setTimeout(tick, TICK_MS),
        window.setInterval(report, REPORT_MS),
        window.setInterval(beat, BEAT_MS),
      ];
    }
  };
  // A change of view is reported at once, so leaving the window is never
  // mistaken for a page that stopped answering.
  onWindowVisibility(follow);
  window.addEventListener('focus', beat);
  window.addEventListener('blur', beat);
  follow();
}
