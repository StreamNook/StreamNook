// The Twitch Recap card on the phone's Following tab (Twitch or All), above
// the loading, empty and list states, from the day Rust first sees the
// viewer's newest Recap until 15 January. Open shows the story as a
// full-screen cover sheet, mounted here beside the card and never inside a
// pressable. The close button saves the dismissal at once
// (`set_recap_home_card_dismissed`, so it survives quit, kill and the
// background) and leaves a slim "Recap hidden. Undo" row: local to this
// account's view, never driven by the pushed card, which turns null right
// after the save. Undo is a second write.
import React, { useCallback, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { X } from 'lucide-react';
import { sentenceFrom, TWITCH_PURPLE } from '../../components/recap/recapStoryLogic';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_BANNER, GLAZE_PILL } from '../../components/ui/glazeButtons';
import { TwitchGlyph } from '../../components/ui/TwitchGlyph';
import { useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { MobileSheet } from '../ui/MobileSheet';
import { RecapPhoneStory } from './RecapPhoneStory';
import { useRecapStoryCloseRules } from './useRecapStoryCloseRules';

/** The card's corner and a little frost (the glaze rounds to a pill unless set inline). */
const CARD_STYLE = { borderRadius: 20, '--glaze-frost': '24%' } as React.CSSProperties;

/** The year hidden on this screen; `undo` while the Undo write is out. */
interface HiddenRow {
  year: number;
  undo: boolean;
}

/** The open story's year; `seq` makes every open a fresh story. */
interface OpenStory {
  year: number;
  seq: number;
}

/** Keyed by the Twitch user: another account starts with no hidden row and no open story. */
export const RecapFollowingCard: React.FC<{ shown: boolean }> = ({ shown }) => {
  const uid = useAppStore((s) => s.currentUser?.user_id ?? null);
  return <AccountRecapCard key={uid ?? ''} shown={shown} />;
};

const AccountRecapCard: React.FC<{ shown: boolean }> = ({ shown }) => {
  const t = useT();
  const signedIn = useAppStore((s) => s.isAuthenticated);
  // The Home snapshot's card. AppStore applies it under `recap_rev`, so a late
  // snapshot never brings back a card a push already cleared.
  const card = useAppStore((s) => s.recapHomeCard);
  const [hidden, setHidden] = useState<HiddenRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [story, setStory] = useState<OpenStory | null>(null);
  const opens = useRef(0);

  if (hidden?.undo && card?.year === hidden.year) setHidden(null);

  // Stable: MobileSheet re-registers on the sheet stack when its onClose
  // changes, which would put the story back above a clip opened over it.
  const closeStory = useCallback(() => setStory(null), []);
  useRecapStoryCloseRules(story !== null, closeStory);

  const openStory = (year: number) => {
    opens.current += 1;
    setStory({ year, seq: opens.current });
  };

  const hide = (year: number) => {
    setError(null);
    setHidden({ year, undo: false });
    invoke('set_recap_home_card_dismissed', { year, dismissed: true }).catch((e: unknown) => {
      setHidden((h) => (h && h.year === year && !h.undo ? null : h));
      setError(sentenceFrom(e, t));
    });
  };

  const undo = () => {
    if (!hidden || hidden.undo) return;
    const year = hidden.year;
    setError(null);
    setHidden({ year, undo: true });
    invoke('set_recap_home_card_dismissed', { year, dismissed: false }).catch((e: unknown) => {
      setHidden((h) => (h && h.year === year ? { year, undo: false } : h));
      setError(sentenceFrom(e, t));
    });
  };

  const visible = shown && signedIn;
  return (
    <>
      {visible && hidden && (
        <div className="mx-4 mb-3 mt-1">
          <div data-recap-hidden-row="" role="status" className={`${GLAZE_BANNER} flex h-11 items-center gap-2 pl-4 pr-1.5`}>
            <span className={`min-w-0 flex-1 truncate text-[14px] ${error ? 'text-error' : 'text-textSecondary'}`}>
              {error ?? t('m-recap-following-card-hidden')}
            </span>
            <button
              type="button"
              data-recap-undo=""
              onClick={undo}
              disabled={hidden.undo}
              className={`${GLAZE_PILL} h-8 shrink-0 px-3.5 text-[13px]`}
            >
              {t('common-undo')}
            </button>
          </div>
        </div>
      )}
      {visible && !hidden && card && (
        <div className="mx-4 mb-3 mt-1">
          <div className={`${GLAZE_BANNER} flex items-center gap-1 py-1.5 pl-1.5 pr-1.5`} style={CARD_STYLE}>
            <button
              type="button"
              data-recap-open=""
              onClick={() => openStory(card.year)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-[15px] py-1 pl-2 pr-1 text-left transition-opacity active:opacity-75"
            >
              <span aria-hidden className="flex w-8 shrink-0 justify-center" style={{ color: TWITCH_PURPLE }}>
                <TwitchGlyph size={26} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[16px] font-semibold leading-5 text-textPrimary">{t('m-recap-following-card-title', { year: String(card.year) })}</span>
                {error ? (
                  <span className="truncate text-[13px] leading-[18px] text-error">{error}</span>
                ) : (
                  <span className="truncate text-[13px] leading-[18px] text-textSecondary">{card.hours_text}</span>
                )}
              </span>
              <span aria-hidden className={`${ACCENT_BUTTON} flex h-8 shrink-0 items-center px-3.5`} style={ACCENT_FILL}>
                {t('common-open')}
              </span>
            </button>
            <button
              type="button"
              data-recap-hide=""
              aria-label={t('m-recap-following-card-hide', { year: String(card.year) })}
              onClick={() => hide(card.year)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-textMuted transition-opacity active:opacity-60"
            >
              <X size={18} aria-hidden />
            </button>
          </div>
        </div>
      )}
      <MobileSheet open={story !== null} cover onClose={closeStory}>
        {story && <RecapPhoneStory key={story.seq} initialYear={story.year} onClose={closeStory} />}
      </MobileSheet>
    </>
  );
};
