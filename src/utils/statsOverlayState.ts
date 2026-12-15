const STATS_OPEN_KEY = 'sn-stats-overlay-open';

export function loadStatsOverlayOpen(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(STATS_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveStatsOverlayOpen(open: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STATS_OPEN_KEY, open ? '1' : '0');
    }
  } catch {
    /* ignore storage quota or private mode errors */
  }
}
