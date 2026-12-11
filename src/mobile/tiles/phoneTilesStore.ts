// Live tiles over the phone's own player: up to three more streams, small and
// muted, beside the main one. The main player keeps its chat, controls and
// gestures; a tap on a tile trades places with it, so the stream you are
// listening to and chatting in is always the main one.
//
// Rust (services/phone_tiles.rs) only starts and stops each tile's relay. This
// holds the list, because what a tile does when tapped is the page's business:
// it opens the stream the ordinary way.
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import type { TwitchStream } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import { streamProvider } from '../../utils/streamProvider';
import { Logger } from '../../utils/logger';

/** Three tiles beside the main player: four streams on screen. */
export const MAX_PHONE_TILES = 3;

export interface PhoneTile {
  /** The page's own key for the tile, steady while its relay (re)starts. */
  key: string;
  stream: TwitchStream;
  /** The relay's id, once it is up (what `phone_tile_stop` takes). */
  relayId: string | null;
  /** The relay's playlist, once it is up. */
  url: string | null;
}

interface PhoneTilesState {
  tiles: PhoneTile[];
  error: string | null;
  add: (stream: TwitchStream) => Promise<void>;
  remove: (key: string) => Promise<void>;
  clear: () => Promise<void>;
  /** Trade places with the main player. */
  promote: (key: string) => Promise<void>;
}

/** The platforms the relay serves for tiles. */
export function isTilable(stream: TwitchStream | null | undefined): stream is TwitchStream {
  if (!stream) return false;
  const p = streamProvider(stream);
  return p === 'twitch' || p === 'kick';
}

const sameChannel = (a: TwitchStream, b: TwitchStream) =>
  streamProvider(a) === streamProvider(b) && a.user_login.toLowerCase() === b.user_login.toLowerCase();

let counter = 0;

const stopRelay = (relayId: string | null) => {
  if (relayId) void invoke('phone_tile_stop', { id: relayId }).catch((e) => Logger.warn('[PhoneTiles] stop:', e));
};

export const usePhoneTiles = create<PhoneTilesState>((set, get) => ({
  tiles: [],
  error: null,

  add: async (stream) => {
    if (!isTilable(stream)) {
      set({ error: "Only Twitch and Kick streams can go in a tile yet." });
      return;
    }
    const { tiles } = get();
    if (tiles.some((t) => sameChannel(t.stream, stream))) return;
    if (tiles.length >= MAX_PHONE_TILES) {
      set({ error: `A screen holds the main stream and ${MAX_PHONE_TILES} tiles.` });
      return;
    }
    // The place is taken at once so the tile shows loading, and two quick adds
    // cannot pass the limit together.
    const key = `tile-${++counter}`;
    set({ error: null, tiles: [...tiles, { key, stream, relayId: null, url: null }] });
    try {
      const started = await invoke<{ id: string; url: string }>('phone_tile_start', {
        provider: streamProvider(stream),
        login: stream.user_login,
        watchUrl: stream.watch_url,
      });
      if (!get().tiles.some((t) => t.key === key)) {
        // Taken out while its relay was starting.
        stopRelay(started.id);
        return;
      }
      set({ tiles: get().tiles.map((t) => (t.key === key ? { ...t, relayId: started.id, url: started.url } : t)) });
    } catch (e) {
      Logger.warn('[PhoneTiles] start:', e);
      set({
        tiles: get().tiles.filter((t) => t.key !== key),
        error: typeof e === 'string' ? e : "Couldn't start that stream in a tile.",
      });
    }
  },

  remove: async (key) => {
    const t = get().tiles.find((x) => x.key === key);
    if (!t) return;
    set({ tiles: get().tiles.filter((x) => x.key !== key) });
    stopRelay(t.relayId);
  },

  clear: async () => {
    const all = get().tiles;
    if (all.length === 0) return;
    set({ tiles: [], error: null });
    all.forEach((t) => stopRelay(t.relayId));
  },

  promote: async (key) => {
    const t = get().tiles.find((x) => x.key === key);
    if (!t) return;
    const old = useAppStore.getState().currentStream;
    // The tile leaves first, so no moment has the same channel twice.
    await get().remove(key);
    await useAppStore.getState().startStream(t.stream.user_login, t.stream, true);
    // What was the main stream takes the tile's place.
    if (isTilable(old) && !sameChannel(old, t.stream)) await get().add(old);
  },
}));

// A channel that becomes the main stream does not also stay a tile, and when
// nothing is playing any more the tiles go too. Only a CHANGE counts: putting
// the stream on screen into a tile is allowed while it is still the main one.
let lastMain: TwitchStream | null = null;
useAppStore.subscribe((s) => {
  const main = s.currentStream ?? null;
  const prev = lastMain;
  lastMain = main;
  if (main === prev) return;
  const { tiles, remove, clear } = usePhoneTiles.getState();
  if (!main) {
    void clear();
    return;
  }
  if (prev && sameChannel(prev, main)) return;
  const dup = tiles.find((t) => sameChannel(t.stream, main));
  if (dup) void remove(dup.key);
});
