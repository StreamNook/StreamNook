// The title bar's search (SN-758): a real field beside the notification door.
// Type a name and channels drop down under it: live follows at once, then
// Twitch's own search (any channel, live or offline). Arrow keys and Enter
// pick, Esc clears, a press anywhere outside puts the list away. The list's
// last row hands the text to the full palette (Ctrl+K) for everything else.
// In a narrow bar it folds to the magnifier, which opens the palette.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MagnifyingGlass, ArrowRight } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { getFollowedItems, pushRecentCommand, searchTwitchChannels, type PaletteItem } from '../../utils/commandPaletteSources';
import { titleBarSearchRows, TITLE_BAR_SEARCH_MIN_CHARS } from '../../utils/titleBarSearch';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { IS_MAC } from '../../utils/platform';
import { Tooltip } from '../ui/Tooltip';
import { ChannelResultRow } from '../search/ChannelResultRow';

const SEARCH_DEBOUNCE_MS = 250;
const LIST_WIDTH = 440;
const VIEWPORT_MARGIN = 8;

interface Searched {
  forQuery: string;
  items: PaletteItem[];
}

const NOTHING: Searched = { forQuery: '', items: [] };

interface Anchor {
  left: number;
  top: number;
  width: number;
}

/** Where the list hangs: centred under the field, inside the window. */
function anchorUnder(field: HTMLElement | null): Anchor | null {
  const r = field?.getBoundingClientRect();
  if (!r) return null;
  const width = Math.min(LIST_WIDTH, window.innerWidth - 2 * VIEWPORT_MARGIN);
  const centred = r.left + r.width / 2 - width / 2;
  const left = Math.max(VIEWPORT_MARGIN, Math.min(centred, window.innerWidth - width - VIEWPORT_MARGIN));
  return { left, top: r.bottom + 6, width };
}

/** Twitch's last answer while newer text is still on its way: only the
 *  channels whose name still holds what is typed now. */
function stillMatching(searched: Searched, q: string): PaletteItem[] {
  if (!searched.forQuery) return [];
  if (searched.forQuery === q) return searched.items;
  const lower = q.toLowerCase();
  return searched.items.filter((item) =>
    [item.title, item.channel?.login].some((n) => !!n && n.toLowerCase().includes(lower)),
  );
}

export default function TitleBarSearch({ folded }: { folded: boolean }) {
  const openCommandPalette = useAppStore((s) => s.openCommandPalette);
  const followedStreams = useAppStore((s) => s.followedStreams);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const [searched, setSearched] = useState<Searched>(NOTHING);
  // Fixed for one round of typing: a fresh preview frame per search, the
  // same one while the text changes. Set where the field takes focus.
  const [stamp, setStamp] = useState(0);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const q = query.trim();
  const searching = q.length >= TITLE_BAR_SEARCH_MIN_CHARS;
  const waiting = searching && searched.forQuery !== q;
  const rows = useMemo(
    // getFollowedItems reads followedStreams, so the list follows it.
    () => (searching ? titleBarSearchRows(q, followedStreams.length ? getFollowedItems() : [], stillMatching(searched, q)) : []),
    [q, searching, followedStreams, searched],
  );
  const open = focused && searching;
  // The last row: everything else for this text, in the palette.
  const moreIndex = rows.length;
  const activeIndex = Math.min(active, moreIndex);

  // Twitch's channel search, once typing pauses.
  useEffect(() => {
    if (!searching) return;
    let alive = true;
    const t = setTimeout(() => {
      void searchTwitchChannels(q).then((items) => {
        if (alive) setSearched({ forQuery: q, items });
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, searching]);

  // The list is placed when the field takes focus; a window resize while
  // it is up moves it along.
  useEffect(() => {
    if (!open) return;
    const place = () => setAnchor(anchorUnder(fieldRef.current));
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);

  // Keep the chosen row in view.
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-row-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const putAway = () => {
    setFocused(false);
    inputRef.current?.blur();
  };
  const onOutsidePress = useOutsidePress(open, [fieldRef, listRef], putAway);

  const finish = () => {
    setQuery('');
    setActive(0);
    putAway();
  };
  const pick = (index: number) => {
    if (index >= rows.length) {
      const text = q;
      finish();
      openCommandPalette(text);
      return;
    }
    const item = rows[index];
    pushRecentCommand(item.id);
    finish();
    queueMicrotask(() => {
      try {
        void Promise.resolve(item.run()).catch(() => {});
      } catch {
        // The action reports its own failure.
      }
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && open) {
      e.preventDefault();
      setActive((i) => (Math.min(i, moreIndex) + 1) % (moreIndex + 1));
    } else if (e.key === 'ArrowUp' && open) {
      e.preventDefault();
      setActive((i) => (Math.min(i, moreIndex) - 1 + moreIndex + 1) % (moreIndex + 1));
    } else if (e.key === 'Enter' && searching) {
      e.preventDefault();
      pick(activeIndex);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (query) {
        setQuery('');
        setActive(0);
      } else {
        putAway();
      }
    }
  };

  const keyHint = IS_MAC ? '⌘K' : 'Ctrl K';

  if (folded) {
    // No room for a field: the magnifier opens the palette instead.
    return (
      <Tooltip content={`Search (${IS_MAC ? '⌘K' : 'Ctrl+K'})`} delay={200}>
        <button
          type="button"
          aria-label="Search"
          aria-keyshortcuts={IS_MAC ? 'Meta+K' : 'Control+K'}
          data-tauri-drag-region="false"
          onClick={() => openCommandPalette()}
          className="sn-bar-search sn-bar-search--folded chrome-glaze chrome-glaze--control pointer-events-auto"
        >
          <MagnifyingGlass size={15} weight="bold" className="sn-bar-search-glyph" />
        </button>
      </Tooltip>
    );
  }

  return (
    <div
      ref={fieldRef}
      data-tauri-drag-region="false"
      onPointerDownCapture={onOutsidePress}
      // The whole field focuses the text, not only the text box inside it.
      onMouseDown={(e) => {
        if (e.target !== inputRef.current) {
          e.preventDefault();
          inputRef.current?.focus();
        }
      }}
      className={`sn-bar-search chrome-glaze chrome-glaze--control pointer-events-auto ${focused ? 'is-focused' : ''}`}
    >
      <MagnifyingGlass size={15} weight="bold" className="sn-bar-search-glyph" />
      <span data-titlebar-search-label className="sn-bar-search-label">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search channels"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open ? `${listId}-${activeIndex}` : undefined}
          value={query}
          placeholder="Search"
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onFocus={() => {
            if (!focused) setStamp(Date.now());
            setAnchor(anchorUnder(fieldRef.current));
            setFocused(true);
          }}
          // Tabbing away puts the list away too. Presses inside the list keep
          // the focus here (they hold their mousedown), and a press on
          // something that holds its own (the bar's drag) is the outside
          // press's job.
          onBlur={() => setFocused(false)}
          onKeyDown={onKeyDown}
          className="sn-bar-search-input"
        />
        {!query && !focused && <kbd className="sn-bar-search-key">{keyHint}</kbd>}
      </span>

      {createPortal(
        <AnimatePresence>
          {open && anchor && (
            <motion.div
              ref={listRef}
              key="title-bar-search"
              id={listId}
              role="listbox"
              aria-label="Channels"
              onPointerDownCapture={onOutsidePress}
              onMouseDown={(e) => e.preventDefault()}
              className="glass-flyout overflow-hidden !p-0"
              style={{ position: 'fixed', left: anchor.left, top: anchor.top, width: anchor.width, zIndex: 'var(--sn-z-titlebar-menu)', transformOrigin: 'top center' }}
              initial={{ opacity: 0, scale: 0.97, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -3, transition: { duration: 0.12, ease: 'easeIn' } }}
              transition={{ type: 'spring', stiffness: 380, damping: 32, mass: 0.9, opacity: { duration: 0.15, ease: 'easeOut' } }}
            >
              <div className="max-h-[min(70vh,520px)] overflow-y-auto py-1.5 scrollbar-thin">
                {rows.length === 0 && (
                  <div className="px-4 py-4 text-[12.5px] text-textMuted">
                    {waiting ? 'Asking Twitch around…' : `No channels named “${q}”`}
                  </div>
                )}
                {rows.map((item, i) => (
                  <ChannelResultRow
                    key={item.id}
                    id={`${listId}-${i}`}
                    item={item}
                    active={activeIndex === i}
                    stamp={stamp}
                    rowIndex={i}
                    density="menu"
                    onHover={() => setActive(i)}
                    onPick={() => pick(i)}
                  />
                ))}
                {rows.length > 0 && waiting && (
                  <div aria-hidden className="px-4 pb-1 pt-1.5 text-[11px] text-textMuted">Asking Twitch around…</div>
                )}
              </div>
              <button
                type="button"
                id={`${listId}-${moreIndex}`}
                role="option"
                aria-selected={activeIndex === moreIndex}
                data-row-index={moreIndex}
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => setActive(moreIndex)}
                onClick={() => pick(moreIndex)}
                className={`flex w-full items-center gap-2.5 border-t border-borderSubtle px-4 py-2.5 text-left text-[12.5px] transition-colors ${
                  activeIndex === moreIndex ? 'bg-white/[0.06] text-textPrimary' : 'text-textSecondary hover:bg-white/[0.03]'
                }`}
              >
                <MagnifyingGlass size={13} weight="bold" className="shrink-0 text-textMuted" />
                <span className="min-w-0 flex-1 truncate">
                  Everything for “<span className="text-textPrimary">{q}</span>”: categories, settings, actions
                </span>
                <span className="sn-bar-search-key shrink-0">{keyHint}</span>
                <ArrowRight size={12} className="shrink-0 text-textMuted" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
