// SN-298: MultiNook tiles carry their live stream's tags from Rust's tile
// reports (multi-nook://meta). A live list writes them (an equal list keeps the
// slot itself), a live null keeps the slot's, offline clears them, and they are
// never saved with the grid. The tile draws them under its title on full,
// live Twitch tiles.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MultiNookSlot, MultiNookTileMeta } from '../types';

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), appState: { settings: {}, addToast: () => {} } }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => mocks.invoke(...a) }));
vi.mock('./AppStore', () => ({
  useAppStore: Object.assign(vi.fn(), {
    getState: () => mocks.appState,
    setState: vi.fn(),
    subscribe: vi.fn(),
  }),
  registerMultiNookExitHook: vi.fn(),
  registerMultiNookActiveHook: vi.fn(),
}));
vi.mock('../utils/settingsBroadcast', () => ({ patchSettings: vi.fn().mockResolvedValue(undefined) }));

import { usemultiNookStore } from './multiNookStore';
import { patchSettings } from '../utils/settingsBroadcast';

function slot(id: string, over: Partial<MultiNookSlot> = {}): MultiNookSlot {
  return { id, channelLogin: 'shared', volume: 1, muted: true, isFocused: false, ...over };
}

const report = (live: boolean, tags: string[] | null): MultiNookTileMeta => ({
  login: 'shared',
  live,
  title: null,
  game_name: null,
  tags,
  broadcaster_type: null,
  user_id: null,
  display_name: null,
  profile_image_url: null,
});

const tile = () => usemultiNookStore.getState().slots[0];
const apply = (m: MultiNookTileMeta) => usemultiNookStore.getState().applySlotMetadata([m]);

beforeEach(() => {
  mocks.invoke.mockReset();
  mocks.invoke.mockResolvedValue(undefined);
  vi.mocked(patchSettings).mockClear();
  usemultiNookStore.setState({
    slots: [slot('tile-1', { offline: false, streamUrl: 'http://localhost:1/stream.m3u8' })],
    maximizedSlotId: null,
    activeChatChannelId: null,
  });
});

describe('tile tags from Rust', () => {
  it('a live list writes the tags', () => {
    // Fails without the field in applySlotMetadata: the tile never learns its tags.
    apply(report(true, ['English', 'DropsEnabled']));
    expect(tile().tags).toEqual(['English', 'DropsEnabled']);
  });

  it('an equal list keeps the slot and the grid as they are', () => {
    // Fails without sameTags: every minute's report re-renders every tile and collapses an expanded "+N".
    apply(report(true, ['English']));
    const slots = usemultiNookStore.getState().slots;
    const before = tile();
    apply(report(true, ['English']));
    expect(usemultiNookStore.getState().slots).toBe(slots);
    expect(tile()).toBe(before);
  });

  it('a live null keeps the tags the tile has', () => {
    // Fails if null overwrites: one failed signed-out read blanks the chips.
    apply(report(true, ['English']));
    const before = tile();
    apply(report(true, null));
    expect(tile()).toBe(before);
    expect(tile().tags).toEqual(['English']);
  });

  it('a tag-only change is a change', () => {
    // Fails without `s.tags === tags` in the change test: an edited tag never reaches the tile.
    apply(report(true, ['English']));
    const before = tile();
    apply(report(true, ['Chill']));
    expect(tile()).not.toBe(before);
    expect(tile().tags).toEqual(['Chill']);
  });

  it('offline clears them', () => {
    // Fails without the offline branch: an ended stream keeps its last tags.
    apply(report(true, ['English']));
    apply(report(false, ['English']));
    expect(tile().tags).toBeUndefined();
  });

  it('a tile on another platform is left alone', () => {
    usemultiNookStore.setState({ slots: [slot('kick-1', { provider: 'kick', offline: false })] });
    apply(report(true, ['English']));
    expect(tile().tags).toBeUndefined();
  });

  it('the grid is saved without them', async () => {
    // Fails without `delete cleaned.tags`: a saved grid restores stale tags.
    apply(report(true, ['English']));
    await usemultiNookStore.getState().saveSlots();
    const saved = vi.mocked(patchSettings).mock.calls[0][0] as unknown as { multi_nook_slots: MultiNookSlot[] };
    expect(saved.multi_nook_slots[0]).not.toHaveProperty('tags');
    expect(tile().tags).toEqual(['English']);
  });
});

describe('the tile draws them', () => {
  it('renders the chips under the title, gated on a full live Twitch tile', () => {
    // Fails without the line in MultiNookCell: the store knows the tags and no tile shows them.
    const src = readFileSync(resolve(__dirname, '..', 'components', 'multi-nook', 'MultiNookCell.tsx'), 'utf8')
      .split('\r\n')
      .join('\n');
    const at = src.indexOf('<StreamTagChips tags={tags} look="glass" onOpen={openTagFromTile} />');
    expect(at).toBeGreaterThan(-1);
    const gate = src.lastIndexOf(
      "{full && (provider ?? 'twitch') === 'twitch' && slot.offline !== true && !loadError && !!tags && tags.length > 0 && (",
      at,
    );
    expect(gate).toBeGreaterThan(-1);
    expect(src.slice(gate, at)).not.toContain(')}');
    expect(src.indexOf('<StreamTitleWithEmojis title={title} />')).toBeLessThan(gate);
    expect(src).toContain('const openTagFromTile = (tag: string) => useAppStore.getState().openTagPage([tag]);');
  });
});
