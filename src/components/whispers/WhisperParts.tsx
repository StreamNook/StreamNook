// A whisper's words as Rust filed them: text, and Twitch emotes (with 7TV,
// BTTV and FFZ globals added at read time) as small pictures. No parts means
// the plain text says everything.
import { useState, type ReactNode } from 'react';
import { useAppStore } from '../../stores/AppStore';
import type { MentionPart } from '../../types';
import { Tooltip } from '../ui/Tooltip';

const EMOTE_CLASS = 'mx-px inline-block h-[1.35em] w-auto align-middle';

export interface WhisperPartsProps {
  parts: MentionPart[];
  text: string;
  emoteClass?: string;
  /** Turns plain words into nodes (links), when the surface wants that. */
  linkify?: (text: string, keyBase: string) => ReactNode;
}

export function WhisperParts({ parts, text, emoteClass = EMOTE_CLASS, linkify }: WhisperPartsProps) {
  const blurUnlisted = useAppStore((s) => s.settings.chat_design?.blur_unlisted_7tv_emotes ?? false);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  if (!parts || parts.length === 0) return <>{linkify ? linkify(text, 't') : text}</>;
  const reveal = (key: string) => {
    setRevealed((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };
  return (
    <>
      {parts.map((part, i) => {
        if (part.type === 'emote') {
          const revealKey = `${i}-${part.name}-${part.url}`;
          const isBlurred = blurUnlisted && Boolean(part.is_unlisted) && !revealed.has(revealKey);
          if (isBlurred) {
            return (
              <Tooltip key={i} content={`${part.name} · Unlisted 7TV emote · Click to reveal`} side="top" describe>
                <span
                  role="button"
                  tabIndex={0}
                  data-unlisted-blurred="true"
                  aria-label={`Reveal unlisted 7TV emote ${part.name}`}
                  className="mx-px inline-flex items-center justify-center overflow-hidden rounded ring-1 ring-textPrimary/15 align-middle cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    reveal(revealKey);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      reveal(revealKey);
                    }
                  }}
                >
                  <img
                    src={part.url}
                    alt={part.name}
                    draggable={false}
                    className={emoteClass}
                    style={{ filter: 'blur(5px)', transform: 'scale(1.08)' }}
                  />
                </span>
              </Tooltip>
            );
          }
          return (
            <Tooltip key={i} content={part.name} side="top" describe>
              <img src={part.url} alt={part.name} draggable={false} className={emoteClass} />
            </Tooltip>
          );
        }
        return <span key={i}>{linkify ? linkify(part.text, `t${i}`) : part.text}</span>;
      })}
    </>
  );
}
