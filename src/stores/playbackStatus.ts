import { create } from 'zustand';

export type PlaybackState = 'checking' | 'protected' | 'exposed' | 'off' | 'not-needed' | 'paused';
export type PlaybackVia = 'shared' | 'own' | 'own-server' | 'backup';

export interface PlaybackStreamStatus {
  stream_id: string;
  channel: string;
  state: PlaybackState;
  via?: PlaybackVia | null;
  region?: string | null;
  moment?: string | null;
  reason?: string | null;
  breaks_skipped?: number;
  ad_secs_shown?: number;
  seq?: number;
}

interface PlaybackStatusState {
  byStream: Record<string, PlaybackStreamStatus>;
  applyValue: (value: unknown) => void;
  clear: () => void;
}

const STATES: readonly PlaybackState[] = ['checking', 'protected', 'exposed', 'off', 'not-needed', 'paused'];
const VIAS: readonly PlaybackVia[] = ['shared', 'own', 'own-server', 'backup'];

function word(v: unknown): string {
  return typeof v === 'string' ? v.trim().toLowerCase().replace(/_/g, '-') : '';
}

export function parseStreamStatus(raw: unknown): PlaybackStreamStatus | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const state = STATES.find((s) => s.replace('-', '') === word(r.state).replace(/-/g, ''));
  if (!state || typeof r.stream_id !== 'string' || typeof r.channel !== 'string') return null;
  const via = VIAS.find((s) => s === word(r.via)) ?? null;
  return {
    stream_id: r.stream_id,
    channel: r.channel.toLowerCase(),
    state,
    via,
    region: typeof r.region === 'string' ? r.region : null,
    moment: word(r.moment) || null,
    reason: word(r.reason) || null,
    breaks_skipped: typeof r.breaks_skipped === 'number' ? r.breaks_skipped : 0,
    ad_secs_shown: typeof r.ad_secs_shown === 'number' ? r.ad_secs_shown : 0,
    seq: typeof r.seq === 'number' ? r.seq : 0,
  };
}

export const usePlaybackStatus = create<PlaybackStatusState>((set) => ({
  byStream: {},
  applyValue: (value) => {
    const streams = (value as { streams?: unknown } | null)?.streams;
    if (!Array.isArray(streams)) return;
    const next: Record<string, PlaybackStreamStatus> = {};
    for (const raw of streams) {
      const parsed = parseStreamStatus(raw);
      if (parsed) next[parsed.stream_id] = parsed;
    }
    set({ byStream: next });
  },
  clear: () => set((s) => (Object.keys(s.byStream).length ? { byStream: {} } : s)),
}));

export function liveStatusFor(
  byStream: Record<string, PlaybackStreamStatus>,
  streamId: string,
  channel: string | null | undefined,
): PlaybackStreamStatus | null {
  const entry = byStream[streamId];
  if (!entry || !channel || entry.channel !== channel.toLowerCase()) return null;
  return entry;
}
