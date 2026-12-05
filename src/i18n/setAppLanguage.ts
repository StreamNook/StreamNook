import { setSettingsFields } from '../utils/settingsFields';
import { Logger } from '../utils/logger';

// Per-page-load stream id + clock-seeded sequence so Rust's process-wide
// APPLIED_ORDERS map orders rapid clicks within one window without dropping
// writes after close-to-tray reopen or from MultiChatWindow.
const STREAM = `app_language:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
let writeSeq = Date.now();

/**
 * Persist the UI language override (`null` restores "Follow device language").
 * Routes through `set_settings_fields` (broadcasting with `source: null`) so
 * every open window's AppStore, ResetArrow, and Fluent bundle stay in sync.
 */
export async function setAppLanguage(code: string | null): Promise<void> {
  try {
    await setSettingsFields({ app_language: code }, { stream: STREAM, n: ++writeSeq });
  } catch (err) {
    Logger.warn('[i18n] failed to save app_language:', err);
  }
}
