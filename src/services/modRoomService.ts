// Mod-room WebSocket client: trades the scoped Twitch token (held in Rust) for a
// short-lived room token, opens the room socket, and re-mints + reconnects before
// the token expires (its TTL is the server's revocation window) or on a 4001 close.
// A denial on (re)mint surfaces through `onDenied`.

import { invoke } from '@tauri-apps/api/core';

const WS_BASE = 'wss://modroom.streamnook.app/room';
const HTTP_BASE = 'https://modroom.streamnook.app';

const REFRESH_LEAD_MS = 60_000;
const RECONNECT_BACKOFF_MS = [1_000, 2_000, 5_000, 10_000, 30_000];
const MAX_MINT_RETRIES = 6;
const PING_INTERVAL_MS = 30_000;
// The room auto-answers `ping` with `pong`, so silence this long means a
// half-open socket: alive locally, delivering nothing, never fires onclose.
const LIVENESS_TIMEOUT_MS = 90_000;

export type ModRoomRole = 'broadcaster' | 'moderator';

export interface ModRoomChat {
  id: string;
  ts: number;
  userId: string;
  login: string;
  role: ModRoomRole;
  body: string;
  attachment?: string;
  /** Unix ms. */
  editedAt?: number;
}

export interface ModRoomMember {
  userId: string;
  login: string;
  role: ModRoomRole;
  active?: boolean;
}

/** Why a (re)connect was refused. `needs_connect` means the scoped consent is
 *  missing or unrefreshable; the others map to the gate's verdicts. */
export type ModRoomDenial = 'needs_connect' | 'not_moderator' | 'not_entitled' | 'error';

export interface ModRoomHandlers {
  onState?: (state: ModRoomState) => void;
  /** The per-channel room key (base64), delivered with each (re)mint. */
  onKey?: (roomKeyB64: string) => void;
  onIdentity?: (identity: { userId: string; login: string }) => void;
  /** The new ciphertext body and edited timestamp. */
  onEdit?: (id: string, body: string, editedAt: number) => void;
  onHistory?: (messages: ModRoomChat[]) => void;
  onChat?: (message: ModRoomChat) => void;
  onTyping?: (member: { userId: string; login: string }) => void;
  onPresence?: (members: ModRoomMember[]) => void;
  onDenied?: (reason: ModRoomDenial) => void;
}

export type ModRoomState = 'connecting' | 'connected' | 'reconnecting' | 'closed';

interface RoomTokenResp {
  token: string;
  role: ModRoomRole;
  channel_id: string;
  expires_at: number;
  ttl: number;
  room_key: string;
  user_id: string;
  login: string;
}

export interface ModRoomController {
  send: (body: string, attachment?: string) => void;
  /** Only the author's own message. */
  edit: (id: string, body: string) => void;
  sendTyping: () => void;
  sendFocus: (active: boolean) => void;
  upload: (body: BodyInit, contentType: string) => Promise<string>;
  close: () => void;
}

export function connectModRoom(channelId: string, handlers: ModRoomHandlers): ModRoomController {
  let ws: WebSocket | null = null;
  let closed = false;
  let backoffIndex = 0;
  let mintFailures = 0;
  let currentToken = '';
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let lastInboundAt = 0;
  // Every socket ever opened and not yet closed. A re-mint opens its replacement
  // BEFORE the old socket goes away (seamless handoff), so without this registry
  // superseded sockets linger server-side and every broadcast is delivered twice.
  const liveSockets = new Set<WebSocket>();

  const setState = (s: ModRoomState) => handlers.onState?.(s);

  const stopPinging = () => {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  };

  const startPinging = (socket: WebSocket) => {
    stopPinging();
    lastInboundAt = Date.now();
    pingTimer = setInterval(() => {
      if (socket.readyState !== WebSocket.OPEN) return;
      if (Date.now() - lastInboundAt > LIVENESS_TIMEOUT_MS) {
        try {
          socket.close();
        } catch {
          // already going away
        }
        return;
      }
      try {
        socket.send('ping');
      } catch {
        // the liveness check recycles on the next tick
      }
    }, PING_INTERVAL_MS);
  };

  const clearTimers = () => {
    if (refreshTimer) {
      clearTimeout(refreshTimer);
      refreshTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    stopPinging();
  };

  const scheduleReconnect = () => {
    if (closed) return;
    const delay = RECONNECT_BACKOFF_MS[Math.min(backoffIndex, RECONNECT_BACKOFF_MS.length - 1)];
    backoffIndex += 1;
    setState('reconnecting');
    reconnectTimer = setTimeout(open, delay);
  };

  const open = async () => {
    if (closed) return;
    clearTimers();
    setState(ws ? 'reconnecting' : 'connecting');

    let resp: RoomTokenResp;
    try {
      resp = await invoke<RoomTokenResp>('modroom_get_room_token', { channelId });
    } catch (e) {
      const reason = String(e);
      if (reason === 'needs_connect' || reason === 'not_moderator' || reason === 'not_entitled') {
        handlers.onDenied?.(reason as ModRoomDenial);
        setState('closed');
        return;
      }
      // A dead scoped credential can never succeed on retry; the consent CTA is
      // the correct next step.
      if (reason === 'invalid_token' || reason === 'missing_scope' || reason === 'wrong_client') {
        handlers.onDenied?.('needs_connect');
        setState('closed');
        return;
      }
      // Transient (network down, twitch_unavailable, entitlement_unavailable...).
      if (!closed && mintFailures < MAX_MINT_RETRIES) {
        mintFailures += 1;
        scheduleReconnect();
        return;
      }
      handlers.onDenied?.('error');
      setState('closed');
      return;
    }
    if (closed) return;
    mintFailures = 0;

    currentToken = resp.token;
    if (resp.room_key) handlers.onKey?.(resp.room_key);
    if (resp.user_id) handlers.onIdentity?.({ userId: resp.user_id, login: resp.login ?? '' });
    const socket = new WebSocket(`${WS_BASE}?channel=${encodeURIComponent(channelId)}&token=${encodeURIComponent(resp.token)}`);
    liveSockets.add(socket);
    ws = socket;

    socket.onopen = () => {
      if (closed) {
        socket.close();
        return;
      }
      backoffIndex = 0;
      setState('connected');
      startPinging(socket);
      // The replacement is live: close every superseded socket. Their close
      // handlers are inert (not current), so this cannot trigger recovery.
      for (const s of liveSockets) {
        if (s !== socket) {
          try {
            s.close();
          } catch {
            // already gone
          }
        }
      }
      const lead = Math.max(5_000, resp.ttl * 1000 - REFRESH_LEAD_MS);
      refreshTimer = setTimeout(open, lead);
    };

    socket.onmessage = (ev) => {
      lastInboundAt = Date.now();
      const raw = ev.data as string;
      if (raw === 'pong') return;

      let data: { t?: string; messages?: ModRoomChat[]; members?: ModRoomMember[] } & Partial<ModRoomChat> & {
        userId?: string;
        login?: string;
      };
      try {
        data = JSON.parse(raw);
      } catch {
        return;
      }
      switch (data.t) {
        case 'history':
          handlers.onHistory?.(data.messages ?? []);
          break;
        case 'chat':
          if (data.id) handlers.onChat?.(data as ModRoomChat);
          break;
        case 'edit':
          if (data.id && data.body) handlers.onEdit?.(data.id, data.body, data.editedAt ?? 0);
          break;
        case 'typing':
          if (data.userId) handlers.onTyping?.({ userId: data.userId, login: data.login ?? '' });
          break;
        case 'presence':
          handlers.onPresence?.(data.members ?? []);
          break;
      }
    };

    socket.onclose = (ev) => {
      liveSockets.delete(socket);
      const isCurrent = ws === socket;
      if (isCurrent) {
        ws = null;
        stopPinging();
      }
      // A superseded socket must never drive recovery: its expiry close (4001)
      // would spawn a redundant connect loop beside the healthy socket, and it
      // must not touch the current socket's ping timer either.
      if (closed || !isCurrent) return;
      // 4001: the server closed because the room token expired. Re-minting is also
      // where a now-demoted user gets denied instead of let back in.
      if (ev.code === 4001) {
        void open();
      } else {
        scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // The close handler drives recovery.
    };
  };

  void open();

  return {
    send: (body: string, attachment?: string) => {
      const text = body.trim();
      if ((text || attachment) && ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ t: 'chat', body: text, attachment }));
      }
    },
    edit: (id: string, body: string) => {
      if (id && body && ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ t: 'edit', id, body }));
      }
    },
    upload: async (body: BodyInit, contentType: string): Promise<string> => {
      if (!currentToken) throw new Error('needs_connect');
      const res = await fetch(
        `${HTTP_BASE}/upload?channel=${encodeURIComponent(channelId)}&token=${encodeURIComponent(currentToken)}`,
        { method: 'POST', headers: { 'Content-Type': contentType }, body },
      );
      if (!res.ok) {
        const e = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(e.error || 'upload_failed');
      }
      const data = (await res.json()) as { url: string };
      return data.url;
    },
    sendTyping: () => {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'typing' }));
    },
    sendFocus: (active: boolean) => {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'focus', v: active }));
    },
    close: () => {
      closed = true;
      clearTimers();
      for (const s of liveSockets) {
        try {
          s.close();
        } catch {
          // already gone
        }
      }
      liveSockets.clear();
      ws = null;
      setState('closed');
    },
  };
}

// Per-channel "this account moderates here" cache, so the mod-room toggle can
// appear instantly on revisit instead of waiting for the slow USERSTATE badge.
// Safe to be optimistic: the gate still verifies mod status server-side.
const MOD_CACHE_KEY = 'modroom_moderated_v1';
function loadModSet(): Record<string, true> {
  try {
    return JSON.parse(localStorage.getItem(MOD_CACHE_KEY) || '{}');
  } catch {
    return {};
  }
}
export function isCachedModerator(channelId?: string | null): boolean {
  return !!channelId && loadModSet()[channelId] === true;
}
export function clearModeratedCache(): void {
  try {
    localStorage.removeItem(MOD_CACHE_KEY);
  } catch {
    // storage unavailable; nothing to clear
  }
}
export function setCachedModerator(channelId: string | null | undefined, isMod: boolean): void {
  if (!channelId) return;
  const set = loadModSet();
  if (isMod === (set[channelId] === true)) return;
  if (isMod) set[channelId] = true;
  else delete set[channelId];
  try {
    localStorage.setItem(MOD_CACHE_KEY, JSON.stringify(set));
  } catch {
    // storage unavailable; the toggle just falls back to USERSTATE timing
  }
}

type ModeratedListener = (ids: string[]) => void;
const moderatedListeners = new Set<ModeratedListener>();
export function subscribeModeratedChannels(fn: ModeratedListener): () => void {
  moderatedListeners.add(fn);
  return () => {
    moderatedListeners.delete(fn);
  };
}

// Returns [] when not connected (the caller falls back to per-channel detection).
let moderatedPromise: Promise<string[]> | null = null;
export function loadModeratedChannelIds(force = false): Promise<string[]> {
  if (!moderatedPromise || force) {
    moderatedPromise = invoke<string[]>('modroom_list_moderated')
      .then((ids) => {
        // A resolved list is complete (Rust errors instead of returning a
        // partial one), so it replaces the cache: a channel we were demoted in,
        // or one flagged while a channel switch was still in flight, stops
        // offering the toggle. Our own channel is not in it (a broadcaster is
        // not their own moderator); its USERSTATE badge re-adds it on visit.
        try {
          localStorage.setItem(
            MOD_CACHE_KEY,
            JSON.stringify(Object.fromEntries(ids.map((id) => [id, true]))),
          );
        } catch {
          // storage unavailable; the toggle just falls back to USERSTATE timing
        }
        moderatedListeners.forEach((fn) => fn(ids));
        return ids;
      })
      .catch(() => []);
  }
  return moderatedPromise;
}

/** Resolves to the connected login. The moderated list is force-refreshed on
 *  success because the pre-consent fetch came back empty and was memoized. */
export async function connectModRoomConsent(): Promise<string | null> {
  const res = await invoke<{ connected: boolean; login: string | null }>('modroom_connect');
  if (res.connected) {
    void loadModeratedChannelIds(true);
  }
  return res.connected ? res.login : null;
}
