// @vitest-environment happy-dom
// The Recap shelf on your own profile: one cover per year Rust names, newest
// first, a press opens that year's story, and with no years (or signed out)
// the card is not there at all.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({ years: [] as { year: number; hours_text: string }[], asked: 0 }));

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  invoke: vi.fn((cmd: string) => {
    if (cmd === 'recap_shelf') {
      h.asked += 1;
      return Promise.resolve(h.years);
    }
    return Promise.resolve(undefined);
  }),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

import { useAppStore } from '../../stores/AppStore';
import { RecapProfileSection } from './RecapShelf';

let root: Root;

const SIGNED_IN = {
  isAuthenticated: true,
  currentUser: { user_id: '42', login: 'viewer', username: 'viewer', display_name: 'Viewer' },
} as unknown as Partial<ReturnType<typeof useAppStore.getState>>;

beforeEach(() => {
  h.years = [];
  h.asked = 0;
  document.body.innerHTML = '<div id="app"></div>';
  root = createRoot(document.getElementById('app')!);
  useAppStore.setState({ recapStory: null, recapAudioHeld: false });
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
});

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

describe('RecapProfileSection', () => {
  it('shows every year as a cover, newest first, and a press opens that story', async () => {
    h.years = [
      { year: 2025, hours_text: '862 hours watched' },
      { year: 2023, hours_text: '1,551 hours watched' },
    ];
    useAppStore.setState(SIGNED_IN);
    act(() => root.render(<RecapProfileSection />));
    await flush();
    const covers = [...document.querySelectorAll<HTMLButtonElement>('[data-recap-shelf-year]')];
    expect(covers.map((c) => c.dataset.recapShelfYear)).toEqual(['2025', '2023']);
    expect(covers[1].textContent).toContain('1,551 hours watched');
    act(() => covers[1].click());
    expect(useAppStore.getState().recapStory?.year).toBe(2023);
  });

  it('is not there with no years', async () => {
    useAppStore.setState(SIGNED_IN);
    act(() => root.render(<RecapProfileSection />));
    await flush();
    expect(h.asked).toBe(1);
    expect(document.querySelector('[data-recap-profile-shelf]')).toBeNull();
  });

  it('asks nothing and shows nothing while signed out', async () => {
    h.years = [{ year: 2025, hours_text: '862 hours watched' }];
    useAppStore.setState({ isAuthenticated: false, currentUser: null });
    act(() => root.render(<RecapProfileSection />));
    await flush();
    expect(h.asked).toBe(0);
    expect(document.querySelector('[data-recap-profile-shelf]')).toBeNull();
  });
});
