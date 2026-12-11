import { create } from 'zustand';
import type { Emote } from '../services/emoteService';
import type { MessageSegment } from '../services/twitchChat';

/**
 * Custom emotes learned from the messages of a provider channel. YouTube has no
 * channel emote-set endpoint, so the set is learned by watching chat and the
 * picker fills in as a channel uses its emotes.
 */

/** Per channel, so a big channel can't push a small one out of the picker. */
const MAX_PER_CHANNEL = 400;

interface ProviderEmoteState {
  /** `provider:channel` -> emote name -> emote. A Map keeps insertion order and
   *  makes de-duplication by name free; the same emote arrives on every message
   *  that uses it. */
  byChannel: Record<string, Map<string, Emote>>;
  harvest: (channelKey: string, segments: MessageSegment[]) => void;
  /** Seeded entries win over harvested ones, since they carry the canonical shortcut. */
  seed: (channelKey: string, emotes: Emote[]) => void;
  emotesFor: (channelKey: string) => Emote[];
  clear: (channelKey: string) => void;
}

export const useProviderEmoteStore = create<ProviderEmoteState>((set, get) => ({
  byChannel: {},

  harvest: (channelKey, segments) => {
    // Cheap pre-check: the overwhelming majority of messages carry no emote at
    // all, and this runs on every single one.
    let fresh: Emote[] | null = null;
    const existing = get().byChannel[channelKey];
    for (const seg of segments) {
      if (seg.type !== 'emote' || !seg.emote_url) continue;
      const name = seg.content;
      if (!name || existing?.has(name)) continue;
      (fresh ??= []).push({
        id: seg.emote_id || name,
        name,
        url: seg.emote_url,
        // Typed as a Twitch-family provider upstream; YouTube emoji have no
        // third-party provider, and the picker only needs the url and name.
        provider: 'youtube' as unknown as Emote['provider'],
        isZeroWidth: seg.is_zero_width,
        isUnlisted: seg.is_unlisted,
      });
    }
    if (!fresh) return;

    set((s) => {
      const next = new Map(s.byChannel[channelKey] ?? []);
      for (const e of fresh) {
        if (next.size >= MAX_PER_CHANNEL) break;
        next.set(e.name, e);
      }
      return { byChannel: { ...s.byChannel, [channelKey]: next } };
    });
  },

  seed: (channelKey, emotes) => {
    if (!emotes.length) return;
    set((s) => {
      // Seeded first so the authoritative entry wins, then anything harvested
      // that the set didn't include is appended rather than dropped.
      const next = new Map<string, Emote>();
      for (const e of emotes) next.set(e.name, e);
      for (const [name, e] of s.byChannel[channelKey] ?? []) {
        if (!next.has(name) && next.size < MAX_PER_CHANNEL) next.set(name, e);
      }
      return { byChannel: { ...s.byChannel, [channelKey]: next } };
    });
  },

  emotesFor: (channelKey) => {
    const map = get().byChannel[channelKey];
    return map ? Array.from(map.values()) : [];
  },

  clear: (channelKey) => {
    set((s) => {
      if (!s.byChannel[channelKey]) return s;
      const next = { ...s.byChannel };
      delete next[channelKey];
      return { byChannel: next };
    });
  },
}));
