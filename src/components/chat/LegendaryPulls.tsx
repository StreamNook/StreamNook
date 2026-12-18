// The Emote Chest share card's parts in chat: the "{name} opened an Emote Chest"
// line built around the sender's name, the pulled emotes in one wrapping row with
// the rarity word under each, and the card's gem in the rarest pull's color.
import type { ReactNode } from 'react';
import { Diamond } from 'phosphor-react';
import { useT } from '../../i18n';
import { inlineEmoteTier } from '../../services/emoteService';
import { useThemeDark } from '../../mobile/chat/overVideo';
import { IMG_DECODING } from '../../utils/platform';
import {
  LEGENDARY_TIER_WORD_KEY,
  NAME_MARK,
  splitAroundMark,
  twitchEmoteImageUrl,
  type LegendaryPull,
  type LegendaryTier,
} from '../../utils/legendaryName';
import { LegendaryTierWord } from './LegendaryName';

export function LegendaryShareLine({ name }: { name: ReactNode }) {
  const t = useT();
  const parts = splitAroundMark(t('chat-legendary-share', { name: NAME_MARK }));
  if (!parts) return <>{name}</>;
  const before = parts[0].trim();
  const after = parts[1].trim();
  return (
    <>
      {before && <span className="font-medium text-textSecondary">{before}</span>}
      {name}
      {after && <span className="font-medium text-textSecondary">{after}</span>}
    </>
  );
}

export function LegendaryShareGlyph({ tier }: { tier?: LegendaryTier }) {
  return (
    <span className="sn-legendary-ink inline-flex" data-tier={tier} aria-hidden="true">
      <Diamond size={20} weight="fill" />
    </span>
  );
}

export function LegendaryPullRow({
  pulls,
  still,
  onOpen,
}: {
  pulls: readonly LegendaryPull[];
  still: boolean;
  onOpen: (pull: LegendaryPull, url: string) => void;
}) {
  const t = useT();
  const dark = useThemeDark();
  const tier = inlineEmoteTier();
  return (
    <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1.5" data-legendary-pulls="">
      {pulls.map((pull, i) => {
        const live = twitchEmoteImageUrl(pull.id, { still: false, dark, tier });
        return (
          <button
            key={`${pull.id}-${i}`}
            type="button"
            onClick={() => onOpen(pull, live)}
            aria-label={`${pull.token}, ${t(LEGENDARY_TIER_WORD_KEY[pull.tier])}`}
            className="inline-flex min-w-0 flex-col items-center gap-0.5 rounded px-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/70"
          >
            <img
              src={twitchEmoteImageUrl(pull.id, { still, dark, tier })}
              alt={pull.token}
              draggable={false}
              decoding={IMG_DECODING}
              referrerPolicy="no-referrer"
              className="w-auto object-contain"
              style={{ height: 'calc(2em * var(--sn-emote-scale, 1))', maxWidth: 'calc(9em * var(--sn-emote-scale, 1))' }}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.src !== live) img.src = live;
              }}
            />
            <LegendaryTierWord tier={pull.tier} className="text-[0.72em] font-bold uppercase tracking-wider leading-none" />
          </button>
        );
      })}
    </div>
  );
}
