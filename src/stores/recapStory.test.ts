// The Recap story's store state (PLAN 7.0, D22) and the Home card's revision
// rule (T3-1, S2-m6).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invokeMock(...a) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from './AppStore';
import type { HomeSnapshot, HomeSnapshotUpdate, RecapHomeCard } from '../types';

const get = () => useAppStore.getState();
const card = (year: number): RecapHomeCard => ({ year, hours_text: '1,234 hours watched' });

function snapshot(recap: RecapHomeCard | null | undefined, rev: number | undefined) {
  get().applyHomeSnapshot({
    followed_live_at: null,
    offline_at: null,
    recommended_at: null,
    hype_at: null,
    streaks_at: null,
    drops_at: null,
    continue_watching_at: null,
    unified_discover_at: null,
    ...(recap === undefined ? {} : { recap }),
    ...(rev === undefined ? {} : { recap_rev: rev }),
  } as unknown as HomeSnapshot);
}

function push(rev: number, recap: RecapHomeCard | null) {
  get().applyHomeUpdate({ section: 'recap', rev, card: recap } as HomeSnapshotUpdate);
}

beforeEach(() => {
  invokeMock.mockReset();
  invokeMock.mockResolvedValue(undefined);
  useAppStore.setState({
    recapHomeCard: null,
    recapRev: -1,
    recapStory: null,
    recapAudioHeld: false,
    isTheaterMode: false,
  });
});

describe('the story state', () => {
  it('openRecapStory opens the year and leaves Compact View first (S3-m6)', () => {
    const toggle = vi.fn(() => useAppStore.setState({ isTheaterMode: false }));
    useAppStore.setState({ isTheaterMode: true, toggleTheaterMode: toggle });
    get().openRecapStory?.(2026);
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(get().recapStory).toEqual({ year: 2026 });
  });

  it('openRecapStory leaves the window mode alone outside Compact View', () => {
    const toggle = vi.fn();
    useAppStore.setState({ isTheaterMode: false, toggleTheaterMode: toggle });
    get().openRecapStory?.(2025);
    expect(toggle).not.toHaveBeenCalled();
    expect(get().recapStory).toEqual({ year: 2025 });
  });

  it('openRecapStory puts away the layers over Home and brings Home forward', () => {
    const closeSettings = vi.fn(() => useAppStore.setState({ isSettingsOpen: false }));
    useAppStore.setState({ isSettingsOpen: true, closeSettings, isHomeActive: false, isTheaterMode: false });
    get().openRecapStory?.(2026);
    expect(closeSettings).toHaveBeenCalledTimes(1);
    expect(get().isHomeActive).toBe(true);
    expect(get().recapStory).toEqual({ year: 2026 });
  });

  it('closeRecapStory clears the story and the hold in one write (D22)', () => {
    useAppStore.setState({ recapStory: { year: 2026 }, recapAudioHeld: true });
    const writes: Array<[unknown, unknown]> = [];
    const off = useAppStore.subscribe((s) => writes.push([s.recapStory, s.recapAudioHeld]));
    get().closeRecapStory?.();
    off();
    expect(writes).toEqual([[null, false]]);
  });

  it('the hold is taken only while a story is open', () => {
    useAppStore.setState({ recapStory: { year: 2026 }, recapAudioHeld: false });
    get().setRecapAudioHeld?.(true);
    expect(get().recapAudioHeld).toBe(true);
    get().setRecapAudioHeld?.(false);
    expect(get().recapAudioHeld).toBe(false);
    useAppStore.setState({ recapStory: null, recapAudioHeld: false });
    get().setRecapAudioHeld?.(true);
    expect(get().recapAudioHeld).toBe(false);
  });

  it('closeLayersOverHome closes the story and releases its hold', () => {
    useAppStore.setState({ recapStory: { year: 2026 }, recapAudioHeld: true });
    get().closeLayersOverHome();
    expect(get().recapStory).toBeNull();
    expect(get().recapAudioHeld).toBe(false);
  });

  it('a held thank-you video writes no setting: a muted viewer stays muted (S2-M2)', () => {
    const settings = get().settings;
    useAppStore.setState({ recapStory: { year: 2026 } });
    get().setRecapAudioHeld?.(true);
    expect(get().recapAudioHeld).toBe(true);
    get().setRecapAudioHeld?.(false);
    get().closeRecapStory?.();
    expect(get().settings).toBe(settings);
    expect(invokeMock.mock.calls.filter(([cmd]) => cmd === 'save_settings')).toEqual([]);
  });
});

describe('the Home card follows the revision rule', () => {
  it('a null push then a stale snapshot carrying the card: the card stays hidden (T3-1)', () => {
    snapshot(card(2026), 1);
    expect(get().recapHomeCard).toEqual(card(2026));
    push(2, null);
    expect(get().recapHomeCard).toBeNull();
    snapshot(card(2026), 1);
    expect(get().recapHomeCard).toBeNull();
    snapshot(card(2026), 3);
    expect(get().recapHomeCard).toEqual(card(2026));
  });

  it('a snapshot with recap null clears the card (S2-m6)', () => {
    push(4, card(2026));
    expect(get().recapHomeCard).toEqual(card(2026));
    snapshot(null, 4);
    expect(get().recapHomeCard).toBeNull();
    expect(get().recapRev).toBe(4);
  });

  it('a push applies only when newer than the revision held', () => {
    push(5, card(2026));
    push(5, null);
    push(4, null);
    expect(get().recapHomeCard).toEqual(card(2026));
    push(6, null);
    expect(get().recapHomeCard).toBeNull();
  });

  it('a snapshot from a build without the section leaves the card alone', () => {
    push(2, card(2026));
    snapshot(undefined, undefined);
    expect(get().recapHomeCard).toEqual(card(2026));
    expect(get().recapRev).toBe(2);
  });
});
