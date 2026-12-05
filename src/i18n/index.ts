import { useSyncExternalStore } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { FluentBundle, FluentResource, type FluentVariable } from '@fluent/bundle';
import enUsFtl from '../../src-tauri/crates/sn-i18n/locales/en-US.ftl?raw';

export type TranslateArgs = Record<string, FluentVariable>;

export interface LocaleDescriptor {
  code: string;
  short_code: string;
  native_name: string;
}

export interface LocaleBundlePayload {
  revision: number;
  locale: string;
  requested: string | null;
  detected: string;
  ftl: string;
  available: LocaleDescriptor[];
}

export interface TranslateFn {
  (id: string, args?: TranslateArgs): string;
  or: (id: string, fallback: string, args?: TranslateArgs) => string;
}

export interface LocaleSnapshot {
  revision: number;
  locale: string;
  requested: string | null;
  detected: string;
  available: LocaleDescriptor[];
  activeBundle: FluentBundle;
  t: TranslateFn;
}

export const APP_LOCALE_CHANGED_EVENT = 'app-locale-changed';

export const DEFAULT_AVAILABLE_LOCALES: LocaleDescriptor[] = [
  { code: 'en-US', short_code: 'EN', native_name: 'English' },
  { code: 'fr', short_code: 'FR', native_name: 'Français' },
  { code: 'es', short_code: 'ES', native_name: 'Español' },
  { code: 'de', short_code: 'DE', native_name: 'Deutsch' },
  { code: 'pt-BR', short_code: 'PT', native_name: 'Português (Brasil)' },
  { code: 'ja', short_code: 'JA', native_name: '日本語' },
];

function parseBundle(locale: string, source: string): FluentBundle {
  const bundle = new FluentBundle(locale, { useIsolating: false });
  bundle.addResource(new FluentResource(source.replace(/\r\n/g, '\n')));
  return bundle;
}

const enUsBundle = parseBundle('en-US', enUsFtl);

function formatFromBundle(bundle: FluentBundle, id: string, args?: TranslateArgs): string | null {
  const msg = bundle.getMessage(id);
  if (!msg?.value) return null;
  const errors: Error[] = [];
  return bundle.formatPattern(msg.value, args ?? null, errors);
}

function makeTranslateFn(activeBundle: FluentBundle): TranslateFn {
  const fn = ((id: string, args?: TranslateArgs): string => {
    const primary = formatFromBundle(activeBundle, id, args);
    if (primary !== null) return primary;
    if (activeBundle !== enUsBundle) {
      const fb = formatFromBundle(enUsBundle, id, args);
      if (fb !== null) return fb;
    }
    return id;
  }) as TranslateFn;

  fn.or = (id: string, fallback: string, args?: TranslateArgs): string => {
    const primary = formatFromBundle(activeBundle, id, args);
    if (primary !== null) return primary;
    if (activeBundle !== enUsBundle) {
      const fb = formatFromBundle(enUsBundle, id, args);
      if (fb !== null) return fb;
    }
    return fallback;
  };

  return fn;
}

function makeInitialSnapshot(): LocaleSnapshot {
  return {
    revision: -1,
    locale: 'en-US',
    requested: null,
    detected: 'en-US',
    available: DEFAULT_AVAILABLE_LOCALES,
    activeBundle: enUsBundle,
    t: makeTranslateFn(enUsBundle),
  };
}

let currentRevision = -1;
let snapshot: LocaleSnapshot = makeInitialSnapshot();
const listeners = new Set<() => void>();
let installPromise: Promise<void> | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): LocaleSnapshot {
  return snapshot;
}

function getServerSnapshot(): LocaleSnapshot {
  return snapshot;
}

function applyPayload(payload: LocaleBundlePayload | null | undefined): boolean {
  if (!payload || typeof payload.revision !== 'number') return false;
  if (payload.revision <= currentRevision) return false;
  currentRevision = payload.revision;
  const nextBundle =
    payload.locale === 'en-US' || !payload.ftl
      ? enUsBundle
      : parseBundle(payload.locale, payload.ftl);
  snapshot = {
    revision: payload.revision,
    locale: payload.locale || 'en-US',
    requested: payload.requested ?? null,
    detected: payload.detected || 'en-US',
    available: payload.available?.length ? payload.available : DEFAULT_AVAILABLE_LOCALES,
    activeBundle: nextBundle,
    t: makeTranslateFn(nextBundle),
  };
  if (typeof document !== 'undefined') {
    document.documentElement.lang = snapshot.locale;
  }
  for (const listener of listeners) {
    listener();
  }
  return true;
}

/**
 * Hydrate active locale from Rust and subscribe to live locale broadcasts.
 * Attaches the event listener before invoking `get_locale_bundle` so a change
 * arriving during boot is never lost; strict `revision > currentRevision` drops
 * stale invoke replies and duplicate payloads. Safe under React.StrictMode.
 */
export function installI18n(): Promise<void> {
  if (installPromise) return installPromise;
  installPromise = (async () => {
    try {
      await listen<LocaleBundlePayload>(APP_LOCALE_CHANGED_EVENT, (event) => {
        applyPayload(event.payload);
      });
    } catch {
      // Non-Tauri or unit-test environment: stay on embedded en-US bundle.
    }
    try {
      const initial = await invoke<LocaleBundlePayload>('get_locale_bundle');
      applyPayload(initial);
    } catch {
      // Non-Tauri or unit-test environment: stay on embedded en-US bundle.
    }
  })();
  return installPromise;
}

export function getLocaleSnapshot(): LocaleSnapshot {
  return snapshot;
}

export function useLocale(): LocaleSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useT(): TranslateFn {
  return useLocale().t;
}

export function useTOr(): TranslateFn['or'] {
  return useLocale().t.or;
}

export function hasMessage(id: string): boolean {
  return Boolean(snapshot.activeBundle.getMessage(id)?.value || enUsBundle.getMessage(id)?.value);
}

export function t(id: string, args?: TranslateArgs): string {
  return snapshot.t(id, args);
}

export function tOr(id: string, fallback: string, args?: TranslateArgs): string {
  return snapshot.t.or(id, fallback, args);
}

/** Test-only helper to push a locale payload without Tauri IPC. */
export function __applyLocaleForTests(payload: LocaleBundlePayload): boolean {
  return applyPayload(payload);
}

/** Test-only helper to restore synchronous en-US defaults and reset install state. */
export function __resetI18nForTests(): void {
  currentRevision = -1;
  installPromise = null;
  snapshot = makeInitialSnapshot();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = 'en-US';
  }
  for (const listener of listeners) {
    listener();
  }
}
