import type { TranslateFn } from '../i18n';

// Sample chat lines and live 7TV global emotes for the cosmetics preview's mock message.
// Kept light and impersonal; lines run long on purpose so the preview wraps to about two lines.
export const PREVIEW_MESSAGE_KEYS: readonly string[] = [
  'preview-chat-msg-0',
  'preview-chat-msg-1',
  'preview-chat-msg-2',
  'preview-chat-msg-3',
  'preview-chat-msg-4',
  'preview-chat-msg-5',
  'preview-chat-msg-6',
  'preview-chat-msg-7',
  'preview-chat-msg-8',
  'preview-chat-msg-9',
];

export interface PreviewEmote {
  id: string;
  name: string;
}

let cached: PreviewEmote[] | null = null;
let inflight: Promise<PreviewEmote[]> | null = null;

// Real, current emotes instead of hardcoded ids that go stale.
export const getPreviewEmotes = async (): Promise<PreviewEmote[]> => {
  if (cached) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch('https://7tv.io/v3/emote-sets/global');
      const data = await res.json();
      const emotes: PreviewEmote[] = (data?.emotes ?? [])
        .filter((e: { id?: string; name?: string }) => e?.id && e?.name)
        .map((e: { id: string; name: string }) => ({ id: e.id, name: e.name }));
      cached = emotes;
      return emotes;
    } catch {
      cached = [];
      return cached;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
};

export const previewEmoteUrl = (id: string) => `https://cdn.7tv.app/emote/${id}/1x.webp`;

export type PreviewToken =
  | { kind: 'text'; value: string }
  | { kind: 'emote'; emote: PreviewEmote };

/** Splits a user-typed preview line into plain text runs and matching 7TV
 *  global emotes (exact word match, case-sensitive like real chat). */
export const tokenizePreviewText = (
  raw: string,
  emotes: readonly PreviewEmote[],
): PreviewToken[] => {
  if (!raw) return [];
  const byName = new Map<string, PreviewEmote>();
  for (const e of emotes) {
    if (!byName.has(e.name)) byName.set(e.name, e);
  }
  const tokens: PreviewToken[] = [];
  const parts = raw.split(/(\s+)/);
  let buf = '';
  for (const part of parts) {
    const emote = byName.get(part);
    if (emote) {
      if (buf) {
        tokens.push({ kind: 'text', value: buf });
        buf = '';
      }
      tokens.push({ kind: 'emote', emote });
    } else {
      buf += part;
    }
  }
  if (buf) tokens.push({ kind: 'text', value: buf });
  return tokens;
};

export const rollPreviewChat = (
  emotes: PreviewEmote[],
  t: TranslateFn,
): { text: string; emotes: PreviewEmote[] } => {
  const key = PREVIEW_MESSAGE_KEYS[Math.floor(Math.random() * PREVIEW_MESSAGE_KEYS.length)];
  const text = t(key);
  const picked: PreviewEmote[] = [];
  if (emotes.length) {
    const count = Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      picked.push(emotes[Math.floor(Math.random() * emotes.length)]);
    }
  }
  return { text, emotes: picked };
};
