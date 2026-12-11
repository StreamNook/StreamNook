// Pure timestamp-alignment search and anti-echo scroll-sync coordinator for
// MultiChat split panes.

export interface ChatScrollSyncHandle {
  scrollToTimestamp: (targetMs: number) => void;
  scrollToLiveBottom: () => void;
  getAnchorTimestamp: () => number | null;
  isAtBottom: () => boolean;
}

export interface SplitScrollSyncCoordinatorOptions {
  isEnabled: () => boolean;
  getHandles: () => ReadonlyMap<string, ChatScrollSyncHandle>;
  scheduleFrame?: (cb: () => void) => number;
  cancelFrame?: (id: number) => void;
}

export interface SplitScrollSyncCoordinator {
  onPaneScrollTimestamp: (paneKey: string, anchorTs: number | null, atBottom: boolean) => void;
  onPaneResumeLive: (paneKey: string) => void;
  dispose: () => void;
}

const LOCAL_RESILIENCE_WINDOW = 8;

export function findNearestTimestampIndex(timestamps: readonly number[], targetMs: number): number {
  const n = timestamps.length;
  if (n === 0 || !Number.isFinite(targetMs)) return -1;
  if (n === 1) return 0;

  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (timestamps[mid] < targetMs) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  let bestIdx = lo >= n ? n - 1 : lo;
  if (lo > 0 && lo < n) {
    const prevDiff = Math.abs(timestamps[lo - 1] - targetMs);
    const currDiff = Math.abs(timestamps[lo] - targetMs);
    if (prevDiff <= currDiff) bestIdx = lo - 1;
  }

  let bestDiff = Math.abs(timestamps[bestIdx] - targetMs);
  const start = Math.max(0, bestIdx - LOCAL_RESILIENCE_WINDOW);
  const end = Math.min(n - 1, bestIdx + LOCAL_RESILIENCE_WINDOW);
  for (let i = start; i <= end; i++) {
    const diff = Math.abs(timestamps[i] - targetMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }

  return bestIdx;
}

export function registerScrollSyncHandle<T>(
  map: Map<string, T>,
  paneKey: string,
  handle: T | null,
  expectedHandle?: T | null,
): void {
  if (handle) {
    map.set(paneKey, handle);
    return;
  }
  if (expectedHandle) {
    if (map.get(paneKey) === expectedHandle) {
      map.delete(paneKey);
    }
  } else {
    map.delete(paneKey);
  }
}

export function visiblePaneHandles<T>(
  map: ReadonlyMap<string, T>,
  visiblePaneKeys: ReadonlySet<string>,
): Map<string, T> {
  const visible = new Map<string, T>();
  for (const [key, handle] of map) {
    if (visiblePaneKeys.has(key)) visible.set(key, handle);
  }
  return visible;
}

export function createSplitScrollSyncCoordinator(
  options: SplitScrollSyncCoordinatorOptions,
): SplitScrollSyncCoordinator {
  const schedule = options.scheduleFrame ?? ((cb: () => void) => requestAnimationFrame(cb));
  const cancel = options.cancelFrame ?? ((id: number) => cancelAnimationFrame(id));

  let syncing = false;
  let activeMasterPaneKey: string | null = null;
  let rafId: number | null = null;
  let pending: { paneKey: string; anchorTs: number | null; atBottom: boolean } | null = null;

  const fanOut = (paneKey: string, anchorTs: number | null, atBottom: boolean) => {
    if (!options.isEnabled()) return;
    syncing = true;
    activeMasterPaneKey = paneKey;
    try {
      for (const [key, handle] of options.getHandles()) {
        if (key === paneKey) continue;
        if (atBottom) {
          handle.scrollToLiveBottom();
        } else if (anchorTs !== null && Number.isFinite(anchorTs) && anchorTs > 0) {
          handle.scrollToTimestamp(anchorTs);
        }
      }
    } finally {
      syncing = false;
    }
  };

  return {
    onPaneScrollTimestamp(paneKey, anchorTs, atBottom) {
      if (!options.isEnabled() || syncing) return;
      activeMasterPaneKey = paneKey;
      pending = { paneKey, anchorTs, atBottom };
      if (rafId !== null) return;
      rafId = schedule(() => {
        rafId = null;
        const next = pending;
        pending = null;
        if (!next || next.paneKey !== activeMasterPaneKey) return;
        fanOut(next.paneKey, next.anchorTs, next.atBottom);
      });
    },
    onPaneResumeLive(paneKey) {
      if (!options.isEnabled() || syncing) return;
      if (rafId !== null) {
        cancel(rafId);
        rafId = null;
      }
      pending = null;
      fanOut(paneKey, null, true);
    },
    dispose() {
      if (rafId !== null) {
        cancel(rafId);
        rafId = null;
      }
      pending = null;
      activeMasterPaneKey = null;
      syncing = false;
    },
  };
}
