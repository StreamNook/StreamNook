import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from './AppStore';

const playing = (adSource: { mode: string; entitled: boolean; region?: string } | null) =>
  useAppStore.setState({ streamUrl: 'http://localhost:1/old.m3u8', adSource });

describe('applyAdPivot', () => {
  beforeEach(() => {
    useAppStore.setState({ streamUrl: null, adSource: null });
  });

  it('a stream with no note gets none, never a made-up plugin source', () => {
    playing(null);
    useAppStore.getState().applyAdPivot('http://localhost:2/new.m3u8');
    expect(useAppStore.getState().streamUrl).toBe('http://localhost:2/new.m3u8');
    expect(useAppStore.getState().adSource).toBeNull();
  });

  it('a swap that names its source replaces the note so no plugin note goes stale', () => {
    playing({ mode: 'plugin', entitled: false, region: 'EU' });
    useAppStore.getState().applyAdPivot('http://localhost:2/new.m3u8', undefined, { mode: 'auth-only', entitled: false });
    expect(useAppStore.getState().adSource).toEqual({ mode: 'auth-only', entitled: false, region: undefined });
  });

  it('a hand-back to the viewer\'s own entitlement reads as entitled', () => {
    playing({ mode: 'plugin', entitled: false });
    useAppStore.getState().applyAdPivot('http://localhost:2/new.m3u8', undefined, { mode: 'turbo', entitled: true });
    expect(useAppStore.getState().adSource).toEqual({ mode: 'turbo', entitled: true, region: undefined });
  });

  it('an unnamed swap keeps the note and updates only its region', () => {
    playing({ mode: 'plugin', entitled: false, region: 'EU' });
    useAppStore.getState().applyAdPivot('http://localhost:2/new.m3u8', 'NA');
    expect(useAppStore.getState().adSource).toEqual({ mode: 'plugin', entitled: false, region: 'NA' });
  });

  it('an unnamed swap without a region keeps the existing region instead of wiping it', () => {
    playing({ mode: 'plugin', entitled: false, region: 'EU' });
    useAppStore.getState().applyAdPivot('http://localhost:2/new.m3u8');
    expect(useAppStore.getState().adSource).toEqual({ mode: 'plugin', entitled: false, region: 'EU' });
  });

  it('a pivot for a closed stream does not revive it', () => {
    useAppStore.setState({ streamUrl: null, adSource: null });
    useAppStore.getState().applyAdPivot('http://localhost:2/new.m3u8', undefined, { mode: 'turbo', entitled: true });
    expect(useAppStore.getState().streamUrl).toBeNull();
  });
});
