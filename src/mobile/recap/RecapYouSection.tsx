// The You tab's Twitch Recap: while the newest year is news (Rust's `fresh`,
// 1 December to 15 January) a card in its colors under your own card; any day,
// a "Twitch Recap" row in the Your Twitch list that opens the newest year (the
// story's year chips reach the rest). Both open the story through
// `useRecapYou`'s sheet. With no Recap years, neither shows.
import React from 'react';
import { ChevronRight } from 'lucide-react';
import { RecapSeasonCard, RecapYearMark } from '../../components/recap/RecapShelf';
import type { RecapShelfYear } from '../../types/recap';

/** The newest year's card under your own card, only while it is news. */
export const RecapYouSeason: React.FC<{ years: readonly RecapShelfYear[]; onOpen: (year: number) => void }> = ({ years, onOpen }) => {
  const newest = years[0];
  if (!newest?.fresh) return null;
  return (
    <div data-recap-you-season="" className="px-4 mb-4">
      <RecapSeasonCard entry={newest} onOpen={onOpen} size="phone" />
    </div>
  );
};

/** The Your Twitch list's Recap row: the years as its line, opening the newest. */
export const RecapYouRow: React.FC<{ years: readonly RecapShelfYear[]; onOpen: (year: number) => void }> = ({ years, onOpen }) => {
  const newest = years[0];
  if (!newest) return null;
  return (
    <button
      type="button"
      data-recap-you-row=""
      onClick={() => onOpen(newest.year)}
      className="w-full flex items-center gap-3 px-3.5 py-3 text-left active:bg-surface-active"
    >
      <RecapYearMark year={newest.year} size={20} round={false} />
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-medium text-textPrimary">Twitch Recap</span>
        <span className="block text-[12.5px] text-textMuted truncate">{years.map((y) => y.year).join(', ')}</span>
      </span>
      <ChevronRight size={16} className="text-textMuted shrink-0" />
    </button>
  );
};
