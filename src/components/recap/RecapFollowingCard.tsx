// The Recap card on Following (Twitch or All filter), above the loading,
// empty and list states. Rust's home snapshot says when and for which year.
// The X saves the close at once and leaves a "Recap hidden." row with Undo in
// its place, gone when Following unmounts or the Twitch account changes.
import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { X } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { useT } from '../../i18n';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import { ACCENT_BUTTON, ACCENT_FILL, BANNER_STYLE, GLAZE_BANNER, GLAZE_PILL } from '../ui/glazeButtons';
import { sentenceFrom, TWITCH_PURPLE } from './recapStoryLogic';

type Hidden = { year: number; userId: string; busy: boolean; error: string | null };

const CARD = `${GLAZE_BANNER} mb-4 flex min-h-[64px] items-center gap-3`;

export default function RecapFollowingCard() {
  const t = useT();
  const card = useAppStore((s) => s.recapHomeCard);
  const userId = useAppStore((s) => (s.isAuthenticated ? (s.currentUser?.user_id ?? '') : null));
  const openRecapStory = useAppStore((s) => s.openRecapStory);
  const [hidden, setHidden] = useState<Hidden | null>(null);
  const [failed, setFailed] = useState<{ year: number; text: string } | null>(null);

  if (userId === null) return null;
  const row = hidden !== null && hidden.userId === userId ? hidden : null;

  const hide = (year: number) => {
    setFailed(null);
    setHidden({ year, userId, busy: false, error: null });
    invoke('set_recap_home_card_dismissed', { year, dismissed: true }).catch((err: unknown) => {
      setHidden(null);
      setFailed({ year, text: sentenceFrom(err, t) });
    });
  };

  const undo = (h: Hidden) => {
    if (h.busy) return;
    setHidden({ ...h, busy: true, error: null });
    invoke('set_recap_home_card_dismissed', { year: h.year, dismissed: false })
      .then(() => setHidden(null))
      .catch((err: unknown) => setHidden({ ...h, busy: false, error: sentenceFrom(err, t) }));
  };

  if (row) {
    return (
      <div data-recap-home-card="hidden" role="status" className={`${CARD} py-2 pl-4 pr-3`} style={BANNER_STYLE}>
        <p className="min-w-0 flex-1 truncate text-sm text-textSecondary">{row.error ?? t('recap-following-card-hidden')}</p>
        <button
          type="button"
          aria-busy={row.busy}
          onClick={() => undo(row)}
          className={`${GLAZE_PILL} h-8 shrink-0 px-4 text-[13px]`}
        >
          {t('common-undo')}
        </button>
      </div>
    );
  }
  if (!card) return null;
  const error = failed !== null && failed.year === card.year ? failed.text : null;
  return (
    <section
      data-recap-home-card=""
      aria-label={t('recap-following-card-aria', { year: String(card.year) })}
      className={`${CARD} py-3 pl-3 pr-2`}
      style={BANNER_STYLE}
    >
      <span
        aria-hidden
        className="glaze-inset flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.08]"
        style={{ color: TWITCH_PURPLE }}
      >
        <TwitchGlyph size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-textPrimary">{t('recap-following-card-ready', { year: String(card.year) })}</p>
        <p className={`truncate text-xs tabular-nums ${error ? 'text-error' : 'text-textSecondary'}`}>
          {error ?? card.hours_text}
        </p>
      </div>
      <button
        type="button"
        onClick={() => openRecapStory(card.year)}
        className={`${ACCENT_BUTTON} h-8 shrink-0 px-4`}
        style={ACCENT_FILL}
      >
        {t('recap-following-card-open')}
      </button>
      <button
        type="button"
        aria-label={t('recap-following-card-hide')}
        onClick={() => hide(card.year)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-textSecondary transition-colors hover:bg-white/[0.08] hover:text-textPrimary"
      >
        <X size={16} aria-hidden />
      </button>
    </section>
  );
}
