import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { GalleryHorizontal } from 'lucide-react';
import EmoteThumb from './EmoteThumb';
import EmoteProviderLogo, { type EmoteProviderId } from './EmoteProviderLogo';
import type { EmoteMatchRow } from '../../services/emoteMatch';
import { emoteOptionId } from '../../utils/chatInputWord';
import { GLAZE_PILL } from '../ui/glazeButtons';
import { Tooltip } from '../ui/Tooltip';
import { LegendaryTierWord } from './LegendaryName';
import { splitLegendaryName } from '../../utils/legendaryName';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

interface EmoteSearchListProps {
  /** Listbox id; the textarea points at it with aria-controls. */
  id: string;
  /** What was typed; empty while browsing. */
  query: string;
  rows: EmoteMatchRow[];
  /** Matches in all; more than `rows.length` means the list is capped. */
  total: number;
  ready: boolean;
  selectedIndex: number;
  onSelect: (row: EmoteMatchRow) => void;
  onSelectedIndexChange: (index: number) => void;
  /** Make Tab open the carousel instead, from right here. Absent on a list
   *  opened with ":", which Tab's setting does not govern. */
  onSwitchToCarousel?: () => void;
}

// Browse headings that are a provider get its logo beside the title.
const GROUP_PROVIDER: Record<string, EmoteProviderId> = {
  Twitch: 'twitch',
  '7TV': '7tv',
  BTTV: 'bttv',
  FFZ: 'ffz',
  Kick: 'kick',
  YouTube: 'youtube',
  Emoji: 'emoji',
};

const KEY_CAP = { enter: 'Enter', escape: 'Esc', arrows: '↑↓' } as const;

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="px-1 py-px rounded border border-white/10 bg-white/[0.06] font-sans text-[9px] leading-none text-white/60">
    {children}
  </kbd>
);

function picked(text: string, start: number, matchAt: number | undefined, matchLen: number | undefined): React.ReactNode {
  if (matchAt === undefined || !matchLen) return text;
  const from = Math.max(matchAt - start, 0);
  const to = Math.min(matchAt + matchLen - start, text.length);
  if (from >= to) return text;
  return (
    <>
      {text.slice(0, from)}
      <span className="text-textPrimary font-semibold">{text.slice(from, to)}</span>
      {text.slice(to)}
    </>
  );
}

/** The name with the typed text picked out, where Rust could place it, and a
 *  Legendary emote's rarity word in its tier's color. */
const RowName: React.FC<{ row: EmoteMatchRow }> = ({ row }) => {
  const { name, matchAt, matchLen, legendary } = row;
  const split = legendary ? splitLegendaryName(name, legendary) : null;
  if (!legendary || !split) return <>{picked(name, 0, matchAt, matchLen)}</>;
  return (
    <span className="inline-flex max-w-full min-w-0 align-bottom">
      <span className="min-w-0 truncate">{picked(split.family, 0, matchAt, matchLen)}</span>
      <span className="sn-legendary-ink shrink-0" data-tier={legendary.tier}>
        {picked(split.suffix, split.family.length, matchAt, matchLen)}
      </span>
    </span>
  );
};

/**
 * The emote list: every emote the viewer can use that matches what they typed,
 * with where each one comes from. Opened by `:` plus a letter or by Tab; the
 * rows arrive ranked from Rust.
 *
 * The popover itself never scrolls, so its header and key hints stay put and
 * only the body scrolls here.
 */
const EmoteSearchList: React.FC<EmoteSearchListProps> = ({
  id,
  query,
  rows,
  total,
  ready,
  selectedIndex,
  onSelect,
  onSelectedIndexChange,
  onSwitchToCarousel,
}) => {
  const t = useT();
  const fmt = useFormat();
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    itemRefs.current[selectedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const capped = total > rows.length;
  const trimmed = query.replace(/^:/, '');

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.98 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      className="glass-flyout rounded-xl !p-0 absolute z-[60] w-full flex flex-col overflow-hidden origin-bottom"
      style={{ bottom: '100%', left: 0, right: 0, marginBottom: '8px' }}
      // Keeps the textarea focused (and the list open) when the scrollbar is used.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-2 border-b border-white/[0.06]">
        <span className="text-[13px] font-semibold text-textPrimary">{t('emote-menu-emotes')}</span>
        {ready && rows.length > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-white/[0.08] text-[10px] font-medium tabular-nums leading-none text-white/65">
            {capped ? t('emote-menu-list-count', { shown: fmt.number(rows.length), total: fmt.number(total) }) : fmt.number(total)}
          </span>
        )}
        {onSwitchToCarousel && (
          <Tooltip content={t('emote-menu-list-carousel-tip')} describe>
            <button
              type="button"
              className={`${GLAZE_PILL} ml-auto shrink-0 inline-flex h-6 items-center gap-1 px-2.5 text-[11px] leading-none`}
              // mousedown, not click: the textarea keeps focus and its caret.
              onMouseDown={(e) => {
                e.preventDefault();
                onSwitchToCarousel();
              }}
            >
              <GalleryHorizontal className="w-3.5 h-3.5" />
              {t('emote-menu-list-carousel')}
            </button>
          </Tooltip>
        )}
      </div>

      {!ready && rows.length === 0 ? (
        <div className="px-3 py-3 text-xs text-textSecondary">{t('emote-menu-list-loading')}</div>
      ) : rows.length === 0 ? (
        <div className="px-3 py-3 text-xs text-textSecondary">
          {trimmed ? t('emote-menu-list-no-match', { query: trimmed }) : t('emote-menu-list-none-yet')}
        </div>
      ) : (
        <div
          id={id}
          role="listbox"
          aria-label={t('emote-menu-emotes')}
          className="overflow-y-auto custom-scrollbar max-h-[min(400px,50vh)] p-1"
        >
          {rows.map((row, index) => {
            const heading = row.group && row.group !== rows[index - 1]?.group ? row.group : null;
            const headingProvider = heading ? GROUP_PROVIDER[heading] : undefined;
            const selected = index === selectedIndex;
            return (
              <React.Fragment key={`${row.provider}-${row.id}-${row.name}`}>
                {heading && (
                  <div className="flex items-center gap-1.5 px-2 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    {headingProvider && <EmoteProviderLogo provider={headingProvider} tinted className="w-3 h-3" />}
                    {heading}
                  </div>
                )}
                <div
                  ref={(el) => {
                    itemRefs.current[index] = el;
                  }}
                  id={emoteOptionId(id, index)}
                  role="option"
                  aria-selected={selected}
                  className={`flex items-center gap-2.5 px-2 py-1 rounded-lg cursor-pointer transition-colors ${
                    selected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.06]'
                  }`}
                  // mousedown, not click: the textarea keeps focus and its caret.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelect(row);
                  }}
                  onMouseEnter={() => onSelectedIndexChange(index)}
                >
                  <span className="w-8 h-8 shrink-0 rounded-md bg-white/[0.04] flex items-center justify-center">
                    <EmoteThumb emote={row} size={26} />
                  </span>
                  <span className="shrink-0 max-w-[calc(100%-76px)] truncate text-[13px] text-textPrimary/80">
                    <RowName row={row} />
                  </span>
                  <span className="ml-auto min-w-[24px] shrink-[100] overflow-hidden inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-textPrimary/[0.06] text-[10px] leading-none text-textMuted">
                    <EmoteProviderLogo provider={row.provider} tinted className="w-3 h-3 shrink-0" />
                    {row.legendary ? (
                      <LegendaryTierWord tier={row.legendary.tier} className="min-w-0 truncate" />
                    ) : (
                      <span className="min-w-0 truncate">{row.sourceDetail}</span>
                    )}
                  </span>
                </div>
              </React.Fragment>
            );
          })}
          {capped && (
            <div className="px-2 pt-2 pb-1 text-[10px] text-white/35">{t('emote-menu-list-narrow')}</div>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="flex items-center gap-1 px-3 py-1.5 border-t border-white/[0.06] whitespace-nowrap overflow-hidden text-[10px] text-white/40">
          <Kbd>{KEY_CAP.arrows}</Kbd>
          <span className="mr-1.5">{t('emote-list-hint-move')}</span>
          <Kbd>{KEY_CAP.enter}</Kbd>
          <span className="mr-1.5">{t('emote-list-hint-insert')}</span>
          <Kbd>{KEY_CAP.escape}</Kbd>
          <span>{t('emote-list-hint-close')}</span>
        </div>
      )}
    </motion.div>
  );
};

export default EmoteSearchList;
