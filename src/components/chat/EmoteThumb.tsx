import React, { useState } from 'react';
import { vendorEmojiUrl } from '../../services/emojiService';
import { inlineEmoteTier, sevenTvTierUrl } from '../../services/emoteService';
import { useAppStore } from '../../stores/AppStore';
import type { EmoteTabCandidate } from '../../utils/chatInputWord';

type ThumbEmote = Pick<NonNullable<EmoteTabCandidate['emote']>, 'id' | 'name' | 'url' | 'localUrl' | 'provider'> & {
  insertText?: string;
};

function toggleFe0fPng(url: string): string | null {
  if (url.endsWith('-fe0f.png')) return `${url.slice(0, -'-fe0f.png'.length)}.png`;
  if (url.endsWith('.png')) return `${url.slice(0, -'.png'.length)}-fe0f.png`;
  return null;
}

const EmojiThumb: React.FC<{ name: string; url: string; insertText: string; size: number }> = ({
  name,
  url,
  insertText,
  size,
}) => {
  const emojiStyle = useAppStore((s) => s.settings.chat_design?.emoji_style ?? 'apple');
  const primarySrc = emojiStyle === 'system' ? '' : (vendorEmojiUrl(insertText, emojiStyle) ?? url);
  const [fb, setFb] = useState<{ src: string; step: 'primary' | 'alt' | 'glyph' }>({
    src: primarySrc,
    step: 'primary',
  });
  const step = fb.src === primarySrc ? fb.step : 'primary';

  if (emojiStyle === 'system' || step === 'glyph') {
    return (
      <span
        role="img"
        aria-label={name}
        style={{ fontSize: Math.round(size * 0.85), lineHeight: 1 }}
        className="select-none leading-none"
      >
        {insertText}
      </span>
    );
  }

  const altSrc = toggleFe0fPng(primarySrc);
  const imgSrc = step === 'alt' && altSrc ? altSrc : primarySrc;

  return (
    <img
      src={imgSrc}
      alt={name}
      loading="lazy"
      draggable={false}
      style={{ maxHeight: size, maxWidth: size }}
      className="object-contain"
      onError={() =>
        setFb({
          src: primarySrc,
          step: step === 'primary' && altSrc ? 'alt' : 'glyph',
        })
      }
    />
  );
};

/**
 * One emote image for the composer's completions. Disk first (`localUrl` is the
 * cached file at the per-DPI tier), CDN at that tier on a miss; a stale disk
 * file or a missing 7TV size walks the avif then webp ladder so the thumb is
 * never blank.
 */
const EmoteThumb: React.FC<{ emote: ThumbEmote; size: number }> = ({ emote, size }) => {
  if (emote.provider === 'emoji' && emote.insertText) {
    return <EmojiThumb name={emote.name} url={emote.url} insertText={emote.insertText} size={size} />;
  }
  const tier = inlineEmoteTier();
  const src = emote.provider === '7tv'
    ? (emote.localUrl || sevenTvTierUrl(emote.id, tier))
    : (emote.localUrl || emote.url);
  return (
    <img
      src={src}
      alt={emote.name}
      loading="lazy"
      draggable={false}
      style={{ maxHeight: size, maxWidth: size }}
      className="object-contain"
      onError={(e) => {
        const t = e.currentTarget;
        if (emote.provider === '7tv') {
          const ladder = [`${tier}.avif`, '2x.avif', '1x.avif', '2x.webp', '1x.webp']
            .map((s) => `https://cdn.7tv.app/emote/${emote.id}/${s}`);
          let step = Number(t.dataset.fb || '0');
          while (step < ladder.length && ladder[step] === t.src) step++;
          if (step < ladder.length) {
            t.dataset.fb = String(step + 1);
            t.src = ladder[step];
          }
          return;
        }
        if (emote.localUrl && t.src !== emote.url) t.src = emote.url;
      }}
    />
  );
};

export default EmoteThumb;
