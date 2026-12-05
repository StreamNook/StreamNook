// @vitest-environment happy-dom
// Where the Recap years show outside the story. Desktop: the newest year's
// card leads the profile only while Rust calls it fresh (its season), and
// every year sits as a chip in Your Twitch; a press opens that year's story.
// Phone: the same season card on the You tab, and one list row that opens the
// newest year. With no years (or signed out), none of it is there.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({ years: [] as { year: number; hours_text: string; fresh: boolean }[], asked: 0 }));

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
import { RecapProfileSeason, RecapProfileYears } from './RecapShelf';
import { RecapYouRow, RecapYouSeason } from '../../mobile/recap/RecapYouSection';

let root: Root;

const SIGNED_IN = {
  isAuthenticated: true,
  currentUser: { user_id: '42', login: 'viewer', username: 'viewer', display_name: 'Viewer' },
} as unknown as Partial<ReturnType<typeof useAppStore.getState>>;

const PAST = [
  { year: 2025, hours_text: '862 hours watched', fresh: false },
  { year: 2023, hours_text: '1,551 hours watched', fresh: false },
];
const IN_SEASON = [{ year: 2026, hours_text: '903 hours watched', fresh: true }, ...PAST];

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

const Desktop = () => (
  <>
    <RecapProfileSeason />
    <RecapProfileYears />
  </>
);

describe('the profile (desktop)', () => {
  it('in season, leads with the new year and lists every year as a chip', async () => {
    h.years = IN_SEASON;
    useAppStore.setState(SIGNED_IN);
    act(() => root.render(<Desktop />));
    await flush();
    const season = document.querySelector<HTMLButtonElement>('[data-recap-season]');
    expect(season?.dataset.recapSeason).toBe('2026');
    expect(season?.textContent).toContain('903 hours watched');
    const chips = [...document.querySelectorAll<HTMLButtonElement>('[data-recap-shelf-year]')];
    expect(chips.map((c) => c.dataset.recapShelfYear)).toEqual(['2026', '2025', '2023']);
    act(() => season!.click());
    expect(useAppStore.getState().recapStory?.year).toBe(2026);
  });

  it('the rest of the year, has no card up top, only the chips; a chip opens its year', async () => {
    h.years = PAST;
    useAppStore.setState(SIGNED_IN);
    act(() => root.render(<Desktop />));
    await flush();
    expect(document.querySelector('[data-recap-season]')).toBeNull();
    const chips = [...document.querySelectorAll<HTMLButtonElement>('[data-recap-shelf-year]')];
    expect(chips.map((c) => c.dataset.recapShelfYear)).toEqual(['2025', '2023']);
    act(() => chips[1].click());
    expect(useAppStore.getState().recapStory?.year).toBe(2023);
  });

  it('is not there with no years', async () => {
    useAppStore.setState(SIGNED_IN);
    act(() => root.render(<Desktop />));
    await flush();
    expect(h.asked).toBeGreaterThan(0);
    expect(document.querySelector('[data-recap-season]')).toBeNull();
    expect(document.querySelector('[data-recap-profile-years]')).toBeNull();
  });

  it('asks nothing and shows nothing while signed out', async () => {
    h.years = IN_SEASON;
    useAppStore.setState({ isAuthenticated: false, currentUser: null });
    act(() => root.render(<Desktop />));
    await flush();
    expect(h.asked).toBe(0);
    expect(document.querySelector('[data-recap-season]')).toBeNull();
    expect(document.querySelector('[data-recap-profile-years]')).toBeNull();
  });
});

describe('the You tab (phone)', () => {
  it('shows the season card only while the newest year is fresh, and the row opens the newest year', () => {
    const opened: number[] = [];
    const open = (y: number) => opened.push(y);
    act(() =>
      root.render(
        <>
          <RecapYouSeason years={IN_SEASON} onOpen={open} />
          <RecapYouRow years={IN_SEASON} onOpen={open} />
        </>,
      ),
    );
    expect(document.querySelector('[data-recap-you-season] [data-recap-season="2026"]')).not.toBeNull();
    const row = document.querySelector<HTMLButtonElement>('[data-recap-you-row]')!;
    expect(row.textContent).toContain('2026, 2025, 2023');
    act(() => row.click());
    expect(opened).toEqual([2026]);

    act(() =>
      root.render(
        <>
          <RecapYouSeason years={PAST} onOpen={open} />
          <RecapYouRow years={PAST} onOpen={open} />
        </>,
      ),
    );
    expect(document.querySelector('[data-recap-you-season]')).toBeNull();
    expect(document.querySelector('[data-recap-you-row]')?.textContent).toContain('2025, 2023');
  });

  it('has no row with no years', () => {
    act(() => root.render(<RecapYouRow years={[]} onOpen={() => {}} />));
    expect(document.querySelector('[data-recap-you-row]')).toBeNull();
  });
});
