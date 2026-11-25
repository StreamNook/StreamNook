// The dock's shared case file (src-tauri/tests/fixtures/watch-dock-cases.json, written by
// services/watch_dock.rs) read the way the phones read it: every answer has the shape
// watchDock.ts names, and what it draws stays inside the dock.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DockLayout, DockRect, DockRequest } from './watchDock';

const root = resolve(__dirname, '../..');
const cases = JSON.parse(readFileSync(resolve(root, 'src-tauri/tests/fixtures/watch-dock-cases.json'), 'utf8')) as Array<{
  name: string;
  request: DockRequest;
  layout: DockLayout;
}>;

const within = (r: DockRect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.width <= w + 0.01 && r.y + r.height <= h + 0.01;

describe('watch dock case file', () => {
  it('holds cases', () => {
    expect(cases.length).toBeGreaterThan(10);
  });

  it.each(cases.map((c) => [c.name, c] as const))('%s has the shape the phones read', (_name, c) => {
    const l = c.layout;
    expect(Array.isArray(l.widgets) && Array.isArray(l.cells) && Array.isArray(l.pills) && Array.isArray(l.gallery)).toBe(true);
    expect(typeof l.content_width).toBe('number');
    for (const cell of l.cells) {
      expect(['small', 'medium', 'large']).toContain(cell.size);
      if (c.request.form !== 'strip') expect(within(cell.rect, c.request.width, c.request.height)).toBe(true);
    }
    for (const g of l.gallery) expect(g.sizes).toContain(g.size);
    if (l.live) expect(['prediction', 'poll']).toContain(l.live.kind);
  });

  it('the commands are on the allowlist', () => {
    const acl = readFileSync(resolve(root, 'src-tauri/permissions/app-commands.toml'), 'utf8');
    expect(acl).toContain('"watch_dock_layout"');
    expect(acl).toContain('"watch_dock_edit"');
  });
});
