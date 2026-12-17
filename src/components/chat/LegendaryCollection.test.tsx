// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { state, handlers } = vi.hoisted(() => ({
  state: { view: null as unknown, openPending: true, openError: null as string | null },
  handlers: new Map<string, (event: { payload: unknown }) => void>(),
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string, args?: { kind?: string }) => {
    if (cmd === 'legendary_collection') return state.view;
    if (cmd === 'legendary_ack' && args?.kind === 'results') {
      const view = state.view as {
        results: { pulls: Array<{ id: string }> } | null;
        season: { families: Array<{ emotes: Array<{ id: string; owned: boolean }> }> };
      };
      const pulled = new Set((view.results?.pulls ?? []).map((pull) => pull.id));
      view.results = null;
      for (const family of view.season.families) for (const emote of family.emotes) if (pulled.has(emote.id)) emote.owned = true;
      return null;
    }
    if (cmd === 'open_legendary_chests') {
      if (state.openError) throw state.openError;
      return new Promise(() => {});
    }
    return null;
  }),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, cb: (event: { payload: unknown }) => void) => {
    handlers.set(name, cb);
    return () => {
      if (handlers.get(name) === cb) handlers.delete(name);
    };
  }),
}));

import { invoke } from '@tauri-apps/api/core';
import { t } from '../../i18n';
import { useLegendaryStore } from '../../stores/legendaryStore';
import type { LegendaryTier } from '../../utils/legendaryName';
import { LegendaryCollection } from './LegendaryCollection';

const TIERS: LegendaryTier[] = ['uncommon', 'rare', 'epic', 'divine'];
const suffix = (tier: LegendaryTier) => tier[0].toUpperCase() + tier.slice(1);
const emote = (family: string, tier: LegendaryTier, owned: boolean) => ({
  id: `${family}-${tier}`,
  token: `${family}${suffix(tier)}`,
  tier,
  family,
  owned,
  animated: tier === 'divine',
  silhouette_url: tier === 'divine' ? `http://sn.localhost/art/${family}-divine-shape.png` : null,
});
const STATUS = {
  eligible: true,
  owns: true,
  chests: { free: 0, paid: 2, ftue: 1 },
  unacked: true,
  results_waiting: false,
  opening: false,
  can_show_entry: true,
  entry_label: 'Emote Collection, 3 of 8 · 3 Emote Chests',
};
const view = (over: Record<string, unknown> = {}, season: Record<string, unknown> = {}) => ({
  status: STATUS,
  season: {
    name: 'Legendary Emotes',
    owned: 3,
    total: 8,
    families: ['PogChamp', 'Kappa'].map((family) => ({
      family,
      emotes: TIERS.map((tier) => emote(family, tier, tier === 'uncommon' || (family === 'Kappa' && tier === 'rare'))),
    })),
    chests_line: '3 Emote Chests ready',
    can_open: true,
    bonus_line: '4 of 10 duplicates toward a bonus Emote Chest',
    bonus: { duplicates: 4, duplicates_per_bonus: 10 },
    ends_line: 'Ends in 12 days',
    ends_at: '2026-12-28T18:00:00Z',
    how_to_earn: ['Subscribe: 1 Emote Chest for Tier 1 or Prime'],
    ...season,
  },
  earlier: [emote('Glitch', 'epic', true)],
  results: null,
  empty_line: null,
  ...over,
});

describe('LegendaryCollection', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onBack = vi.fn();
  const onInsert = vi.fn();

  const render = async (chestActions = true) => {
    await act(async () => {
      root.render(
        <LegendaryCollection open channelId="42" chestActions={chestActions} onBack={onBack} onInsert={onInsert} />,
      );
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };
  const q = (sel: string) => container.querySelector(sel);
  const qa = (sel: string) => [...container.querySelectorAll(sel)];
  const calls = (cmd: string) => vi.mocked(invoke).mock.calls.filter(([c]) => c === cmd);
  const escape = () =>
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

  beforeEach(() => {
    state.view = view();
    state.openPending = true;
    state.openError = null;
    handlers.clear();
    vi.mocked(invoke).mockClear();
    onBack.mockClear();
    onInsert.mockClear();
    useLegendaryStore.setState({ status: STATUS });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useLegendaryStore.setState({ status: null });
  });

  it('asks Rust for this channel and leaves the chest ack to Rust (legendary_collection acks what it shows)', async () => {
    await render();
    expect(calls('legendary_collection')[0]?.[1]).toEqual({ channelId: '42' });
    expect(calls('legendary_ack')).toHaveLength(0);
  });

  it('climbs the ladder from Uncommon at the bottom to Divine at the top, with owned counts per tier', async () => {
    await render();
    expect(qa('[data-legendary-tier-row]').map((el) => el.getAttribute('data-legendary-tier-row'))).toEqual([
      'divine',
      'epic',
      'rare',
      'uncommon',
    ]);
    const count = (tier: string) => q(`[data-legendary-tier-row="${tier}"] [data-legendary-tier-count]`)?.textContent;
    expect(count('divine')).toBe('0/2');
    expect(count('rare')).toBe('1/2');
    expect(count('uncommon')).toBe('2/2');
    expect(q('[data-legendary-owned]')?.textContent).toBe('3/8');
  });

  it('draws owned emotes in color with the ring, insertable, and locked ones as silhouettes', async () => {
    await render();
    const owned = q('[data-legendary-ladder] [data-owned="true"][data-tier="uncommon"]') as HTMLButtonElement;
    expect(owned.tagName).toBe('BUTTON');
    expect(owned.classList.contains('sn-legendary-ring')).toBe(true);
    act(() => owned.click());
    expect(onInsert).toHaveBeenCalledWith('PogChampUncommon');
    const locked = q('[data-legendary-ladder] [data-owned="false"][data-tier="epic"]') as HTMLElement;
    expect(locked.tagName).toBe('SPAN');
    expect(locked.querySelector('img')?.classList.contains('sn-legendary-silhouette')).toBe(true);
    expect(locked.querySelector('img')?.getAttribute('src')).toContain('/static/');
    expect(locked.querySelector('.sn-legendary-sheen')).toBeNull();
    const lockedDivine = q('[data-legendary-ladder] [data-owned="false"][data-tier="divine"]') as HTMLElement;
    expect(lockedDivine.querySelector('.sn-legendary-sheen')).not.toBeNull();
  });

  it("draws a locked animated emote's silhouette from Rust's chosen frame, never Twitch's first frame", async () => {
    await render();
    const lockedDivine = q('[data-legendary-ladder] [data-owned="false"][data-tier="divine"]') as HTMLElement;
    const shapes = [...lockedDivine.querySelectorAll('img')].map((img) => img.getAttribute('src'));
    expect(shapes).toEqual([
      'http://sn.localhost/art/PogChamp-divine-shape.png',
      'http://sn.localhost/art/PogChamp-divine-shape.png',
    ]);
    expect(lockedDivine.style.background).toBe('');
    expect(lockedDivine.classList.contains('sn-legendary-locked')).toBe(true);
  });

  it('keeps earlier collections as a plain row of owned emotes below the ladder', async () => {
    await render();
    const row = q('[data-legendary-earlier]');
    expect(row?.querySelectorAll('[data-owned="true"]')).toHaveLength(1);
    expect(row?.querySelector('[data-owned="false"]')).toBeNull();
  });

  it('offers one Open where chests can be opened, and says where to open them where they cannot', async () => {
    await render();
    expect(qa('[data-legendary-open]')).toHaveLength(1);
    expect(q('[data-legendary-open-where]')).toBeNull();
    expect(q('[data-legendary-intro]')).not.toBeNull();
    state.view = view({}, { can_open: false });
    act(() => handlers.get('legendary-emotes-updated')?.({ payload: null }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(q('[data-legendary-open]')).toBeNull();
    expect(q('[data-legendary-open-where]')?.textContent).toBe(t('legendary-earn-open'));
    expect(q('[data-legendary-ladder]')).not.toBeNull();
  });

  it('asks without a channel from the mod room, so Rust offers no Open there, and shows the ladder and the where line', async () => {
    state.view = view({}, { can_open: false });
    await render(false);
    expect(calls('legendary_collection')[0]?.[1]).toEqual({ channelId: null });
    expect(q('[data-legendary-ladder]')).not.toBeNull();
    expect(q('[data-legendary-chests]')).not.toBeNull();
    expect(q('[data-legendary-open]')).toBeNull();
    expect(q('[data-legendary-open-where]')).not.toBeNull();
  });

  it('starts the reveal on the press, before Rust answers', async () => {
    await render();
    act(() => (q('[data-legendary-open]') as HTMLButtonElement).click());
    expect(calls('open_legendary_chests')[0]?.[1]).toEqual({ channelId: '42' });
    expect(q('[data-legendary-reveal]')).not.toBeNull();
    expect(q('[data-legendary-ladder]')).toBeNull();
  });

  it("says Rust's words when the open is refused, and keeps the collection", async () => {
    state.openError = 'Twitch is busy. Try again in a moment.';
    await render();
    await act(async () => {
      (q('[data-legendary-open]') as HTMLButtonElement).click();
    });
    expect(q('[role="alert"]')?.textContent).toContain('Twitch is busy. Try again in a moment.');
    expect(q('[data-legendary-ladder]')).not.toBeNull();
  });

  it('shows only what is owned when the season is null, and the empty line when there is nothing', async () => {
    state.view = view({ season: null });
    await render();
    expect(q('[data-legendary-ladder]')).toBeNull();
    expect(q('[data-legendary-earlier]')).not.toBeNull();
    state.view = view({ season: null, earlier: [], empty_line: 'Sign in to Twitch to see your Emote Collection.' });
    act(() => handlers.get('legendary-emotes-updated')?.({ payload: null }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(q('[data-legendary-empty]')?.textContent).toContain('Sign in to Twitch to see your Emote Collection.');
  });

  it('goes straight to held results, and Done acks them and fills the new emote in from silhouette', async () => {
    state.view = view({
      results: {
        pulls: [{ id: 'Kappa-epic', token: 'KappaEpic', tier: 'epic', family: 'Kappa', count: 1, new: true }],
        duplicates: [],
        summary: 'You opened 1 Emote Chest',
        bonus_line: null,
        provisional: false,
        late_line: null,
        share_label: null,
        introductory: false,
      },
    });
    await render();
    expect(q('[data-legendary-reveal]')).not.toBeNull();
    await act(async () => {
      (q('[data-legendary-done]') as HTMLButtonElement).click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(calls('legendary_ack').map(([, args]) => args)).toContainEqual({ kind: 'results' });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(q('[data-legendary-reveal]')).toBeNull();
    const tile = q('[data-legendary-ladder] [data-owned="true"][data-tier="epic"]');
    expect(tile?.querySelector('[data-legendary-fresh]')?.getAttribute('src')).toContain('/static/');
  });

  it("fills a pulled animated emote in from Rust's silhouette frame", async () => {
    state.view = view({
      results: {
        pulls: [{ id: 'Kappa-divine', token: 'KappaDivine', tier: 'divine', family: 'Kappa', count: 1, new: true }],
        duplicates: [],
        summary: 'You opened 1 Emote Chest',
        bonus_line: null,
        provisional: false,
        late_line: null,
        share_label: null,
        introductory: false,
      },
    });
    await render();
    await act(async () => {
      (q('[data-legendary-done]') as HTMLButtonElement).click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const tile = q('[data-legendary-ladder] [data-owned="true"][data-tier="divine"]') as HTMLElement;
    expect(tile.querySelector('[data-legendary-fresh]')?.getAttribute('src')).toBe('http://sn.localhost/art/Kappa-divine-shape.png');
    expect(tile.querySelector('img:not([data-legendary-fresh])')?.getAttribute('src')).not.toBe(
      'http://sn.localhost/art/Kappa-divine-shape.png',
    );
  });

  it('shows the bonus meter from the numbers, with the sentence as its words', async () => {
    await render();
    const meter = q('[data-legendary-bonus-meter]') as HTMLElement;
    expect(meter.getAttribute('role')).toBe('progressbar');
    expect(meter.getAttribute('aria-valuenow')).toBe('4');
    expect(meter.getAttribute('aria-valuemax')).toBe('10');
    expect(meter.getAttribute('aria-valuetext')).toBe('4 of 10 duplicates toward a bonus Emote Chest');
    expect(q('[data-legendary-bonus-count]')?.textContent).toBe('4/10');
    expect(q('[data-legendary-bonus]')?.textContent).toBe('4 of 10 duplicates toward a bonus Emote Chest');
  });

  it('falls back to the bonus sentence alone when the numbers are missing', async () => {
    state.view = view({}, { bonus: null });
    await render();
    expect(q('[data-legendary-bonus-meter]')).toBeNull();
    expect(q('[data-legendary-bonus]')?.textContent).toBe('4 of 10 duplicates toward a bonus Emote Chest');
  });

  it('Escape goes back to the emote grid from the collection', async () => {
    await render();
    escape();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('Escape while it spins jumps to the results first, then leaves', async () => {
    await render();
    act(() => (q('[data-legendary-open]') as HTMLButtonElement).click());
    expect(q('[data-legendary-reveal]')?.getAttribute('data-phase')).toBe('spinning');
    escape();
    expect(q('[data-legendary-reveal]')?.getAttribute('data-phase')).toBe('results');
    expect(onBack).not.toHaveBeenCalled();
    escape();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('puts the full local end date on the ends line', async () => {
    await render();
    expect(q('[data-legendary-ends]')?.getAttribute('data-legendary-ends')).toBe('2026-12-28T18:00:00Z');
    expect(q('[data-legendary-ends]')?.textContent).toBe('Ends in 12 days');
  });

  it('acks reveal and marks revealShown when held results show while open, without acking results', async () => {
    state.view = view({
      results: {
        pulls: [{ id: 'Kappa-epic', token: 'KappaEpic', tier: 'epic', family: 'Kappa', count: 1, new: true }],
        duplicates: [],
        summary: 'You opened 1 Emote Chest',
        bonus_line: null,
        provisional: false,
        late_line: null,
        share_label: null,
        introductory: false,
      },
    });
    await render();
    expect(useLegendaryStore.getState().revealShown).toBe(1);
    expect(calls('legendary_ack').map(([, args]) => args)).toContainEqual({ kind: 'reveal' });
    expect(calls('legendary_ack').map(([, args]) => args)).not.toContainEqual({ kind: 'results' });
  });

  it('never calls legendary_collection or refreshes on events while open is false', async () => {
    await act(async () => {
      root.render(<LegendaryCollection open={false} channelId="42" chestActions onBack={onBack} onInsert={onInsert} />);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(calls('legendary_collection')).toHaveLength(0);
    expect(handlers.has('legendary-emotes-updated')).toBe(false);
    act(() => handlers.get('legendary-open-changed')?.({ payload: { opening: false, results_waiting: true, error: null } }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(calls('legendary_collection')).toHaveLength(0);
  });
});
