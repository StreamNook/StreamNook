// Browse > Tags (SN-298, phone): tag names for the text in Browse's one search
// field, or, with the box empty, the tags on the streams Browse already shows
// (no request). A row opens the Tag screen for that tag. Twitch only: Browse
// offers Tags on the Twitch platform alone.
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Tag } from 'phosphor-react';
import { useT } from '../../i18n';
import type { TwitchStream } from '../../types';
import { useMobileNavStore } from '../navStore';
import { EmptyNote } from '../ui/EmptyNote';
import { useStreamTagSearch } from '../../hooks/useStreamTagSearch';
import { ENTER_HINT_KEYS, TAG_COPY_KEYS, TAG_HINT_MS, tagsOnScreen, typedRowLabel } from '../../utils/streamTags';
import { usePendingTagPick } from './usePendingTagPick';

const ROW =
  'flex h-12 w-full items-center gap-3 px-4 text-left text-[15px] text-textPrimary active:bg-surface-hover';

export const BrowseTagsBody: React.FC<{
  /** The text in Browse's search field (the field stays the parent's). */
  query: string;
  /** The rows Browse already holds, for "Tags on these streams". */
  streams: readonly TwitchStream[];
  /** Filled with this body's Enter, which the parent's field calls in Tags mode. */
  enterRef?: { current: (() => void) | null };
}> = ({ query, streams, enterRef }) => {
  const t = useT();
  const openTagScreen = useMobileNavStore((s) => s.openTagScreen);
  const view = useStreamTagSearch({ query, limit: 20, enabled: true, debounceMs: 350 });
  const onScreen = useMemo(() => tagsOnScreen(streams, 20), [streams]);
  const [hint, setHint] = useState<string | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const blank = !query.trim();

  const open = useCallback((tag: string) => openTagScreen([tag]), [openTagScreen]);
  const sayWhy = useCallback((why: 'invalid' | 'failed') => {
    clearTimeout(hintTimer.current);
    setHint(t(ENTER_HINT_KEYS[why]));
    hintTimer.current = setTimeout(() => setHint(null), TAG_HINT_MS);
  }, [t]);
  const { enter, tapTyped } = usePendingTagPick(view, query, open, sayWhy);

  useLayoutEffect(() => {
    if (!enterRef) return;
    enterRef.current = enter;
    return () => {
      enterRef.current = null;
    };
  }, [enterRef, enter]);
  useLayoutEffect(() => () => clearTimeout(hintTimer.current), []);

  const labels = blank ? onScreen : (view?.labels ?? []);
  const typed = blank ? null : (view?.typed ?? null);
  const nothing = labels.length === 0 && !typed && !(view?.failed && !blank);

  return (
    <div className="sn-tabbar-clearance">
      {/* One reserved line: the heading, or for 2 s why an Enter found nothing. */}
      <div aria-live="polite" className="flex h-7 items-center px-4 text-[12px] font-semibold text-textMuted">
        {hint ?? (blank && onScreen.length > 0 ? t(TAG_COPY_KEYS.onScreen) : '')}
      </div>
      {nothing ? (
        blank ? (
          <EmptyNote text={t('m-browse-tags-body-none-yet')} hint={t('m-browse-tags-body-none-yet-hint')} />
        ) : view?.current ? (
          <EmptyNote text={t('m-browse-tags-body-no-match')} hint={null} />
        ) : null
      ) : (
        <div className="flex flex-col">
          {labels.map((label) => (
            <button key={label} type="button" data-taps-through-keyboard="" onClick={() => open(label)} className={ROW}>
              <Tag size={18} className="shrink-0 text-textSecondary" />
              <span className="min-w-0 truncate">{label}</span>
            </button>
          ))}
          {typed && (
            <button type="button" data-taps-through-keyboard="" onClick={tapTyped} className={ROW}>
              <Tag size={18} className="shrink-0 text-textSecondary" />
              <span className="min-w-0 truncate">{typedRowLabel(typed, t)}</span>
            </button>
          )}
          {!blank && view?.failed && <p className="px-4 py-3 text-[13px] text-textMuted">{t(TAG_COPY_KEYS.suggestFailed)}</p>}
        </div>
      )}
    </div>
  );
};
