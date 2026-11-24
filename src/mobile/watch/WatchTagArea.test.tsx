// @vitest-environment happy-dom
// SN-298: the watch tag area opens the Tag screen from a chip, and "+N" opens a
// sheet titled "Tags" listing every tag, whose pills open the Tag screen too.
// MobilePlayer only places it: pinned here, since the player is too large to
// mount in a unit test.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const nav = vi.hoisted(() => ({ openTagScreen: vi.fn() }));
vi.mock('../navStore', () => ({ useMobileNavStore: { getState: () => nav } }));
vi.mock('./WatchTagLine', () => ({
  WatchTagLine: ({ tags, onOpen, onShowAll }: { tags: readonly string[]; onOpen: (tag: string) => void; onShowAll: () => void }) => (
    <div>
      <button type="button" data-testid="chip" onClick={() => onOpen(tags[0])}>
        {tags[0]}
      </button>
      <button type="button" data-testid="more" onClick={onShowAll}>
        +N
      </button>
    </div>
  ),
}));
vi.mock('../ui/MobileSheet', () => ({
  MobileSheet: ({ open, title, children }: { open: boolean; title?: string; children: ReactNode }) =>
    open ? (
      <div data-testid="sheet" data-title={title}>
        {children}
      </div>
    ) : null,
}));

import { WatchTagArea } from './WatchTagArea';

const source = (path: string) => readFileSync(resolve(__dirname, path), 'utf8').split('\r\n').join('\n');
let host: HTMLElement;
let root: Root;
const byId = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

beforeEach(() => {
  nav.openTagScreen.mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('WatchTagArea', () => {
  it('a chip opens the Tag screen on its tag, with no sheet', () => {
    // Fails without the leaf: chips had nowhere to go.
    act(() => root.render(<WatchTagArea tags={['English', 'Chill']} variant="inline" category="Art" />));
    act(() => byId('chip')?.click());
    expect(nav.openTagScreen).toHaveBeenCalledWith(['English']);
    expect(byId('sheet')).toBeNull();
  });

  it('"+N" opens a sheet titled Tags with every tag; a pill closes it and opens the Tag screen', () => {
    // Fails without the sheet: the tags that did not fit could never be reached.
    let playerTaps = 0;
    act(() =>
      root.render(
        <div onClick={() => (playerTaps += 1)}>
          <WatchTagArea tags={['English', 'Chill', 'Speedrun']} variant="line" />
        </div>,
      ),
    );
    act(() => byId('more')?.click());
    const sheet = byId('sheet');
    expect(sheet?.getAttribute('data-title')).toBe('Tags');
    const pills = [...(sheet?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    expect(pills.map((p) => p.textContent)).toEqual(['English', 'Chill', 'Speedrun']);
    const before = playerTaps;
    act(() => pills[1].click());
    expect(nav.openTagScreen).toHaveBeenCalledWith(['Chill']);
    expect(byId('sheet')).toBeNull();
    // A tap in the sheet never reaches the player's own tap handler.
    expect(playerTaps).toBe(before);
  });
});

describe('MobilePlayer places it (source pins)', () => {
  const player = source('../player/MobilePlayer.tsx');

  it('renders it gated on liveStreamTags, inline in portrait, its own line only in landscape full screen', () => {
    // Fails if the line is never mounted, or a fourth portrait line pushes the header into the play button.
    expect(player).toContain('liveStreamTags(');
    expect(player).toContain('<WatchTagArea');
    const lines = player.split('\n');
    const lineVariant = lines.filter((l) => l.includes('variant="line"'));
    expect(lineVariant).toHaveLength(1);
    expect(lineVariant[0]).toContain('immersive &&');
    const inline = player.indexOf('variant="inline"');
    expect(inline).toBeGreaterThan(-1);
    const gate = player.lastIndexOf('tagLine && !immersive ? (', inline);
    expect(gate).toBeGreaterThan(-1);
    expect(inline - gate).toBeLessThan(120);
  });

  it('keeps the portrait scrim at 72 px and adds no sheet state or second watch', () => {
    // Fails if the portrait header grows, the sheet state moves back into the player, or a VOD flag returns.
    expect(player).toMatch(/height: immersive \?[^\n]*: 72,/);
    expect(player).toContain("'calc(var(--sn-safe-t, 0px) + 104px)'");
    expect(player).not.toContain('tagSheetOpen');
    expect(player).not.toContain('vodPlaying');
    expect(player.split('void watchChannel(').length - 1).toBe(1);
  });
});
