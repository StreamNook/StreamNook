// Rust's "Emote Chests arrived" notice. Rust sends it to the main window only
// (`emit_to("main")`), and the global `listen` would hear it in every window,
// so this listens on this window alone.
import { useEffect, useEffectEvent } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { LEGENDARY_CHESTS_WAITING_EVENT, readChestsWaiting, type ChestsWaiting } from '../services/legendaryChests';

export function useLegendaryChestsWaiting(enabled: boolean, onNotice: (notice: ChestsWaiting) => void): void {
  const take = useEffectEvent(onNotice);
  useEffect(() => {
    if (!enabled) return;
    const unlisten = getCurrentWebviewWindow().listen<unknown>(LEGENDARY_CHESTS_WAITING_EVENT, (event) => {
      const notice = readChestsWaiting(event.payload);
      if (notice) take(notice);
    });
    return () => {
      void unlisten.then((stop) => stop()).catch(() => {});
    };
  }, [enabled]);
}
