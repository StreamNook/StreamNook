// Cross-window settings sync.
//
// Rust holds the canonical settings. A window writes only the top-level keys it
// changed (`patchSettings`), and Rust announces every write with one event that
// every window listens for and refreshes its store on. A window never sends its
// whole settings object: one holding an older copy would revert whatever another
// window had saved in the meantime.

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { Settings } from '../types';
import { Logger } from './logger';

export const SETTINGS_UPDATED_EVENT = 'streamnook-settings-updated';

// A per-window-load random id. Stamped onto every emitted update so the
// originating window can ignore its own broadcast (no need to re-read the
// settings it just wrote).
export const SENDER_ID =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export interface SettingsUpdatedPayload {
  source: string | null;
  keys: string[];
}

/** The top-level settings keys to write, each with its new value. `null`
 *  clears a key back to its default (an `undefined` would not survive JSON). */
export type SettingsPatch = { [K in keyof Settings]?: Settings[K] | null };

/** Write these keys, and only these, to the canonical settings. */
export function patchSettings(patch: SettingsPatch): Promise<void> {
  if (Object.keys(patch).length === 0) return Promise.resolve();
  return invoke('patch_settings', { patch, source: SENDER_ID });
}

/**
 * The `chat_design` fields Rust owns (SN-296): they change only through
 * `edit_settings_list` and `reset_settings`, and Rust keeps its own copy over
 * any `chat_design` a window sends (`adopt_backend_owned`). A window's store
 * keeps the copy it holds for them too, never a caller's (often older) object.
 */
export const RUST_OWNED_CHAT_DESIGN_FIELDS = ['badge_order', 'hidden_badge_providers'] as const;

/** `next` with every Rust-owned `chat_design` field taken from `held` (the
 *  store's current settings). `next` comes back unchanged when it has no
 *  `chat_design`. */
export function keepRustOwnedChatDesign(next: Settings, held: Settings): Settings {
  if (!next.chat_design) return next;
  const design = { ...next.chat_design } as Record<string, unknown>;
  const heldDesign = (held.chat_design ?? {}) as Record<string, unknown>;
  for (const field of RUST_OWNED_CHAT_DESIGN_FIELDS) {
    if (heldDesign[field] === undefined) delete design[field];
    else design[field] = heldDesign[field];
  }
  return { ...next, chat_design: design as unknown as Settings['chat_design'] };
}

/** The keys whose values differ between two settings objects, as a patch. */
export function settingsDiff(before: Settings, after: Settings): SettingsPatch {
  const patch: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of keys) {
    const was = (before as unknown as Record<string, unknown>)[key];
    const now = (after as unknown as Record<string, unknown>)[key];
    if (was === now) continue;
    if (JSON.stringify(was) !== JSON.stringify(now)) patch[key] = now ?? null;
  }
  return patch as SettingsPatch;
}

/** Drops settings are saved through their own command, which announces them
 *  with this event instead of SETTINGS_UPDATED_EVENT (Rust: commands/drops.rs). */
export const DROPS_SETTINGS_UPDATED_EVENT = 'drops-settings-updated';

// Subscribe a callback to settings-updated events from OTHER windows, and to
// every drops settings save, so a window's settings copy (and anything that
// reads its drops part, like the Stop toast) never goes stale. Returns an
// unlisten function; call it on component unmount to detach.
export async function listenForSettingsUpdates(
  onUpdate: () => void,
): Promise<UnlistenFn> {
  const run = () => {
    try {
      onUpdate();
    } catch (err) {
      Logger.warn('[SettingsBroadcast] onUpdate handler threw:', err);
    }
  };
  const unlistenSettings = await listen<SettingsUpdatedPayload>(SETTINGS_UPDATED_EVENT, (event) => {
    if (event.payload?.source === SENDER_ID) return;
    run();
  });
  let unlistenDrops: UnlistenFn;
  try {
    unlistenDrops = await listen(DROPS_SETTINGS_UPDATED_EVENT, run);
  } catch (err) {
    unlistenSettings();
    throw err;
  }
  return () => {
    unlistenSettings();
    unlistenDrops();
  };
}
