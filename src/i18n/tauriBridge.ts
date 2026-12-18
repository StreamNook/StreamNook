import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { setPrimitiveTranslator } from '../components/settings/_primitives';
import {
  APP_LOCALE_CHANGED_EVENT,
  applyLocalePayload,
  getLocaleSnapshot,
  subscribeLocale,
  type LocaleBundlePayload,
} from './index';

let installPromise: Promise<void> | null = null;

function wirePrimitiveTranslator(): void {
  setPrimitiveTranslator(
    subscribeLocale,
    () => getLocaleSnapshot().t.or,
    () => getLocaleSnapshot().locale,
  );
}

wirePrimitiveTranslator();

export function installI18n(): Promise<void> {
  wirePrimitiveTranslator();
  if (installPromise) return installPromise;
  installPromise = (async () => {
    try {
      await listen<LocaleBundlePayload>(APP_LOCALE_CHANGED_EVENT, (event) => {
        applyLocalePayload(event.payload);
      });
    } catch {
      // Non-Tauri or unit-test environment: stay on embedded en-US bundle.
    }
    try {
      const initial = await invoke<LocaleBundlePayload>('get_locale_bundle');
      applyLocalePayload(initial);
    } catch {
      // Non-Tauri or unit-test environment: stay on embedded en-US bundle.
    }
  })();
  return installPromise;
}

export function __resetI18nBridgeForTests(): void {
  installPromise = null;
}
