// The clip editor's session, as Rust (`services/clip_session.rs`) holds it. This store
// only mirrors it: it keeps the newest envelope by revision (an event and a read can
// arrive in either order) and sends the person's intents. The main window and the
// phone shell listen; other desktop windows never draw the editor.
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { Logger } from '../utils/logger';
import type { ClipTarget } from '../utils/clipTarget';

export interface MadeClipView {
  slug: string;
  url: string;
  editUrl: string;
  title: string;
  channelName: string;
  login: string;
  channelId: string;
  lengthLabel: string;
  renderState: 'rendering' | 'ready' | 'slow' | 'gaveUp';
  playUrl?: string;
}

export interface ClipSessionView {
  id: number;
  phase: 'preparing' | 'editing' | 'making' | 'made' | 'failed';
  channelId: string;
  login: string;
  channelName: string;
  source: 'live' | 'vod';
  previewUrl?: string;
  windowSeconds?: number;
  start?: number;
  end?: number;
  minSeconds: number;
  maxSeconds: number;
  title: string;
  titleSeq: number;
  error?: string;
  restartable: boolean;
  made?: MadeClipView;
}

export interface ClipState {
  rev: number;
  view: ClipSessionView | null;
  finishing: number;
}

/** Every key Rust sends; the golden test compares this with `clipSession.golden.json`. */
export const SESSION_VIEW_KEYS = [
  'id',
  'phase',
  'channelId',
  'login',
  'channelName',
  'source',
  'previewUrl',
  'windowSeconds',
  'start',
  'end',
  'minSeconds',
  'maxSeconds',
  'title',
  'titleSeq',
  'error',
  'restartable',
  'made',
] as const satisfies readonly (keyof ClipSessionView)[];
/** Every key of a made clip Rust sends (the golden's made entry). */
export const MADE_VIEW_KEYS = [
  'slug',
  'url',
  'editUrl',
  'title',
  'channelName',
  'login',
  'channelId',
  'lengthLabel',
  'renderState',
  'playUrl',
] as const satisfies readonly (keyof MadeClipView)[];
type MissingMadeKeys = Exclude<keyof MadeClipView, (typeof MADE_VIEW_KEYS)[number]>;
const noMadeKeyMissing: MissingMadeKeys extends never ? true : false = true;
void noMadeKeyMissing;
type MissingKeys = Exclude<keyof ClipSessionView, (typeof SESSION_VIEW_KEYS)[number]>;
// A key added to the view and not to the list fails the type check here.
const noKeyMissing: MissingKeys extends never ? true : false = true;
void noKeyMissing;

export const CLIP_SESSION_CHANGED = 'clip-session://changed';

interface ClipSessionStore {
  state: ClipState;
}

export const useClipSessionStore = create<ClipSessionStore>(() => ({
  state: { rev: 0, view: null, finishing: 0 },
}));

/** Keeps `next` only when it is newer than what the store holds. */
export function applyClipState(next: ClipState | null | undefined): void {
  if (!next || typeof next.rev !== 'number') return;
  const held = useClipSessionStore.getState().state;
  if (next.rev <= held.rev) return;
  useClipSessionStore.setState({ state: next });
}

let started: Promise<void> | null = null;

async function readNewest(): Promise<void> {
  try {
    applyClipState(await invoke<ClipState>('clip_session_get'));
  } catch (e) {
    Logger.warn('[clip] could not read the clip session', e);
  }
}

/** Listens first, then reads, so nothing in between is missed. Also reads again when the
 *  page comes back (a phone in the background can miss events). Safe to call twice. */
export function initClipSession(): Promise<void> {
  if (started) return started;
  started = (async () => {
    try {
      await getCurrentWebviewWindow().listen<ClipState>(CLIP_SESSION_CHANGED, (e) => applyClipState(e.payload));
    } catch (e) {
      Logger.warn('[clip] could not listen for the clip session', e);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void readNewest();
      });
    }
    await readNewest();
  })();
  return started;
}

/** Reads the newest state again (a phone leaving PiP). */
export function refreshClipSession(): void {
  void readNewest();
}

function words(e: unknown): string {
  return String(e).replace(/^Error:\s*/, '') || "Twitch couldn't make the clip. Try again.";
}

/** Opens the editor for a target. Resolves to Rust's words when it refuses, else null. */
export async function openClip(target: ClipTarget): Promise<string | null> {
  try {
    applyClipState(
      await invoke<ClipState>('clip_open', {
        channelId: target.channelId ?? null,
        login: target.login,
        name: target.name ?? null,
        title: target.title ?? null,
        vodId: target.vodId ?? null,
        vodOffset: target.vodOffset != null && Number.isFinite(target.vodOffset) ? target.vodOffset : null,
      }),
    );
    return null;
  } catch (e) {
    return words(e);
  }
}

// Drafts and the finish go to Rust one after another, never overtaking each other.
let chain: Promise<unknown> = Promise.resolve();
const seqs = new Map<number, number>();
// A reloaded page numbers its drafts above anything the page before it sent, so Rust never
// drops them as old.
const PAGE_BASE = Date.now();

function queued<T>(job: () => Promise<T>): Promise<T> {
  const next = chain.then(job, job);
  chain = next.catch(() => undefined);
  return next;
}

/** The person's selection (at a drag's end) or title (once typing settles). Resolves to
 *  the revision of Rust's answer, so a shell keeps its own copy until it holds that one. */
export function sendClipDraft(
  id: number,
  draft: { start?: number; end?: number; title?: string },
): Promise<number> {
  const seq = (seqs.get(id) ?? PAGE_BASE) + 1;
  seqs.set(id, seq);
  const both = draft.start != null && draft.end != null && Number.isFinite(draft.start) && Number.isFinite(draft.end);
  return queued(async () => {
    try {
      const next = await invoke<ClipState>('clip_draft', {
        id,
        seq,
        start: both ? draft.start : null,
        end: both ? draft.end : null,
        title: draft.title ?? null,
      });
      applyClipState(next);
      return next.rev;
    } catch (e) {
      Logger.warn('[clip] draft not sent', e);
      return 0;
    }
  });
}

/** Create clip. Resolves to Rust's words when the editor was already gone, else null. */
export function finishClip(id: number, start: number, length: number, title: string): Promise<string | null> {
  return queued(async () => {
    try {
      applyClipState(
        await invoke<ClipState>('clip_finish', {
          id,
          start: Number.isFinite(start) ? start : null,
          length: Number.isFinite(length) ? length : null,
          title,
        }),
      );
      return null;
    } catch (e) {
      return words(e);
    }
  });
}

/** Closes the editor; a clip being made still gets made. */
export function closeClip(id: number): void {
  seqs.delete(id);
  void queued(async () => {
    try {
      applyClipState(await invoke<ClipState>('clip_close', { id }));
    } catch (e) {
      Logger.warn('[clip] close not sent', e);
    }
  });
}
