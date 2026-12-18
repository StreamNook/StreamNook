// Settings > Stream Overlay: the shared overlay builder (components/overlay/builder, also run by streamnook.app/overlays).
// Rust makes the overlays API calls with its own copy of the Twitch token (streamnook_api_request in
// src-tauri/src/commands/streamnook_api.rs), so the page never holds it; channel lookups go through Rust;
// the live preview reads the app's own chat pipeline.

import { useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { LiveOverlayFeed } from '../overlay/LiveOverlayFeed';
import { OverlayBuilder } from '../overlay/builder/OverlayBuilder';
import { OverlayHostProvider, type OverlayApiResponse, type OverlayHost } from '../overlay/builder/overlayHost';
import type { ImportedOverlayFile } from '../overlay/builder/profileSync';
import { lookupError, resolveKickSlug, resolveYouTubeIdentifier, youTubeChannelTitle } from '../../services/channelLookup';
import { useT } from '../../i18n';
import { eventCategoryLabel } from './eventCategoryLabel';

interface ApiResult {
  status: number;
  ok: boolean;
  body: string;
}

async function request(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  query?: string,
  body?: unknown,
): Promise<OverlayApiResponse> {
  let r: ApiResult;
  try {
    r = await invoke<ApiResult>('streamnook_api_request', { method, path, query, body });
  } catch (e) {
    // Rust refuses before the network when there is no Twitch session.
    if (String(e).startsWith('no_token')) throw new Error('Sign in to Twitch in StreamNook to publish an overlay.');
    throw e;
  }
  return {
    ok: r.ok,
    status: r.status,
    json<T>(): T | null {
      try {
        return JSON.parse(r.body) as T;
      } catch {
        return null;
      }
    },
  };
}

const OverlaySettings = () => {
  const accountId = useAppStore((s) => s.currentUser?.user_id ?? null);
  const loginToTwitch = useAppStore((s) => s.loginToTwitch);
  const t = useT();
  const host = useMemo<OverlayHost>(
    () => ({
      accountId,
      signIn: () => void loginToTwitch(),
      request,
      resolveYouTubeIdentifier,
      resolveKickSlug,
      youTubeChannelTitle,
      lookupError: (err, platform) => lookupError(err, platform, t),
      // Rust shows the file dialogs and checks every field of an opened file.
      exportOverlayFile: (name, style) => invoke<string | null>('export_overlay_file', { name, style }),
      importOverlayFile: () => invoke<ImportedOverlayFile | null>('import_overlay_file'),
      LivePreview: LiveOverlayFeed,
      eventCategoryLabel: (category, provider) => eventCategoryLabel(t, category, provider),
    }),
    [accountId, loginToTwitch, t],
  );
  return (
    <OverlayHostProvider value={host}>
      {/* The Stream Overlay tab fills nearly the window, so it has room to
          show one section at a time beside the preview. */}
      <OverlayBuilder sectionTabs />
    </OverlayHostProvider>
  );
};

export default OverlaySettings;
