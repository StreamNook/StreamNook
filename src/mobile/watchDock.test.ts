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
    expect(acl).toContain('"stream_pulse_watch"');
    expect(acl).toContain('"stream_pulse_view"');
  });
});

// The kinds as Rust holds them (src-tauri/tests/fixtures/watch-dock-registry.json, written by
// services/watch_dock.rs `registry`): every case's gallery uses only these, at an allowed size.
const registry = JSON.parse(readFileSync(resolve(root, 'src-tauri/tests/fixtures/watch-dock-registry.json'), 'utf8')) as Array<{
  kind: string;
  name: string;
  line: string;
  sizes: string[];
  default: string;
  min: [number, number, number];
  max: [number, number, number];
  chat_copy: string | null;
  needs: 'anyone' | 'editor' | 'moderator';
  working: boolean;
  empty: string | null;
}>;

describe('watch dock registry', () => {
  it('names every kind once, with words and a default it allows', () => {
    const kinds = registry.map((k) => k.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(kinds).toEqual([
      'drops', 'points', 'hype_train', 'streamer', 'emote_board', 'second_chat', 'mentions', 'clips', 'sound',
      'channel', 'moderation', 'commands',
    ]);
    // The working cards: Your channel for editors, Moderation for moderators, Commands for anyone.
    const needs = Object.fromEntries(registry.map((k) => [k.kind, k.needs]));
    expect([needs.channel, needs.moderation, needs.commands]).toEqual(['editor', 'moderator', 'anyone']);
    expect(registry.filter((k) => k.working).map((k) => k.kind)).toEqual(['channel', 'moderation', 'commands']);
    for (const k of registry.filter((k) => k.working)) expect(k.empty?.endsWith('.')).toBe(true);
    // Merged into one card per subject (This stream, Sound and sleep): never offered alone.
    for (const gone of ['you_here', 'live_pulse', 'together', 'sleep_timer']) expect(kinds).not.toContain(gone);
    for (const k of registry) {
      expect(k.name.length).toBeGreaterThan(0);
      expect(k.line.endsWith('.')).toBe(true);
      expect(k.sizes).toContain(k.default);
    }
  });

  it('every gallery row is a registry kind at an allowed size', () => {
    const byKind = new Map(registry.map((k) => [k.kind, k]));
    for (const c of cases) {
      for (const g of c.layout.gallery) {
        expect(byKind.get(g.kind)?.sizes).toContain(g.size);
      }
    }
  });

  it('a role card is drawn and offered only to the roles it needs', () => {
    const byKind = new Map(registry.map((k) => [k.kind, k]));
    const meets = (needs: string, role: string | null | undefined) =>
      needs === 'anyone' ||
      (needs === 'editor' && ['broadcaster', 'editor', 'moderator_editor'].includes(role ?? '')) ||
      (needs === 'moderator' && ['broadcaster', 'moderator', 'moderator_editor'].includes(role ?? ''));
    for (const c of cases) {
      const role = c.request.role;
      const seen = [...c.layout.cells.map((x) => x.kind), ...c.layout.folded, ...c.layout.pills, ...c.layout.gallery.map((g) => g.kind)];
      for (const kind of seen) expect(meets(byKind.get(kind)?.needs ?? 'anyone', role)).toBe(true);
    }
  });
});
