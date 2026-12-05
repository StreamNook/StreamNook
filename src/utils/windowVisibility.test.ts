// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listeners } = vi.hoisted(() => ({
  listeners: new Map<string, (event: { payload?: unknown }) => void>(),
}));

vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: vi.fn(async (name: string, cb: (event: { payload?: unknown }) => void) => {
      listeners.set(name, cb);
      return () => {
        listeners.delete(name);
      };
    }),
  }),
}));

import { initWindowVisibility, isWindowAway, isWindowHidden } from './windowVisibility';

describe('windowVisibility away tracking', () => {
  beforeEach(async () => {
    initWindowVisibility();
    await Promise.resolve();
    await Promise.resolve();
    listeners.get('window-visibility')?.({ payload: { hidden: false, away: false } });
  });

  it('tracks away separately from hidden and fires sn-nookmas-visibility only', () => {
    let snVis = 0;
    let nookVis = 0;
    const onSn = () => { snVis++; };
    const onNook = () => { nookVis++; };
    window.addEventListener('sn-visibility', onSn);
    window.addEventListener('sn-nookmas-visibility', onNook);
    try {
      listeners.get('window-visibility')?.({ payload: { hidden: false, away: true } });
      expect(isWindowAway()).toBe(true);
      expect(isWindowHidden()).toBe(false);
      expect(nookVis).toBe(1);
      expect(snVis).toBe(0);
    } finally {
      window.removeEventListener('sn-visibility', onSn);
      window.removeEventListener('sn-nookmas-visibility', onNook);
    }
  });
});
