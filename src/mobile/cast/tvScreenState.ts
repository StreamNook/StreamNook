// The page's read-only mirror of TV screen mode (services/tv_screen.rs): while
// the phone mirrors to a TV, the stream plays full-frame on the TV. Rust decides
// when; this holds the last state it emitted and forwards the viewer's taps.
import { useSyncExternalStore } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Logger } from '../../utils/logger';

/** One stream the viewer put on the other screen (services/tv_screen.rs). */
export interface TvTile {
  id: string;
  provider: string;
  login: string;
  title: string;
  player: 'loading' | 'playing' | 'paused' | 'buffering' | 'idle';
  error: string | null;
  volume: number;
  muted: boolean;
}

/** The most streams the other screen holds (tv_screen.rs MAX_TILES). */
export const MAX_TV_TILES = 4;

export interface TvScreenState {
  /** `companion`: the device's own second screen (AYN Thor and the like), not a mirrored TV. */
  display: { name: string; width: number; height: number; companion?: boolean } | null;
  enabled: boolean;
  active: boolean;
  player: 'loading' | 'playing' | 'paused' | 'buffering' | 'idle';
  error: string | null;
  /** Streams on the other screen; while there are any they replace the phone's own stream there. */
  tiles: TvTile[];
  /** The tile last tapped. */
  focused: string | null;
  /** The other screen shows the chat instead of any stream. */
  chat: boolean;
  /** Sound of this page's stream while it is the one on the other screen. */
  soloVolume: number;
  soloMuted: boolean;
}

let current: TvScreenState = {
  display: null,
  enabled: true,
  active: false,
  player: 'idle',
  error: null,
  tiles: [],
  focused: null,
  chat: false,
  soloVolume: 1,
  soloMuted: false,
};
const subscribers = new Set<() => void>();
let started = false;

function publish(next: TvScreenState): void {
  current = next;
  for (const fn of subscribers) fn();
}

function start(): void {
  if (started) return;
  started = true;
  void listen<TvScreenState>('tv-screen://state', (e) => publish(e.payload)).catch((e) =>
    Logger.warn('[TvScreen] could not listen for state:', e),
  );
  void invoke<TvScreenState>('tv_get_state')
    .then((state) => {
      // Nothing to publish keeps the defaults, which every reader relies on.
      if (state) publish(state);
    })
    .catch((e) => Logger.warn('[TvScreen] could not read state:', e));
}

function subscribe(fn: () => void): () => void {
  start();
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function useTvScreenState(): TvScreenState {
  return useSyncExternalStore(subscribe, () => current);
}

export function setTvScreenEnabled(enabled: boolean): Promise<void> {
  return invoke('tv_set_enabled', { enabled });
}

export function addTvTile(stream: {
  provider: string;
  login: string;
  title: string;
  watchUrl?: string;
  volume?: number;
  muted?: boolean;
}): Promise<void> {
  return invoke('tv_add_tile', stream);
}

export function removeTvTile(id: string): Promise<void> {
  return invoke('tv_remove_tile', { id });
}

export function focusTvTile(id: string): Promise<void> {
  return invoke('tv_focus_tile', { id });
}

export function setTvAudio(id: string, volume: number, muted: boolean): Promise<void> {
  return invoke('tv_set_audio', { id, volume, muted });
}

/** Chat on the other screen in place of its streams, or back off. */
export function setTvChat(on: boolean): Promise<void> {
  return invoke('tv_set_chat', { on });
}

export function clearTvTiles(): Promise<void> {
  return invoke('tv_clear_tiles');
}

export function tvControl(action: 'play' | 'pause'): Promise<void> {
  return invoke('tv_control', { action });
}
