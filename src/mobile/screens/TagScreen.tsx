// Browse > a tag (SN-298, phone): live streams carrying every picked tag,
// across all categories. A layer like the category drill: drawn after it at the
// same z (35), so it covers the drill, and under Chats' kept surface (z 36) and
// the watch layer (z 40), so a stream started here plays over it and Back
// leaves the stream first. Every link closes it (navStore LAYERS_CLOSED).
//
// The header stays mounted while the picks change (its field keeps its text
// and focus); only the list is keyed on the picks, so a new set is a new list
// with its own one retry, and no answer for the old set can land on it.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { CaretLeft, Tag, X } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { useMobileNavStore } from '../navStore';
import { DrillInScreen } from '../ui/DrillInScreen';
import { SearchField } from '../ui/SearchField';
import { MobileStreamCard } from '../ui/MobileStreamCard';
import { AdaptiveGrid } from '../ui/AdaptiveGrid';
import { SkeletonCards } from '../ui/SkeletonCards';
import { EmptyNote } from '../ui/EmptyNote';
import { useHypeTrains } from '../useHypeTrains';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useStreamTagSearch } from '../../hooks/useStreamTagSearch';
import { useTagStreams } from '../../hooks/useTagStreams';
import {
  ENTER_HINT_KEYS,
  MAX_PAGE_TAGS,
  normalizePageTags,
  TAG_COPY_KEYS,
  TAG_HINT_MS,
  tagLineKey,
  togglePageTag,
  typedRowLabel,
} from '../../utils/streamTags';
import { usePendingTagPick } from './usePendingTagPick';
import { isTwitchStream } from '../../utils/streamProvider';

/** The refused chip line's one shake (`sn-refuse-shake`, 320 ms). */
const SHAKE_MS = 320;

export const TagScreen: React.FC = () => {
  const tags = useMobileNavStore((s) => s.browseTags);
  // Kept so the screen still draws while it slides out (`tags` is null by then).
  const [last, setLast] = useState<string[] | null>(tags);
  if (tags && tags !== last) setLast(tags);

  return (
    <DrillInScreen
      open={!!tags}
      layerKey="tags"
      className="absolute inset-0 z-[35] bg-background flex flex-col"
      style={{ paddingTop: 'var(--sn-safe-t, 0px)' }}
    >
      {last && <TagScreenBody tags={last} />}
    </DrillInScreen>
  );
};

const TagScreenBody: React.FC<{ tags: string[] }> = ({ tags }) => {
  const t = useT();
  const setBrowseTags = useMobileNavStore((s) => s.setBrowseTags);
  const [query, setQuery] = useState('');
  const [boxOpen, setBoxOpen] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fieldRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chipLineRef = useRef<HTMLDivElement>(null);
  const tagsRef = useRef(tags);

  useLayoutEffect(() => {
    tagsRef.current = tags;
  });
  useEffect(
    () => () => {
      clearTimeout(hintTimer.current);
      clearTimeout(shakeTimer.current);
    },
    [],
  );

  const showHint = useCallback((text: string) => {
    clearTimeout(hintTimer.current);
    setHint(text);
    hintTimer.current = setTimeout(() => setHint(null), TAG_HINT_MS);
  }, []);

  const refuse = useCallback(() => {
    showHint(t(TAG_COPY_KEYS.tooMany));
    clearTimeout(shakeTimer.current);
    setShaking(true);
    shakeTimer.current = setTimeout(() => setShaking(false), SHAKE_MS);
  }, [showHint, t]);

  // Every change of picks goes through the store; [] closes the screen.
  const apply = useCallback(
    (next: string[]) => {
      if (!setBrowseTags(next)) refuse();
    },
    [setBrowseTags, refuse],
  );

  const add = useCallback(
    (tag: string) => {
      setQuery('');
      setBoxOpen(false);
      const next = normalizePageTags([...tagsRef.current, tag]);
      if (next.length > MAX_PAGE_TAGS) {
        refuse();
        return;
      }
      apply(next);
    },
    [apply, refuse],
  );

  const remove = (tag: string) => apply(tagsRef.current.filter((chosen) => chosen !== tag));

  const toggleFromCard = useCallback(
    (tag: string) => {
      const step = togglePageTag(tagsRef.current, tag);
      if (step.refused) {
        refuse();
        return;
      }
      apply(step.tags);
    },
    [apply, refuse],
  );

  const view = useStreamTagSearch({ query, limit: 8, enabled: boxOpen, debounceMs: 350 });
  const sayWhy = useCallback((why: 'invalid' | 'failed') => showHint(t(ENTER_HINT_KEYS[why])), [showHint, t]);
  const { enter, tapTyped } = usePendingTagPick(view, query, add, sayWhy);
  const close = useCallback(() => setBoxOpen(false), []);
  // The picked chips count as inside: removing one while typing acts at once.
  const markInside = useOutsidePress(boxOpen, [fieldRef, listRef, chipLineRef], close);
  const dropdown = boxOpen && !!view && (view.labels.length > 0 || !!view.typed || !!view.failed);

  return (
    <>
      {/* Three fixed rows; nothing below moves when the hint, a chip or the
          suggestions come and go. No overflow here, so the suggestions paint
          over the list. */}
      <div className="relative z-20 shrink-0" data-tag-header="">
        <div className="flex h-12 items-center gap-1 px-2">
          <button
            type="button"
            onClick={() => setBrowseTags([])}
            className="sn-touch flex items-center justify-center text-textSecondary"
            aria-label={t('tag-screen-back')}
          >
            <CaretLeft size={22} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-textPrimary">{t(TAG_COPY_KEYS.screenTitle)}</h1>
          <span
            aria-live="polite"
            className={`mr-2 w-44 shrink-0 line-clamp-2 text-right text-[12px] leading-4 text-textSecondary transition-opacity duration-200 ${
              hint ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {hint ?? ''}
          </span>
        </div>
        <div
          ref={chipLineRef}
          data-tag-chip-line=""
          onPointerDownCapture={markInside}
          className={`flex h-10 items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] ${shaking ? 'sn-refuse-shake' : ''}`}
        >
          {tags.map((tag) => (
            <span
              key={tag}
              className="flex h-8 shrink-0 items-center gap-0.5 rounded-full bg-accent/20 pl-3 pr-0.5 text-[13px] font-semibold text-accent"
            >
              {tag}
              <button
                type="button"
                data-keeps-keyboard=""
                // Removing keeps the keyboard: the press never takes focus from the field.
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => remove(tag)}
                aria-label={t('tag-screen-remove', { tag })}
                className="flex h-8 w-8 items-center justify-center rounded-full active:opacity-70"
              >
                <X size={14} weight="bold" />
              </button>
            </span>
          ))}
        </div>
        <div ref={fieldRef} data-tag-field="" onPointerDownCapture={markInside} className="relative px-4 pb-2 pt-1">
          <SearchField
            value={query}
            onChange={(next) => {
              setQuery(next);
              setBoxOpen(true);
            }}
            onFocus={() => setBoxOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) enter();
            }}
            placeholder={t(TAG_COPY_KEYS.addTag)}
            aria-label={t(TAG_COPY_KEYS.addTag)}
          />
          {dropdown && view && (
            <div ref={listRef} data-tag-suggestions="" className="absolute top-full left-0 right-0 z-10">
              <div className="sn-popover mx-4 overflow-hidden rounded-2xl py-1">
                {view.labels.map((label) => (
                  <button
                    key={label}
                    type="button"
                    data-taps-through-keyboard=""
                    onClick={() => add(label)}
                    className="flex h-11 w-full items-center gap-2.5 px-3.5 text-left text-[15px] text-textPrimary active:bg-surface-hover"
                  >
                    <Tag size={16} className="shrink-0 text-textSecondary" />
                    <span className="min-w-0 truncate">{label}</span>
                  </button>
                ))}
                {view.typed && (
                  <button
                    type="button"
                    data-taps-through-keyboard=""
                    onClick={tapTyped}
                    className="flex h-11 w-full items-center gap-2.5 px-3.5 text-left text-[15px] text-textPrimary active:bg-surface-hover"
                  >
                    <Tag size={16} className="shrink-0 text-textSecondary" />
                    <span className="min-w-0 truncate">{typedRowLabel(view.typed, t)}</span>
                  </button>
                )}
                {view.failed && <p className="px-3.5 py-2 text-[13px] text-textMuted">{t(TAG_COPY_KEYS.suggestFailed)}</p>}
              </div>
            </div>
          )}
        </div>
      </div>
      <TagScreenList key={tagLineKey(tags)} tags={tags} onToggle={toggleFromCard} />
    </>
  );
};

const TagScreenList: React.FC<{ tags: string[]; onToggle: (tag: string) => void }> = ({ tags, onToggle }) => {
  const t = useT();
  const { list, moreFailed, loadMore, retry } = useTagStreams(tags);
  const startStream = useAppStore((s) => s.startStream);
  const activeHypeTrainChannels = useAppStore((s) => s.activeHypeTrainChannels);
  const watchStreaks = useAppStore((s) => s.watchStreaks);
  useHypeTrains(list.streams);
  const moreSentinel = useRef<HTMLDivElement | null>(null);
  const tagFilter = useMemo(() => ({ selected: tags, onToggle }), [tags, onToggle]);
  const hasRows = list.streams.length > 0;

  // An observer, as the category screen pages.
  useEffect(() => {
    const el = moreSentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore();
      },
      { rootMargin: '600px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, hasRows]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto" data-tag-list="">
      {list.loading ? (
        <SkeletonCards />
      ) : list.failed ? (
        <div className="flex justify-center px-6 py-20 text-center">
          <div className="flex max-w-[300px] flex-col items-center gap-1.5">
            <p className="text-[15px] font-medium leading-5 text-textSecondary">{t(TAG_COPY_KEYS.failTitle)}</p>
            <p className="text-[13px] leading-[18px] text-textMuted">{t(TAG_COPY_KEYS.failBody)}</p>
            <button type="button" onClick={retry} className="sn-touch mt-2 px-3 text-sm font-semibold text-accent">
              {t(TAG_COPY_KEYS.tryAgain)}
            </button>
          </div>
        </div>
      ) : !hasRows ? (
        <EmptyNote text={tags.length === 1 ? t(TAG_COPY_KEYS.emptyOne) : t(TAG_COPY_KEYS.emptyMany)} hint={null} />
      ) : (
        <>
          <AdaptiveGrid variant="card" gap={12} className="px-4 pt-1">
            {list.streams.map((s) => (
              <MobileStreamCard
                key={s.id}
                stream={s}
                hypeTrain={activeHypeTrainChannels.get(s.user_id) ?? undefined}
                watchStreak={isTwitchStream(s) ? watchStreaks[s.user_id] : undefined}
                onPress={(stream) => void startStream(stream.user_login, stream)}
                tagFilter={tagFilter}
              />
            ))}
          </AdaptiveGrid>
          <div ref={moreSentinel} className="sn-tabbar-clearance">
            {list.loadingMore ? (
              <div className="py-4 text-center text-[12px] text-textMuted">{t('tag-screen-loading-more')}</div>
            ) : moreFailed ? (
              <div className="flex items-center justify-center gap-3 py-4 text-[13px] text-textSecondary">
                <span>{t(TAG_COPY_KEYS.failMore)}</span>
                <button type="button" onClick={retry} className="sn-touch px-2 font-semibold text-accent">
                  {t(TAG_COPY_KEYS.tryAgain)}
                </button>
              </div>
            ) : !list.hasMore ? (
              <div className="py-4 text-center text-[12px] text-textMuted">{t(TAG_COPY_KEYS.end)}</div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
};
