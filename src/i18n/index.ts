import { useSyncExternalStore } from 'react';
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

let enUsBundle = parseBundle('en-US', enUsFtl);

if (import.meta.hot) {
  import.meta.hot.accept('../../src-tauri/crates/sn-i18n/locales/en-US.ftl?raw', (mod) => {
    const nextRaw = typeof mod?.default === 'string' ? mod.default : null;
    if (!nextRaw) return;
    enUsBundle = parseBundle('en-US', nextRaw);
    const nextActive = snapshot.locale === 'en-US' ? enUsBundle : snapshot.activeBundle;
    snapshot = {
      ...snapshot,
      activeBundle: nextActive,
      t: makeTranslateFn(nextActive),
    };
    for (const listener of listeners) {
      listener();
    }
  });
}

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

export function applyLocalePayload(payload: LocaleBundlePayload | null | undefined): boolean {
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

export function subscribeLocale(listener: () => void): () => void {
  return subscribe(listener);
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

export const t: TranslateFn = Object.assign(
  (id: string, args?: TranslateArgs): string => snapshot.t(id, args),
  {
    or: (id: string, fallback: string, args?: TranslateArgs): string => snapshot.t.or(id, fallback, args),
  },
);

export function tOr(id: string, fallback: string, args?: TranslateArgs): string {
  return snapshot.t.or(id, fallback, args);
}

/** Test-only helper to push a locale payload without Tauri IPC. */
export function __applyLocaleForTests(payload: LocaleBundlePayload): boolean {
  return applyLocalePayload(payload);
}

/** Test-only helper to restore synchronous en-US defaults. */
export function __resetI18nForTests(): void {
  currentRevision = -1;
  snapshot = makeInitialSnapshot();
  if (typeof document !== 'undefined') {
    document.documentElement.lang = 'en-US';
  }
  for (const listener of listeners) {
    listener();
  }
}
