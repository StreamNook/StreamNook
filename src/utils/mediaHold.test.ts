// One media hold: what holds the media, how the solo player keeps the viewer's saved mute
// through a hold, how a MultiNook tile's `volumechange` is saved (syncTileVolume), and the wiring
// in the three players (source pins). The tile hook itself runs in mediaHold.render.test.tsx.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ main: true }));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));
vi.mock('./platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./platform')>()),
  isMainWindow: () => platform.main,
}));

import { useAppStore } from '../stores/AppStore';
import { useClipSessionStore, type ClipSessionView } from '../stores/clipSessionStore';
import type { MultiNookSlot, Settings } from '../types';
import {
  isMediaHeld,
  noteSoloHoldMute,
  persistPlayerVolume,
  releaseSoloHoldMute,
  soloStartMuted,
  syncTileVolume,
} from './mediaHold';

const CLIP_URL = 'https://clips.test/a.mp4';
const playingClip = () => useAppStore.setState({ clipModal: { url: CLIP_URL, info: {} as never } });
const shareCard = () => useAppStore.setState({ clipModal: { url: CLIP_URL, info: {} as never, shareOnly: true } });
const noClip = () => useAppStore.setState({ clipModal: null });
const editor = (open: boolean) =>
  useClipSessionStore.setState({ state: { rev: 1, view: open ? ({} as ClipSessionView) : null, finishing: 0 } });
const recapVideo = (playing: boolean) => useAppStore.setState({ recapAudioHeld: playing });

// Every settings save the solo player asked for.
let saves: Array<{ volume: number; muted: boolean }> = [];
function savedPlayer(volume: number, muted: boolean) {
  const base = useAppStore.getState().settings;
  useAppStore.setState({
    settings: { ...base, video_player: { ...base.video_player, volume, muted } },
    updateSettings: async (next: Settings) => {
      saves.push({ volume: next.video_player.volume, muted: next.video_player.muted });
      useAppStore.setState({ settings: next });
    },
  });
}
const savedMuted = () => useAppStore.getState().settings.video_player.muted;

beforeEach(() => {
  platform.main = true;
  noClip();
  editor(false);
  recapVideo(false);
  savedPlayer(0.5, false);
  releaseSoloHoldMute(); // clears the solo player's bookkeeping between cases
  saves = [];
});

describe('what holds the media', () => {
  it('holds nothing while nothing plays', () => {
    expect(isMediaHeld()).toBe(false);
  });

  it('holds while a clip plays in the clip modal', () => {
    playingClip();
    expect(isMediaHeld()).toBe(true);
  });

  it('does not hold for the share card of a clip just made (X4-m2)', () => {
    shareCard();
    expect(isMediaHeld()).toBe(false);
  });

  it('holds for the clip editor in the main window only', () => {
    editor(true);
    expect(isMediaHeld()).toBe(true);
    platform.main = false;
    expect(isMediaHeld()).toBe(false);
  });

  it('holds while the Recap thank-you video plays, and not after', () => {
    recapVideo(true);
    expect(isMediaHeld()).toBe(true);
    recapVideo(false);
    expect(isMediaHeld()).toBe(false);
  });
});

describe('the solo player keeps the viewer\'s saved mute through a hold', () => {
  it('a muted viewer stays muted through a thank-you video, and the setting is not written (S2-M2)', () => {
    savedPlayer(0.5, true);
    saves = [];
    recapVideo(true);
    noteSoloHoldMute(); // the hold effect mutes the element
    persistPlayerVolume(0.5, true);
    recapVideo(false);
    expect(releaseSoloHoldMute()).toBe(true); // the element stays muted
    persistPlayerVolume(0.5, true);
    expect(saves).toEqual([]);
    expect(savedMuted()).toBe(true);
  });

  it('an unmuted viewer hears the stream again after the hold, and the hold\'s mute is never saved', () => {
    recapVideo(true);
    noteSoloHoldMute();
    persistPlayerVolume(0.5, true);
    recapVideo(false);
    // The hold's own event can land after the store released the hold and before the player's
    // effect put the mute back: it is still not the viewer's.
    persistPlayerVolume(0.5, true);
    expect(releaseSoloHoldMute()).toBe(false);
    persistPlayerVolume(0.5, false);
    expect(saves).toEqual([]);
    expect(savedMuted()).toBe(false);
  });

  it('preserves Start volume on mid-stream volume changes and ignores hold mute (SN-900)', () => {
    playingClip();
    noteSoloHoldMute();
    persistPlayerVolume(0.3, true);
    expect(saves).toEqual([]);
    expect(useAppStore.getState().settings.video_player.volume).toBe(0.5);
  });

  it('a player rebuilt during a hold starts muted and gets the saved mute back after (X4-m3)', () => {
    playingClip();
    expect(soloStartMuted(false)).toBe(true);
    noClip();
    expect(releaseSoloHoldMute()).toBe(false);
    expect(releaseSoloHoldMute()).toBeNull();
  });

  it('without a hold a build writes the saved mute and there is nothing to put back', () => {
    expect(soloStartMuted(false)).toBe(false);
    expect(soloStartMuted(true)).toBe(true);
    expect(releaseSoloHoldMute()).toBeNull();
  });

  it('saves the viewer\'s own mute when nothing holds', () => {
    persistPlayerVolume(0.5, true);
    expect(saves).toEqual([{ volume: 0.5, muted: true }]);
  });
});

/** A tile as useMultiNookPlayer drives it. `apply` is the hook asserting the tile's mute (its
 *  props effect or a build), remembered as applied; `press` is the viewer. A write queues a
 *  `volumechange` only when the value really changes (HTML spec), and `deliver` saves each queued
 *  event through syncTileVolume against the store, as both of the hook's listeners do. */
function tile(over: Partial<MultiNookSlot> = {}) {
  const slot = { id: 'a', channelLogin: 'a', volume: 1, muted: false, isFocused: false, ...over } as MultiNookSlot;
  const t = {
    slot,
    isAllMuted: false,
    held: false,
    player: { volume: slot.volume, muted: slot.muted },
    applied: slot.muted,
    queued: 0,
  };
  const write = (muted: boolean) => {
    if (t.player.muted === muted) return;
    t.player.muted = muted;
    t.queued += 1;
  };
  return {
    t,
    /** What the tile's props ask for: its own mute, mute-all, the hold (MultiNookCell). */
    apply() {
      const muted = t.slot.muted || t.isAllMuted || t.held;
      t.applied = muted;
      write(muted);
    },
    press(muted: boolean) {
      write(muted);
    },
    deliver() {
      for (; t.queued > 0; t.queued -= 1) {
        const r = syncTileVolume(
          { volume: t.player.volume, muted: t.player.muted },
          { held: t.held, slot: t.slot, isAllMuted: t.isAllMuted, appliedMuted: t.applied },
        );
        t.applied = r.appliedMuted;
        if (r.liftAllMuted) t.isAllMuted = false;
        if (r.patch) t.slot = { ...t.slot, ...r.patch };
      }
    },
  };
}

describe('a MultiNook tile saves only the viewer\'s own mute (syncTileVolume)', () => {
  it('saves nothing while a hold is on, read when the event arrives', () => {
    expect(
      syncTileVolume({ volume: 1, muted: true }, { held: true, slot: { isMinimized: false }, isAllMuted: false, appliedMuted: true }),
    ).toEqual({ patch: null, liftAllMuted: false, appliedMuted: true });
  });

  it('does not store a held mute whose event arrives after the hold ended', () => {
    const x = tile();
    x.t.held = true;
    x.apply(); // the hold mutes the player; its event is still queued
    x.t.held = false; // the store released the hold before the event arrived
    x.deliver();
    expect(x.t.slot.muted).toBe(false);
    expect(x.t.slot.heldMuted).toBeUndefined();
    x.apply(); // the hook puts the tile's own mute back
    x.deliver();
    expect(x.t.player.muted).toBe(false);
    expect(x.t.slot.muted).toBe(false);
  });

  it('stores a hands-on mute right after the build at volume 1 with heldMuted: true (X4-M2)', () => {
    const x = tile({ volume: 1 });
    x.apply(); // the build writes the mute already there: no event, nothing to wait for
    expect(x.t.queued).toBe(0);
    x.press(true);
    x.deliver();
    expect(x.t.slot).toMatchObject({ muted: true, heldMuted: true });
  });

  it('keeps slot.muted false through a hold on and off', () => {
    const x = tile();
    x.t.held = true;
    x.apply();
    x.deliver();
    x.t.held = false;
    x.apply();
    x.deliver();
    expect(x.t.player.muted).toBe(false);
    expect(x.t.slot.muted).toBe(false);
    expect(x.t.slot.heldMuted).toBeUndefined();
  });

  it('stores a hands-on mute and unmute after a hold on and off', () => {
    const x = tile();
    x.t.held = true;
    x.apply();
    x.deliver();
    x.t.held = false;
    x.apply();
    x.deliver();
    x.press(true);
    x.deliver();
    expect(x.t.slot).toMatchObject({ muted: true, heldMuted: true });
    x.press(false);
    x.deliver();
    expect(x.t.slot).toMatchObject({ muted: false, heldMuted: false });
  });

  it('never stores mute-all\'s forced mute, and a hands-on unmute breaks out of mute-all', () => {
    const x = tile();
    x.t.isAllMuted = true;
    x.apply();
    x.deliver();
    expect(x.t.slot.muted).toBe(false);
    expect(x.t.isAllMuted).toBe(true);
    x.press(false);
    x.deliver();
    expect(x.t.isAllMuted).toBe(false);
    expect(x.t.slot).toMatchObject({ muted: false, heldMuted: false });
  });

  it('does not mark a mute the store asked for (focus) as held by hand', () => {
    const x = tile();
    x.t.slot = { ...x.t.slot, muted: true };
    x.apply();
    x.deliver();
    expect(x.t.slot.muted).toBe(true);
    expect(x.t.slot.heldMuted).toBeUndefined();
  });

  it('saves nothing for a docked tile', () => {
    const x = tile({ isMinimized: true });
    x.press(true);
    x.deliver();
    expect(x.t.slot.muted).toBe(false);
    expect(x.t.slot.heldMuted).toBeUndefined();
  });

  it('saves the volume of every event that is not held', () => {
    expect(
      syncTileVolume({ volume: 0.3, muted: false }, { held: false, slot: { isMinimized: false }, isAllMuted: false, appliedMuted: false }),
    ).toEqual({ patch: { volume: 0.3 }, liftAllMuted: false, appliedMuted: false });
  });
});

describe('every player reads the one hold (source pins)', () => {
  const source = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8').replace(/\r\n/g, '\n');
  const videoPlayer = source('../components/VideoPlayer.tsx');
  const cell = source('../components/multi-nook/MultiNookCell.tsx');
  const hook = source('../components/multi-nook/useMultiNookPlayer.ts');

  it('VideoPlayer holds through useMediaHeld and writes every saved mute through soloStartMuted', () => {
    expect(videoPlayer).toContain('const clipHold = useMediaHeld();');
    expect(videoPlayer).toContain('noteSoloHoldMute();');
    expect(videoPlayer).toContain('const savedMuted = releaseSoloHoldMute();');
    expect(videoPlayer).not.toMatch(/\bclipMuteHeld\b/);
    expect(videoPlayer).not.toMatch(/function persistPlayerVolume/);
    // A saved mute written to a player without the hold plays over a clip (X4-m3).
    expect(videoPlayer).not.toMatch(/\.muted = (?:currentSettings|playerSettings)\.muted\b/);
    expect(videoPlayer).not.toMatch(/\bmuted: currentSettings\.muted\b/);
    // The MP4 build, both Plyr configs, both Plyr initial syncs and the settings effect.
    expect(videoPlayer.match(/soloStartMuted\((?:currentSettings|playerSettings)\.muted\)/g)).toHaveLength(6);
  });

  it('every MultiNook tile ORs the hold into its mute', () => {
    expect(cell).toContain('const mediaHeld = useMediaHeld();');
    expect(cell).toContain('muted: muted || isAllMuted || mediaHeld,');
  });

  it('both tile listeners save through syncTileVolume with the hold read when the event arrives', () => {
    expect(hook).not.toMatch(/heldMuteChange/);
    expect(hook.match(/\.on\('volumechange'/g)).toHaveLength(2);
    expect(
      hook.match(/\.on\('volumechange', \(\) => \{\n\s*if \(playerRef\.current\) saveTileVolume\(playerRef\.current\);\n\s*\}\);/g),
    ).toHaveLength(2);
    expect(hook).toContain('held: isMediaHeld(),');
    expect(hook).toContain('appliedMuted: appliedMutedRef.current,');
    expect(hook).toContain('appliedMutedRef.current = sync.appliedMuted;');
  });

  it('both tile builds read the mute and volume as they are now and mark what they applied (V5-m1)', () => {
    expect(hook).not.toMatch(/\bmuted: muted,/);
    expect(hook.match(/muted: mutedRef\.current,/g)).toHaveLength(2);
    expect(hook.match(/appliedMutedRef\.current = mutedRef\.current;\n\s*playerRef\.current = new Plyr\(video, \{/g)).toHaveLength(2);
    expect(
      hook.match(/if \(typeof mutedRef\.current === 'boolean'\) playerRef\.current\.muted = mutedRef\.current;/g),
    ).toHaveLength(2);
    // The autoplay fallback's mute is the browser's rule, not the viewer's.
    expect(hook).toContain('appliedMutedRef.current = true;\n          video.muted = true;');
  });
});
