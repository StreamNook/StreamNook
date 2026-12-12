// Reset arrows for settings rows. Defaults are Rust's (`get_default_settings`); a group
// the frontend owns is absent there, so a reset removes the key and the page's own
// fallback applies. This runs in the page so a reset goes through `updateSettings`
// (side effects, cross-window patch) and the arrow compares against the store the row renders from.

import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import type { Settings } from '../../types';
import { Logger } from '../../utils/logger';

/** A dotted settings path (`chat_design.font_size`), or the path with the
 *  fallback its row reads when the key is absent (`['chat_input.spellcheck', true]`). */
export type ResetSpec = string | readonly [path: string, fallback: unknown];

let cached: Settings | null = null;
let pending: Promise<Settings | null> | null = null;

function loadDefaults(): Promise<Settings | null> {
  if (cached) return Promise.resolve(cached);
  pending ??= invoke<Settings>('get_default_settings')
    .then((d) => (cached = d))
    .catch((e) => {
      Logger.warn('[Settings] Could not load defaults:', e);
      pending = null;
      return null;
    });
  return pending;
}

type Json = Record<string, unknown>;

function read(root: unknown, path: string): unknown {
  let cur = root;
  for (const part of path.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Json)[part];
  }
  return cur;
}

function write(root: Json, path: string, value: unknown): Json {
  const [head, ...rest] = path.split('.');
  const next = { ...root };
  if (rest.length === 0) {
    if (value === undefined) delete next[head];
    else next[head] = value;
    return next;
  }
  const child = next[head];
  next[head] = write(child && typeof child === 'object' ? (child as Json) : {}, rest.join('.'), value);
  return next;
}

// Arrays compare element-wise and objects key-wise (order-independent): a list
// edited back to its default is a new array with the same contents. Absent and
// null mean the same thing in a settings file.
function same(a: unknown, b: unknown): boolean {
  if (a === b || (a == null && b == null)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => same(v, b[i]));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a as object).filter((k) => (a as Json)[k] != null);
    const kb = Object.keys(b as object).filter((k) => (b as Json)[k] != null);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => same((a as Json)[k], (b as Json)[k]));
  }
  return false;
}

const parse = (spec: ResetSpec): [string, unknown] =>
  typeof spec === 'string' ? [spec, undefined] : [spec[0], spec[1]];

export function atDefault(settings: Settings, defaults: Settings, specs: ResetSpec[]): boolean {
  return specs.map(parse).every(([path, fallback]) =>
    same(read(settings, path) ?? fallback, read(defaults, path) ?? fallback),
  );
}

/** Only a key with neither Rust's value nor a row fallback is removed, so a field a
 *  typed Rust struct requires is never dropped from the save. */
export function withDefaults(settings: Settings, defaults: Settings, specs: ResetSpec[]): Settings {
  let next = settings as unknown as Json;
  for (const [path, fallback] of specs.map(parse)) {
    const value = read(defaults, path) ?? fallback;
    next = write(next, path, value == null ? undefined : structuredClone(value));
  }
  return next as unknown as Settings;
}

/** `resetFor(...specs)` is undefined while every setting it names holds its default (no
 *  arrow). A row with more than one control names every key so they reset as a unit. */
export function useSettingReset() {
  const settings = useAppStore((s) => s.settings);
  const [defaults, setDefaults] = useState<Settings | null>(cached);

  useEffect(() => {
    if (defaults) return;
    let live = true;
    void loadDefaults().then((d) => {
      if (live && d) setDefaults(d);
    });
    return () => {
      live = false;
    };
  }, [defaults]);

  return (...specs: ResetSpec[]): ResetFn | undefined => {
    if (!defaults || atDefault(settings, defaults, specs)) return undefined;
    return () => {
      // The store at click time, not at render: another row may have saved since.
      const { settings: current, updateSettings } = useAppStore.getState();
      const next = withDefaults(current, defaults, specs);
      void updateSettings(next);
      return next;
    };
  };
}

/** Undefined until Rust's defaults load. For a row whose control writes several keys at once. */
export function useSettingDefault(path: string): unknown {
  const [defaults, setDefaults] = useState<Settings | null>(cached);
  useEffect(() => {
    if (defaults) return;
    let live = true;
    void loadDefaults().then((d) => {
      if (live && d) setDefaults(d);
    });
    return () => {
      live = false;
    };
  }, [defaults]);
  return defaults ? read(defaults, path) : undefined;
}

export type ResetFn = () => Settings;

export const thenRun = (
  reset: ResetFn | undefined,
  after: (next: Settings) => void,
): ResetFn | undefined =>
  reset &&
  (() => {
    const next = reset();
    after(next);
    return next;
  });
