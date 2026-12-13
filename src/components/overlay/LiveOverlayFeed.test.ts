// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: vi.fn(async () => () => {}),
  }),
}));

import type { Atmosphere } from '../../services/atmospheres';
import { dropGoneArrivals, fillNookStillAtmospheres } from './LiveOverlayFeed';
import type { OverlayMessage } from './sampleMessages';

const baseMsg = (id: string, image?: string): OverlayMessage =>
  ({
    id,
    username: 'alice',
    display_name: 'Alice',
    color: '#fff',
    badges: [],
    atmosphere: {
      baseColor: '#060d24',
      image,
      chatEdge: 'none',
    },
  }) as unknown as OverlayMessage;

const nookAtm: Atmosphere = {
  id: 'snowfall',
  name: 'Snowfall',
  accent: '232, 67, 83',
  swatch: '#0c0c10',
  baseColor: '#0c0c10',
  motion: 'aurora',
  chatEdge: 'none',
  kind: 'nookmas-scene',
};

describe('LiveOverlayFeed still atmosphere wiring', () => {
  it('fills stillUrl into nookmas-scene rows lacking image and leaves others unchanged', () => {
    const out = fillNookStillAtmospheres(
      [
        { message: baseMsg('1'), atm: nookAtm },
        { message: baseMsg('2', 'https://cdn/fixed.png'), atm: { ...nookAtm, image: 'https://cdn/fixed.png' } },
        { message: baseMsg('3'), atm: { ...nookAtm, kind: undefined } },
      ],
      'blob:still',
    );
    expect(out[0].atmosphere?.image).toBe('blob:still');
    expect(out[1].atmosphere?.image).toBe('https://cdn/fixed.png');
    expect(out[2].atmosphere?.image).toBeUndefined();
  });

  it('source pins: LiveOverlayFeed requests still only for imageless nookmas-scene and lists nookStill in memo deps, and ProfileSettings bypasses tier for dev ids', () => {
    const feedSrc = readFileSync(resolve(__dirname, './LiveOverlayFeed.tsx'), 'utf8');
    expect(feedSrc).toContain("if (atm?.kind === 'nookmas-scene' && !atm.image) needsStill = true;");
    expect(feedSrc).toContain("if (needsNookStill) requestStill('chat');");
    expect(feedSrc).toContain('badgeRoomsLoaded, nookStill]');

    const profileSrc = readFileSync(resolve(__dirname, '../settings/ProfileSettings.tsx'), 'utf8');
    expect(profileSrc).toContain("selectProfileTheme(a.id, 'subscriber', a.unlock?.kind === 'accolade' || isDevAtmosphere(");
  });
});

describe('dropGoneArrivals', () => {
  const rowsOf = (...ids: string[]) => ids.map((id) => ({ m: { id } }));

  it('forgets rows no source holds once they pile up, and keeps the order of the ones held', () => {
    const arrivals = new Map(Array.from({ length: 2001 }, (_, i) => [`m${i}`, i] as const));
    dropGoneArrivals(arrivals, rowsOf('m5', 'm1999', 'm2000'));
    expect([...arrivals]).toEqual([['m5', 5], ['m1999', 1999], ['m2000', 2000]]);
  });

  it('never grows past the cap over a long stream, and leaves a short one alone', () => {
    const arrivals = new Map<string, number>();
    const held: string[] = [];
    let largest = 0;
    for (let i = 0; i < 20_000; i += 1) {
      arrivals.set(`m${i}`, i);
      held.push(`m${i}`);
      if (held.length > 150) held.shift();
      dropGoneArrivals(arrivals, rowsOf(...held));
      largest = Math.max(largest, arrivals.size);
      if (i === 1500) expect(arrivals.size).toBe(1501);
    }
    expect(largest).toBeLessThanOrEqual(2001);
    expect(held.every((id) => arrivals.has(id))).toBe(true);
  });
});
