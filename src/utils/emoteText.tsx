import { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';

import type { Emote, EmoteSet } from '../services/emoteService';
import type { MessageSegment } from '../services/twitchChat';
import type { ProviderId } from '../types/providers';
import { Tooltip } from '../components/ui/Tooltip';
import { useAppStore } from '../stores/AppStore';
import { listsByPrecedence } from './emotePrecedence';

/** Which emote each word of one text shows, by word. */
export type EmoteWordMap = ReadonlyMap<string, Emote>;

const NO_WORDS: EmoteWordMap = new Map();

// Flatten an EmoteSet into a single name -> emote lookup, a shared name going
// to the emote chat draws for it (listsByPrecedence, first wins). Only for
// platforms Rust does not cut plain text for yet (Kick, YouTube): a Twitch
// text's emotes come from `parse_text_segments`, through `useTextEmotes`.
export function buildEmoteNameMap(emotes: EmoteSet | null | undefined): Map<string, Emote> {
  const map = new Map<string, Emote>();
  if (!emotes) return map;
  for (const list of listsByPrecedence(emotes, { withPlatformEmotes: false })) {
    for (const e of list) if (!map.has(e.name)) map.set(e.name, e);
  }
  return map;
}

/** A plain-text message split into its whitespace-delimited words and the
 *  whitespace between them, each word with the emote its name resolves to.
 *  Strips invisible Twitch duplicate-bypass characters (`\u{E0000}`). */
export function emoteWords(text: string, emoteMap: EmoteWordMap): Array<{ text: string; emote?: Emote }> {
  const cleaned = text.replace(/\u{E0000}/gu, '').trimEnd();
  return cleaned.split(/(\s+)/).map((tok) => {
    const emote = emoteMap.get(tok);
    return emote ? { text: tok, emote } : { text: tok };
  });
}

export type EmoteTextPart =
  | { kind: 'text'; text: string }
  | { kind: 'emotes'; emotes: Emote[] };

/** Group zero-width overlay emotes onto the preceding emote (dropping the
 *  intervening whitespace), matching live chat (`ChatMessage.tsx`, SN-815). */
export function groupEmoteParts(
  tokens: ReadonlyArray<{ text: string; emote?: Emote }>,
): EmoteTextPart[] {
  const out: EmoteTextPart[] = [];
  for (const tok of tokens) {
    if (!tok.text) continue;
    if (tok.emote) {
      if (tok.emote.isZeroWidth) {
        // Look past a single whitespace separator to stack onto the preceding emote.
        const last = out[out.length - 1];
        const prev = out[out.length - 2];
        if (last?.kind === 'emotes') {
          last.emotes.push(tok.emote);
          continue;
        }
        if (last?.kind === 'text' && /^\s+$/.test(last.text) && prev?.kind === 'emotes') {
          out.pop();
          prev.emotes.push(tok.emote);
          continue;
        }
      }
      out.push({ kind: 'emotes', emotes: [tok.emote] });
    } else {
      out.push({ kind: 'text', text: tok.text });
    }
  }
  return out;
}

const providerOfUrl = (url: string): Emote['provider'] => {
  if (url.includes('7tv.app')) return '7tv';
  if (url.includes('betterttv.net')) return 'bttv';
  if (url.includes('frankerfacez.com')) return 'ffz';
  return 'twitch';
};

const setKey = (name: string, id: string) => `${name}\u0000${id}`;
const setIndexCache = new WeakMap<EmoteSet, Map<string, Emote>>();

/** The loaded set's emotes by name and id, so a word Rust resolved draws the
 *  same image the set would (its tier and URL), whichever provider it is from. */
function setIndex(emotes: EmoteSet): Map<string, Emote> {
  let index = setIndexCache.get(emotes);
  if (!index) {
    index = new Map();
    for (const list of [emotes.twitch, emotes['7tv'], emotes.bttv, emotes.ffz, emotes.kick, emotes.youtube]) {
      for (const e of list ?? []) if (!index.has(setKey(e.name, e.id))) index.set(setKey(e.name, e.id), e);
    }
    setIndexCache.set(emotes, index);
  }
  return index;
}

/** The emote per word in Rust's segments for one text, as the loaded set's
 *  emote where it holds the same one (Rust chose which; the set says how it
 *  looks), else as Rust described it. */
export function emoteWordMap(segments: readonly MessageSegment[], emotes: EmoteSet | null | undefined): EmoteWordMap {
  const index = emotes ? setIndex(emotes) : null;
  const map = new Map<string, Emote>();
  for (const seg of segments) {
    if (seg.type !== 'emote' || map.has(seg.content)) continue;
    const id = seg.emote_id ?? seg.content;
    const known = index?.get(setKey(seg.content, id));
    const isUnlisted = Boolean(seg.is_unlisted || known?.isUnlisted);
    const resolved: Emote = known
      ? (seg.is_zero_width && !known.isZeroWidth) || (isUnlisted && !known.isUnlisted)
        ? { ...known, isZeroWidth: known.isZeroWidth || seg.is_zero_width, isUnlisted }
        : known
      : {
          id,
          name: seg.content,
          url: seg.emote_url,
          provider: providerOfUrl(seg.emote_url),
          isZeroWidth: seg.is_zero_width,
          isUnlisted,
        };
    map.set(seg.content, resolved);
  }
  return map;
}

/** Rust's segments for each text as said in a Twitch channel, cut by the same
 *  parser and channel table as a chat row. Null when the ask failed. */
export async function parseTextSegments(
  channel: string,
  texts: string[],
  userId?: string,
): Promise<MessageSegment[][] | null> {
  try {
    return await invoke<MessageSegment[][]>('parse_text_segments', {
      channel,
      texts,
      ...(userId ? { userId } : {}),
    });
  } catch {
    return null;
  }
}

// Answers per loaded set: a set that has not changed reuses them, so a card
// opened again draws its emotes on the first frame.
const answerCache = new WeakMap<EmoteSet, Map<string, EmoteWordMap>>();
const answerKey = (channel: string, userId: string, showPersonal: boolean, text: string) =>
  `${channel}\u0000${userId}\u0000${showPersonal ? '1' : '0'}\u0000${text}`;

export interface TextEmotesTarget {
  provider: ProviderId;
  /** The channel's login (Twitch) or slug. */
  channel: string | null | undefined;
  /** Optional Twitch user id so that chatter's 7TV personal emotes resolve (SN-815). */
  userId?: string | null | undefined;
  /** Mirrors `settings.chat_design.show_personal_emotes` so cache invalidates on toggle. */
  showPersonalEmotes?: boolean;
}

/**
 * The emote words of each of `texts` (plain text with no emote positions: a
 * pinned message, a prediction outcome, a recent message on the profile card)
 * as the channel's chat would show them. Twitch asks Rust, which chooses the
 * emote for a name exactly as it does for a chat row; Kick and YouTube still
 * match names against the loaded set. Returns a lookup by text; a text Rust
 * has not answered yet shows as plain words, and an answer for a set that just
 * changed keeps the previous one until the new one lands.
 */
export function useTextEmotes(
  target: TextEmotesTarget,
  texts: readonly string[],
  emotes: EmoteSet | null | undefined,
): (text: string) => EmoteWordMap {
  const { provider } = target;
  const channel = target.channel?.toLowerCase() ?? '';
  const userId = target.userId?.trim() ?? '';
  const showPersonal = target.showPersonalEmotes !== false;
  const viaRust = provider === 'twitch' && !!channel;
  const nameMap = useMemo(() => (viaRust ? null : buildEmoteNameMap(emotes)), [viaRust, emotes]);

  const scopeKey = `${channel}\u0000${userId}\u0000${showPersonal ? '1' : '0'}`;
  const textsKey = useMemo(() => [...new Set(texts)].filter((t) => t.trim()).join('\u0001'), [texts]);
  const [held, setHeld] = useState<{ scope: string; answers: Map<string, EmoteWordMap> } | null>(null);

  useEffect(() => {
    if (!viaRust || !emotes || !textsKey) return;
    const cached = answerCache.get(emotes) ?? new Map<string, EmoteWordMap>();
    answerCache.set(emotes, cached);
    const missing = textsKey.split('\u0001').filter((t) => !cached.has(answerKey(channel, userId, showPersonal, t)));
    if (missing.length === 0) return;
    let live = true;
    void parseTextSegments(channel, missing, userId || undefined).then((lists) => {
      if (!lists) return;
      missing.forEach((t, i) =>
        cached.set(answerKey(channel, userId, showPersonal, t), emoteWordMap(lists[i] ?? [], emotes)),
      );
      if (!live) return;
      setHeld((prev) => {
        const answers = new Map(prev?.scope === scopeKey ? prev.answers : undefined);
        for (const t of missing) answers.set(t, cached.get(answerKey(channel, userId, showPersonal, t))!);
        return { scope: scopeKey, answers };
      });
    });
    return () => {
      live = false;
    };
  }, [viaRust, channel, userId, showPersonal, scopeKey, emotes, textsKey]);

  return (text: string) => {
    if (nameMap) return nameMap;
    const fresh = emotes ? answerCache.get(emotes)?.get(answerKey(channel, userId, showPersonal, text)) : undefined;
    return fresh ?? (held?.scope === scopeKey ? held.answers.get(text) : undefined) ?? NO_WORDS;
  };
}

interface EmoteTextProps {
  text: string;
  /** This text's emote words, from `useTextEmotes`. */
  emoteMap: EmoteWordMap;
  keyPrefix?: string;
  imgClassName?: string;
}

// Render plain text, swapping whitespace-delimited words that are emotes for
// inline emote images (stacking zero-width overlays onto the preceding emote).
export function EmoteText({
  text,
  emoteMap,
  keyPrefix = 'et',
  imgClassName = 'inline-block align-middle object-contain h-5 max-h-5',
}: EmoteTextProps) {
  const blurUnlisted = useAppStore((s) => s.settings.chat_design?.blur_unlisted_7tv_emotes ?? false);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const parts = groupEmoteParts(emoteWords(text, emoteMap));

  const revealKeys = (keys: string[]) => {
    setRevealed((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
  };

  return (
    <>
      {parts.map((part, i) => {
        if (part.kind === 'text') return <span key={`${keyPrefix}-${i}`}>{part.text}</span>;
        if (part.emotes.length === 1) {
          const emote = part.emotes[0];
          const emoteKey = `${keyPrefix}-${i}-0-${emote.id}`;
          const isBlurred = blurUnlisted && Boolean(emote.isUnlisted) && !revealed.has(emoteKey);
          if (isBlurred) {
            return (
              <Tooltip key={`${keyPrefix}-${i}`} content={`${emote.name} · Unlisted 7TV emote · Click to reveal`}>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label={`Reveal unlisted 7TV emote ${emote.name}`}
                  className="inline-flex items-center justify-center align-middle overflow-hidden rounded ring-1 ring-textPrimary/15 cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    revealKeys([emoteKey]);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      revealKeys([emoteKey]);
                    }
                  }}
                >
                  <img
                    src={emote.url}
                    alt={emote.name}
                    className={imgClassName}
                    style={{ filter: 'blur(6px)', transform: 'scale(1.08)' }}
                    loading="lazy"
                    draggable={false}
                  />
                </span>
              </Tooltip>
            );
          }
          return (
            <Tooltip key={`${keyPrefix}-${i}`} content={emote.name}>
              <img
                src={emote.url}
                alt={emote.name}
                className={imgClassName}
                loading="lazy"
                draggable={false}
              />
            </Tooltip>
          );
        }
        const blurredMemberKeys = part.emotes
          .map((e, j) => {
            const memberKey = `${keyPrefix}-${i}-${j}-${e.id}`;
            return blurUnlisted && Boolean(e.isUnlisted) && !revealed.has(memberKey) ? memberKey : null;
          })
          .filter((k): k is string => k !== null);
        const anyBlurred = blurredMemberKeys.length > 0;
        const tooltipLabel = anyBlurred
          ? `${part.emotes.map((e) => e.name).join(' + ')} · Unlisted 7TV emote · Click to reveal`
          : part.emotes.map((e) => e.name).join(' + ');
        return (
          <Tooltip key={`${keyPrefix}-${i}`} content={tooltipLabel}>
            <span
              role={anyBlurred ? 'button' : undefined}
              tabIndex={anyBlurred ? 0 : undefined}
              aria-label={anyBlurred ? `Reveal unlisted 7TV emotes` : undefined}
              className={
                anyBlurred
                  ? 'inline-grid items-center justify-items-center align-middle overflow-hidden rounded ring-1 ring-textPrimary/15 cursor-pointer'
                  : 'inline-grid items-center justify-items-center align-middle'
              }
              onClick={
                anyBlurred
                  ? (e) => {
                      e.stopPropagation();
                      revealKeys(blurredMemberKeys);
                    }
                  : undefined
              }
              onKeyDown={
                anyBlurred
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        revealKeys(blurredMemberKeys);
                      }
                    }
                  : undefined
              }
            >
              {part.emotes.map((emote, j) => {
                const memberKey = `${keyPrefix}-${i}-${j}-${emote.id}`;
                const memberBlurred = blurUnlisted && Boolean(emote.isUnlisted) && !revealed.has(memberKey);
                return (
                  <img
                    key={memberKey}
                    src={emote.url}
                    alt={emote.name}
                    style={{
                      gridArea: '1 / 1',
                      ...(memberBlurred ? { filter: 'blur(6px)', transform: 'scale(1.08)' } : {}),
                    }}
                    className={imgClassName}
                    loading="lazy"
                    draggable={false}
                  />
                );
              })}
            </span>
          </Tooltip>
        );
      })}
    </>
  );
}
