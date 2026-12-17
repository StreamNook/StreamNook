// Lightweight quick-add modal shown when a 7TV emote is left-clicked in chat.
// Standalone: it does not open the full 7TV Emotes overlay. Without a 7TV
// connection it shows a Connect button that opens the 7TV login.
import { useCallback, useEffect, useState } from 'react';
import { useEmoteCardStore } from '../stores/emoteCardStore';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useAppStore } from '../stores/AppStore';
import { t as translate } from '../i18n';
import EmoteDetail from './emotesets/EmoteDetail';
import { getEditableChannels, invalidateEditableChannels, type EditableChannel } from '../services/seventvEditorService';

export default function EmoteSpotlight() {
  // Tell chat this window has the 7TV spotlight; windows without it open the
  // plain emote card for 7TV emotes instead of doing nothing.
  useEffect(() => {
    useEmoteCardStore.getState().setSeventvSpotlight(true);
    return () => useEmoteCardStore.getState().setSeventvSpotlight(false);
  }, []);
  const spotlight = useAppStore((s) => s.emoteSpotlight);
  const setSpotlight = useAppStore((s) => s.setEmoteSpotlight);
  const addToast = useAppStore((s) => s.addToast);

  const [channels, setChannels] = useState<EditableChannel[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const status = (await invoke('get_seventv_auth_status')) as { is_authenticated: boolean };
      if (!status?.is_authenticated) {
        setChannels([]);
        return;
      }
      const list = await getEditableChannels(undefined, true);
      setChannels(list.filter((c) => c.inviteState === 'ACCEPTED' && c.perms.manageEmotes));
    } catch {
      setChannels([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!spotlight) return;
    setChannels([]);
    load();
  }, [spotlight, load]);

  useEffect(() => {
    if (!spotlight) return;
    let un: (() => void) | undefined;
    let disposed = false;
    listen('seventv-connected', () => {
      invalidateEditableChannels();
      load();
    }).then((u) => {
      if (disposed) {
        u();
        return;
      }
      un = u;
    });
    return () => {
      disposed = true;
      un?.();
    };
  }, [spotlight, load]);

  const connect = useCallback(async () => {
    try {
      await invoke('open_seventv_login_window');
    } catch (e) {
      addToast(e instanceof Error ? e.message : translate('emote-spotlight-login-failed'), 'error');
    }
  }, [addToast]);

  if (!spotlight) return null;

  return (
    <EmoteDetail
      key={spotlight.id}
      ctx={{ emoteId: spotlight.id, defaultName: spotlight.name }}
      canManage
      channels={channels}
      channelsLoading={loading}
      onConnect={connect}
      onClose={() => setSpotlight(null)}
    />
  );
}
