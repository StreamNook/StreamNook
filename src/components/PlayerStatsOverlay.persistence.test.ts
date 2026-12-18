// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadStatsOverlayOpen, saveStatsOverlayOpen } from '../utils/statsOverlayState';

let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PlayerStatsOverlay open-state persistence & Theater mode bar clearance', () => {
  it('defaults closed and persists open/closed across remounts (stream refresh/switch)', () => {
    expect(loadStatsOverlayOpen()).toBe(false);
    saveStatsOverlayOpen(true);
    expect(loadStatsOverlayOpen()).toBe(true);
    saveStatsOverlayOpen(false);
    expect(loadStatsOverlayOpen()).toBe(false);
  });

  it('clears the revealed auto-hide title bar on docked Sidebar, VideoPlayer overlays, and TitleBar outside-pointer deferral (GitHub #259)', () => {
    const sidebar = readFileSync(resolve(__dirname, 'Sidebar.tsx'), 'utf8');
    expect(sidebar).toContain("titleBarAutoHides && !titleBarAutoRevealed ? '' : 'pt-10'");
    expect(sidebar).toContain('transition-[top,padding-top,width,min-width,opacity,transform]');
    expect(sidebar).not.toContain('transition-[padding-top]');

    const titleBar = readFileSync(resolve(__dirname, 'TitleBar.tsx'), 'utf8');
    expect(titleBar).toContain("closest('[data-chat-panel=\"true\"], .sn-sidebar-panel')");

    const player = readFileSync(resolve(__dirname, 'VideoPlayer.tsx'), 'utf8');
    expect(player).toContain("subscribe-overlay absolute ${clearsFloatingBar ? 'top-10' : 'top-3'}");
  });
});
