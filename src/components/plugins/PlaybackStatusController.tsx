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
  const statusEventTickRef = useRef(0);

  useEffect(() => {
    let disposed = false;
    const unlisteners: (() => void)[] = [];

    const hydrateStatus = async (pluginId: string) => {
      const startTick = statusEventTickRef.current;
      try {
        const value = await invoke<unknown>('plugins_get_status_slot', {
          pluginId,
          slot: PLAYBACK_STATUS_SLOT,
        });
        if (disposed || providerRef.current !== pluginId) return;
        if (statusEventTickRef.current !== startTick) return;
        if (useAppStore.getState().adSource === null) return;
        if (value !== null && value !== undefined) {
          usePlaybackStatus.getState().applyValue(value);
        }
      } catch {
        // Slot not cached yet or host does not expose it; live events fill it in.
      }
    };

    const refreshProvider = async () => {
      try {
        const id = await invoke<string | null>('plugins_provides', { feature: PLAYBACK_RESOLVE_FEATURE });
        if (disposed) return;
        const next = id ?? null;
        if (providerRef.current !== next) {
          providerRef.current = next;
          usePlaybackStatus.getState().clear();
        }
        if (next && useAppStore.getState().adSource !== null) {
          await hydrateStatus(next);
        }
      } catch {
        providerRef.current = null;
      }
    };

    const setup = async () => {
      const [unState, unStatus] = await Promise.all([
        listen('plugin://state-changed', () => {
          void refreshProvider();
        }),
        listen<{ plugin_id?: string; slot: string; value: unknown }>(
          'plugin://status',
          (event) => {
            const provider = providerRef.current;
            if (!provider || event.payload.slot !== PLAYBACK_STATUS_SLOT) return;
            if (event.payload.plugin_id && event.payload.plugin_id !== provider) return;
            statusEventTickRef.current += 1;
            usePlaybackStatus.getState().applyValue(event.payload.value);
          },
        ),
      ]);
      if (disposed) {
        unState();
        unStatus();
        return;
      }
      unlisteners.push(unState, unStatus);
      await refreshProvider();
    };

    void setup();
    return () => {
      disposed = true;
      unlisteners.forEach((u) => u());
    };
  }, []);

  useEffect(() => {
    if (!hasAdSource) {
      usePlaybackStatus.getState().clear();
      return;
    }
    const provider = providerRef.current;
    if (!provider) return;
    let disposed = false;
    const startTick = statusEventTickRef.current;
    void invoke<unknown>('plugins_get_status_slot', {
      pluginId: provider,
      slot: PLAYBACK_STATUS_SLOT,
    })
      .then((value) => {
        if (disposed || providerRef.current !== provider) return;
        if (statusEventTickRef.current !== startTick) return;
        if (value !== null && value !== undefined) {
          usePlaybackStatus.getState().applyValue(value);
        }
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [hasAdSource]);

  return null;
}
