// @vitest-environment happy-dom
// SN-298: Browse offers Tags on Twitch only; switching to Kick on Tags returns
// to Live; in Tags mode typing and a pull never search categories or channels
// (the field says "Search tags", a pull reloads the shown streams), and Enter
// in the field opens the Tag screen once Rust answers.
import type { ReactNode } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Node's own localStorage stub lacks most of the Storage API here.
const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: (i: number) => [...memory.keys()][i] ?? null,
  get length() {
    return memory.size;
  },
});

const app = vi.hoisted(() => ({
  state: {
    recommendedStreams: [{ id: '1', user_id: '1', user_login: 'a', tags: ['English'] }],
    loadRecommendedStreams: vi.fn(async () => {}),
    startStream: vi.fn(),
    startOfflineChat: vi.fn(),
    activeHypeTrainChannels: new Map(),
    watchStreaks: {},
    streamUrl: null,
    isLoading: false,
  },
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: Object.assign((select: (s: typeof app.state) => unknown) => select(app.state), { getState: () => app.state }),
}));
vi.mock('../../stores/badgeSpotlightStore', () => ({
  useBadgeSpotlightStore: { getState: () => ({ close: () => {} }) },
}));
vi.mock('../phonePrefs', () => ({ startTab: () => 'following' }));
vi.mock('../../utils/logger', () => ({ Logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('../useHypeTrains', () => ({ useHypeTrains: () => {} }));
vi.mock('../followRefresh', () => ({ bumpPreviewStamp: () => {} }));
vi.mock('./FollowingScreen', () => ({ readStreamView: () => 'cards', writeStreamView: () => {} }));
vi.mock('./OfflineChannelsGroup', () => ({ OfflineChannelsGroup: () => null }));
vi.mock('./KickBrowseBody', () => ({
  KickBrowseBody: ({ mode }: { mode: string }) => <div data-testid="kick" data-mode={mode} />,
}));
vi.mock('../ui/MobileStreamCard', () => ({ MobileStreamCard: () => <div data-testid="card" /> }));
vi.mock('../ui/SettleIn', () => ({
  SettleIn: ({ children }: { children: ReactNode }) => <>{children}</>,
  useSettleIn: () => true,
}));
vi.mock('../ui/PullToRefresh', () => ({
  PullToRefresh: ({ onRefresh, children }: { onRefresh: () => unknown; children: ReactNode }) => (
    <div>
      <button type="button" data-testid="pull" onClick={() => void onRefresh()} />
      {children}
    </div>
  ),
}));
vi.mock('../ui/SkeletonCards', () => ({ SkeletonCards: () => <div data-testid="skeleton" />, SkeletonTiles: () => <div data-testid="tiles" /> }));
vi.mock('../ui/CategoryTile', () => ({ CategoryTile: () => <div data-testid="tile" /> }));
vi.mock('../ui/AdaptiveGrid', () => ({ AdaptiveGrid: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('../ui/PlatformMenu', () => ({
  TWITCH_PLATFORM: { value: 'twitch' },
  KICK_PLATFORM: { value: 'kick' },
  PlatformMenu: ({ onChange }: { onChange: (p: string) => void }) => (
    <>
      <button type="button" data-testid="platform-twitch" onClick={() => onChange('twitch')} />
      <button type="button" data-testid="platform-kick" onClick={() => onChange('kick')} />
    </>
  ),
}));
vi.mock('../ui/SegmentedControl', () => ({
  SegmentedControl: ({ segments, value, onChange }: { segments: Array<{ value: string; label: string }>; value: string; onChange: (v: string) => void }) => (
    <div>
      {segments.map((s) => (
        <button key={s.value} type="button" data-segment={s.value} aria-pressed={s.value === value} onClick={() => onChange(s.value)}>
          {s.label}
        </button>
      ))}
    </div>
  ),
}));
vi.mock('../ui/ScreenHeader', () => ({ ScreenHeader: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('../ui/TitleControls', () => ({
  TitleCapsule: ({ children }: { children: ReactNode }) => <>{children}</>,
  ViewMenu: () => null,
}));
vi.mock('../mentions/InboxTitleButton', () => ({ InboxTitleButton: () => null }));

import { invoke } from '@tauri-apps/api/core';
import { BrowseScreen } from './BrowseScreen';
import { useMobileNavStore } from '../navStore';

let host: HTMLElement;
let root: Root;
const segment = (v: string) => document.querySelector<HTMLButtonElement>(`[data-segment="${v}"]`);
const input = () => document.querySelector<HTMLInputElement>('input[type="search"]') as HTMLInputElement;
const asked = (cmd: string) => vi.mocked(invoke).mock.calls.filter((c) => c[0] === cmd);
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
function type(value: string) {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input(), value);
    input().dispatchEvent(new Event('input', { bubbles: true }));
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (cmd: string) =>
    cmd === 'search_stream_tags' ? { labels: ['Speedrun'], offer_typed: null, retry_after_ms: null } : [],
  );
  app.state.loadRecommendedStreams.mockClear();
  useMobileNavStore.setState({ browseTags: null, playerMode: 'full', activeTab: 'browse' });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<BrowseScreen />));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('Browse Tags', () => {
  it('is offered on Twitch only, and Kick returns to Live', () => {
    // Fails without the gate: Kick would ask Twitch for Kick text.
    expect(segment('tags')).not.toBeNull();
    act(() => segment('tags')?.click());
    expect(segment('tags')?.getAttribute('aria-pressed')).toBe('true');
    act(() => document.querySelector<HTMLButtonElement>('[data-testid="platform-kick"]')?.click());
    expect(segment('tags')).toBeNull();
    expect(segment('live')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-testid="kick"]')?.getAttribute('data-mode')).toBe('live');
  });

  it('typing and a pull ask no categories and no channels; the field says "Search tags"', async () => {
    // Fails without the early returns: the tag text went to search_categories.
    act(() => segment('tags')?.click());
    expect(input().placeholder).toBe('Search tags');
    type('spee');
    await wait(400);
    await wait(0);
    act(() => document.querySelector<HTMLButtonElement>('[data-testid="pull"]')?.click());
    await wait(0);
    expect(asked('search_categories')).toHaveLength(0);
    expect(asked('search_channels')).toHaveLength(0);
    expect(asked('search_stream_tags')).toEqual([['search_stream_tags', { query: 'spee', limit: 20 }]]);
    expect(app.state.loadRecommendedStreams).toHaveBeenCalled();
  });

  it('Enter in the field opens the Tag screen once Rust answers', async () => {
    act(() => segment('tags')?.click());
    type('spee');
    act(() => {
      input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(useMobileNavStore.getState().browseTags).toBeNull();
    await wait(350);
    await wait(0);
    expect(useMobileNavStore.getState().browseTags).toEqual(['Speedrun']);
  });
});
