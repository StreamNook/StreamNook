// Opening a link outside the app, on either shell. Desktop uses
// `@tauri-apps/plugin-shell`'s `open`.
//
// Android cannot: the shell plugin's `open` bottoms out in the `open` crate's
// `that_detached`, which launches xdg-open, gio open or gnome-open. Android has
// none of them, so the invoke rejects. `tauri-plugin-opener` is the supported
// replacement; its OpenerPlugin.kt fires Intent(ACTION_VIEW, url) with
// FLAG_ACTIVITY_NEW_TASK, the Android App Links path that lets a discord.gg link
// open in the Discord app. It is invoked by command name to avoid a JS
// dependency for a single call.
//
// The grant needs a scope. `opener:allow-open-url` alone enables the command with
// an empty allow-list, and `open_url` checks every url against it, so the bare
// permission reads as "forbidden url". capabilities/mobile.json grants it with
// `allow: [{ url: "https://*" }, { url: "http://*" }]`.
//
// This lives in utils/ rather than mobile/ because shared chat components need
// it, and nothing under src/components, src/utils or src/services imports from
// src/mobile, which keeps the mobile chunk out of the desktop bundle.
import { invoke } from '@tauri-apps/api/core';
import { Logger } from './logger';
import { IS_MOBILE } from './platform';

/**
 * Hands a url to the OS. Returns whether it was accepted.
 *
 * Callers are expected to tell the user when this returns false.
 */
export async function openExternal(url: string): Promise<boolean> {
  try {
    if (IS_MOBILE) {
      await invoke('plugin:opener|open_url', { url });
    } else {
      const { open } = await import('@tauri-apps/plugin-shell');
      await open(url);
    }
    return true;
  } catch (err) {
    Logger.error('[openExternal] could not open', url, err);
    return false;
  }
}
