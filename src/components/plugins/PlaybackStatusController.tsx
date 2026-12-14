import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useAppStore } from '../../stores/AppStore';
import { usePlaybackStatus } from '../../stores/playbackStatus';

const PLAYBACK_RESOLVE_FEATURE = 'playback.resolve';
const PLAYBACK_STATUS_SLOT = 'playback.status';

export default function PlaybackStatusController() {
  const hasAdSource = useAppStore((s) => s.adSource !== null);
  const providerRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hasAdSource) usePlaybackStatus.getState().clear();
  }, [hasAdSource]);

  useEffect(() => {
    let disposed = false;
    const unlisteners: (() => void)[] = [];

    const refreshProvider = async () => {
      try {
        const id = await invoke<string | null>('plugins_provides', { feature: PLAYBACK_RESOLVE_FEATURE });
        if (disposed) return;
        const next = id ?? null;
        if (providerRef.current !== next) {
          providerRef.current = next;
          usePlaybackStatus.getState().clear();
        }
      } catch {
        providerRef.current = null;
      }
    };

    const setup = async () => {
      const unState = await listen('plugin://state-changed', () => {
        void refreshProvider();
      });
      const unStatus = await listen<{ plugin_id?: string; slot: string; value: unknown }>(
        'plugin://status',
        (event) => {
          const provider = providerRef.current;
          if (!provider || event.payload.slot !== PLAYBACK_STATUS_SLOT) return;
          if (event.payload.plugin_id && event.payload.plugin_id !== provider) return;
          usePlaybackStatus.getState().applyValue(event.payload.value);
        },
      );
      if (disposed) {
        unState();
        unStatus();
        return;
      }
      unlisteners.push(unState, unStatus);
    };

    void refreshProvider();
    void setup();
    return () => {
      disposed = true;
      unlisteners.forEach((u) => u());
    };
  }, []);

  return null;
}
