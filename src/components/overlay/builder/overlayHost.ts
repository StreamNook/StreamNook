// What the overlay builder needs from wherever it runs: the desktop app or streamnook.app/overlays,
// synced one way from here. How requests reach the overlays API (Rust holds the Twitch token on desktop;
// the site uses its session cookie), how channel links resolve, and the live preview feed differ.
// Nothing in the builder imports Tauri; a test keeps it that way.

import { createContext, useContext, type ComponentType } from 'react';
import type { EventCategory, OverlayStyle } from '../overlayConfig';
import type { ImportedOverlayFile } from './profileSync';
import type { ProviderId } from '../../../types/providers';

export interface OverlaySourceRef {
  provider: ProviderId;
  channel: string;
}

export interface LivePreviewNote {
  text: string;
  action?: () => void;
}

export interface OverlayApiResponse {
  ok: boolean;
  status: number;
  json<T>(): T | null;
}

export interface OverlayHost {
  /** The signed-in Twitch account's id, or null. Published overlays belong to
   *  it, so signing in is what publishing (the OBS link) needs; building and
   *  previewing work without it. */
  accountId: string | null;
  /** Start Twitch sign-in. */
  signIn(): void;
  /** A call to the overlays API (`/api/overlays`, `/api/lookup/...`). */
  request(method: 'GET' | 'POST' | 'DELETE', path: string, query?: string, body?: unknown): Promise<OverlayApiResponse>;
  /** The identifier to store for a parsed YouTube identifier (a legacy /c/ or
   *  /user/ link becomes its UC id). Rejects with a line for the add box. */
  resolveYouTubeIdentifier(id: string): Promise<string>;
  /** The Kick slug to store for a name that has two spellings. */
  resolveKickSlug(slug: string): Promise<string>;
  /** A YouTube channel's name for its UC id, or null. */
  youTubeChannelTitle(channelId: string): Promise<string | null>;
  /** A lookup's rejection as a line for the add box. */
  lookupError(err: unknown, platform: string): string;
  /** Save an overlay's settings to a shareable file. Resolves to the saved
   *  file's name, or null when the streamer cancelled. Absent: the builder
   *  hands the file to the browser as a download. */
  exportOverlayFile?(name: string, style: OverlayStyle): Promise<string | null>;
  /** Open a shared overlay file, its settings already checked. Null when the
   *  streamer cancelled. Absent: the builder uses the browser's file picker. */
  importOverlayFile?(): Promise<ImportedOverlayFile | null>;
  /** A short line for the preview stage's corner while Live chat shows, or
   *  null. The site uses it for sources it can't preview signed out; its
   *  action (signing in) makes the line a button. Absent: no line. */
  livePreviewNote?(sources: OverlaySourceRef[]): LivePreviewNote | null;
  /** A chat event category's name in the app's language. Absent: the
   *  builder's English names (the site is English-only). */
  eventCategoryLabel?(category: EventCategory, provider: ProviderId): string;
  /** The live-chat preview feed. `overlayId` is the published overlay being
   *  edited, when there is one (the site's relay feed is keyed by it). */
  LivePreview: ComponentType<{
    sources: OverlaySourceRef[];
    style: OverlayStyle;
    superSample?: number;
    overlayId?: string | null;
  }>;
}

const OverlayHostContext = createContext<OverlayHost | null>(null);

export const OverlayHostProvider = OverlayHostContext.Provider;

export function useOverlayHost(): OverlayHost {
  const host = useContext(OverlayHostContext);
  if (!host) throw new Error('The overlay builder needs an OverlayHostProvider.');
  return host;
}
