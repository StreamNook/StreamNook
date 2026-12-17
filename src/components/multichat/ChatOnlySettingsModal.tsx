// Focused settings surface for the MultiChat title-bar gear icon.
//
// Mirrors the core app's settings: a left category rail (with search) + a hero'd
// content pane, and it fills the whole MultiChat window with a snappy spring
// open. Scoped to what a chat-only window has — chat design, the window theme,
// platform connections, and the activity / mod-log pane behavior. No player,
// drops, or integrations tabs; a MultiChat window hosts none of those.

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, MessageSquare, Palette, Plug, Layout, type LucideIcon } from 'lucide-react';
import ChatSettings from '../settings/ChatSettings';
import ConnectionsSettings from './ConnectionsSettings';
import MultiChatThemePicker from './MultiChatThemePicker';
import SettingsSearchResults from '../settings/SettingsSearchResults';
import { useScrimClose } from '../settings/scrimClose';
import { SettingsRow, SettingsSection } from '../settings/_primitives';
import { Toggle } from '../ui/Toggle';
import { findSettingTarget, flashSettingRow } from '../settings/settingsNavigation';
import { searchSettings, type SettingsIndexEntry } from '../settings/searchIndex';
import { useSettingNeedsVersion } from '../../utils/settingNeeds';
import { useT } from '../../i18n';

type SettingsTab = 'chat' | 'theme' | 'connections' | 'panes';

// Canonical bevel recipes live in globals.css as --bevel-tile / --bevel-hero.
const TILE_BEVEL = 'var(--bevel-tile)';
const HERO_BEVEL = 'var(--bevel-hero)';

interface TabMeta {
  id: SettingsTab;
  labelKey: string;
  icon: LucideIcon;
  tint: string;
  descriptionKey: string;
}

const TABS: TabMeta[] = [
  {
    id: 'chat',
    labelKey: 'chat-only-settings-modal-tab-chat',
    icon: MessageSquare,
    tint: 'rgba(150, 160, 210, 0.22)',
    descriptionKey: 'chat-only-settings-modal-tab-chat-desc',
  },
  {
    id: 'theme',
    labelKey: 'chat-only-settings-modal-tab-theme',
    icon: Palette,
    tint: 'rgba(220, 145, 175, 0.20)',
    // The picker applies the theme to the whole app, not only this window.
    descriptionKey: 'chat-only-settings-modal-tab-theme-desc',
  },
  {
    id: 'connections',
    labelKey: 'chat-only-settings-modal-tab-connections',
    icon: Plug,
    tint: 'rgba(180, 150, 210, 0.22)',
    descriptionKey: 'chat-only-settings-modal-tab-connections-desc',
  },
  {
    id: 'panes',
    // "Panels", as the View menu names them: a "pane" in this window is a chat.
    labelKey: 'chat-only-settings-modal-tab-panels',
    icon: Layout,
    tint: 'rgba(140, 195, 170, 0.22)',
    descriptionKey: 'chat-only-settings-modal-tab-panels-desc',
  },
];

// Maps a search result's source tab to the MultiChat tab it lives under.
const RESULT_TAB: Record<string, SettingsTab> = {
  Chat: 'chat',
  Theme: 'theme',
  Connections: 'connections',
  Panels: 'panes',
};

// Searchable stand-ins for the MultiChat-only tabs, so typing e.g. "log in" or
// "color" jumps straight to the right tab. The Chat tab's many settings come from
// the shared core index (searchSettings scoped to ['Chat']).
const MC_TAB_ENTRIES: SettingsIndexEntry[] = [
  {
    tab: 'Theme',
    section: 'Appearance',
    title: 'Theme',
    description: 'color theme palette dark light appearance look for your chat windows',
  },
  {
    tab: 'Connections',
    section: 'Accounts',
    title: 'Account Connections',
    description: 'connect link sign in log in twitch kick youtube account platform',
  },
  {
    tab: 'Panels',
    section: 'Mod logs and activity',
    title: 'Collect while hidden',
    description: 'keep collecting while closed panes panels activity feed moderator mod log events memory',
  },
];

const matchEntry = (e: SettingsIndexEntry, tokens: string[]) => {
  const hay = `${e.title} ${e.description ?? ''} ${e.section} ${e.tab}`.toLowerCase();
  return tokens.every((t) => hay.includes(t));
};

interface ChatOnlySettingsModalProps {
  open: boolean;
  onClose: () => void;
  /** Which tab to open on. Re-seeded every time the modal opens. */
  initialTab?: SettingsTab;
  initialSectionId?: string | null;
  /** Whether the activity + mod-log panes keep collecting while closed. */
  keepPanesCollecting: boolean;
  onKeepPanesCollectingChange: (value: boolean) => void;
}

export default function ChatOnlySettingsModal({
  open,
  onClose,
  initialTab,
  initialSectionId,
  keepPanesCollecting,
  onKeepPanesCollectingChange,
}: ChatOnlySettingsModalProps) {
  const t = useT();
  const [tab, setTab] = useState<SettingsTab>(initialTab ?? 'chat');
  const [query, setQuery] = useState('');
  const contentRef = useRef<HTMLDivElement>(null);
  // Closes only for a press that began and ended on the backdrop (a badge row
  // dropped outside the modal leaves it open).
  const scrim = useScrimClose(onClose);
  const searchRef = useRef<HTMLInputElement>(null);

  // Re-seed the tab + clear search whenever the modal opens (or is asked to open
  // on a different tab). Render-phase "adjust state on prop change" pattern, not
  // an effect — it converges immediately and avoids the synchronous-setState-in-
  // effect cascade. The modal stays mounted for its exit animation, so without
  // this a reopen would show the last-viewed tab and a stale search.
  const [lastSeed, setLastSeed] = useState<{ open: boolean; tab?: SettingsTab }>({ open: false });
  if (open && (!lastSeed.open || lastSeed.tab !== initialTab)) {
    setLastSeed({ open: true, tab: initialTab });
    setTab(initialTab ?? 'chat');
    setQuery('');
  } else if (!open && lastSeed.open) {
    setLastSeed({ open: false, tab: initialTab });
  }

  const searching = query.trim().length > 0;

  useEffect(() => {
    if (!open || !initialSectionId || tab !== 'chat') return;
    let cancelled = false;
    const raf1 = requestAnimationFrame(() => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        if (cancelled) return;
        const container = contentRef.current;
        if (!container) return;
        const el = container.querySelector<HTMLElement>(`#${CSS.escape(initialSectionId)}`);
        if (!el) return;
        flashSettingRow(el);
        const cTop = container.getBoundingClientRect().top;
        const eTop = el.getBoundingClientRect().top;
        container.scrollBy({ top: eTop - cTop - 8, behavior: 'smooth' });
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
    };
  }, [open, initialSectionId, tab]);

  // Esc to close — only while open so it doesn't compete with other Esc consumers.
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  const needsVersion = useSettingNeedsVersion();
  const results = useMemo(() => {
    // A row that exists only for some accounts is dropped from the search while
    // its need is unmet, so a need that flips has to run it again.
    void needsVersion;
    if (!searching) return [];
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    const extra = MC_TAB_ENTRIES.filter((e) => matchEntry(e, tokens));
    const chat = searchSettings(query, 50, ['Chat']);
    return [...extra, ...chat];
  }, [query, searching, needsVersion]);

  const activeMeta = TABS.find((meta) => meta.id === tab) ?? TABS[0];
  const HeroIcon = activeMeta.icon;

  const selectTab = (id: SettingsTab) => {
    setQuery('');
    setTab(id);
  };

  const handleResultSelect = (entry: SettingsIndexEntry) => {
    setQuery('');
    const target = RESULT_TAB[entry.tab] ?? 'chat';
    setTab(target);
    // Only the Chat panel is long enough to need a scroll; the other tabs are
    // short, so switching to them is enough. Land on the row the result names,
    // falling back to its section.
    if (target === 'chat') {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const el = findSettingTarget(contentRef.current, entry);
          if (el && contentRef.current) {
            flashSettingRow(el);
            const cTop = contentRef.current.getBoundingClientRect().top;
            const eTop = el.getBoundingClientRect().top;
            contentRef.current.scrollBy({ top: eTop - cTop - 8, behavior: 'smooth' });
          }
        }),
      );
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="mc-settings"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[200] bg-black/40 backdrop-blur-[40px]"
          {...scrim}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            // A MultiChat window opens 402 px wide, where a side rail would leave
            // the settings a 190 px column. Under `sm` the rail becomes a header
            // with the categories as a row of tabs, and the settings get the
            // window's full width.
            className="flex h-full w-full flex-col overflow-hidden bg-background sm:flex-row"
            role="dialog"
            aria-modal="true"
            aria-label={t('chat-only-settings-modal-title')}
          >
            {/* Category rail */}
            <aside className="flex flex-shrink-0 flex-col border-b border-white/[0.06] pt-3 sm:w-[210px] sm:border-b-0 sm:border-r sm:py-3">
              <div className="flex items-center justify-between gap-3 px-4 pb-2">
                <h2 className="text-sm font-semibold text-textPrimary">{t('chat-only-settings-modal-title')}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="-mr-1.5 rounded p-1.5 text-textMuted transition-colors hover:bg-white/[0.06] hover:text-textPrimary sm:hidden"
                  aria-label={t('common-close')}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="px-3 pb-3">
                <div className="relative">
                  <Search
                    size={13}
                    strokeWidth={2.25}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-textMuted"
                  />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t('chat-only-settings-modal-search-placeholder')}
                    className="w-full rounded-md border border-white/[0.06] bg-white/[0.03] py-1.5 pl-7 pr-7 text-[12px] text-textPrimary placeholder:text-textMuted focus:border-white/[0.12] focus:bg-white/[0.05] focus:outline-none"
                  />
                  {searching && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        searchRef.current?.focus();
                      }}
                      aria-label={t('common-clear-search')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-textMuted hover:bg-white/[0.06] hover:text-textPrimary"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
              <nav className="scrollbar-thin grid grid-cols-4 gap-1 px-2 pb-2 sm:block sm:flex-1 sm:space-y-0.5 sm:overflow-y-auto sm:pb-0">
                {TABS.map((meta) => {
                  const Icon = meta.icon;
                  const isActive = meta.id === tab && !searching;
                  return (
                    <button
                      key={meta.id}
                      type="button"
                      onClick={() => selectTab(meta.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex w-full flex-col items-center gap-1.5 rounded-md px-1 py-2 transition-colors sm:flex-row sm:gap-3 sm:px-2 sm:py-1.5 sm:text-left ${
                        isActive
                          ? 'bg-white/[0.06] text-textPrimary'
                          : 'text-textSecondary hover:bg-white/[0.03] hover:text-textPrimary'
                      }`}
                    >
                      <span
                        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md"
                        style={{ background: meta.tint, boxShadow: TILE_BEVEL, border: '1px solid transparent' }}
                      >
                        <Icon size={14} strokeWidth={2.25} className="text-textPrimary" />
                      </span>
                      <span className="text-[12px] font-medium sm:text-[13px]">{t(meta.labelKey)}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Content */}
            <section className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="hidden items-center justify-end px-3 pt-3 sm:flex">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded p-1.5 text-textMuted transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
                  aria-label={t('common-close')}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex items-center gap-3 px-4 pb-5 pt-4 sm:px-6 sm:pt-0">
                <span
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg"
                  style={{
                    background: searching ? 'rgba(180, 180, 195, 0.18)' : activeMeta.tint,
                    boxShadow: HERO_BEVEL,
                    border: '1px solid transparent',
                  }}
                >
                  {searching ? (
                    <Search size={18} strokeWidth={2} className="text-textPrimary" />
                  ) : (
                    <HeroIcon size={18} strokeWidth={2} className="text-textPrimary" />
                  )}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold leading-tight text-textPrimary">
                    {searching ? t('common-search') : t(activeMeta.labelKey)}
                  </h3>
                  <p className="mt-0.5 text-[12px] leading-snug text-textMuted">
                    {searching ? t('chat-only-settings-modal-results-for', { query }) : t(activeMeta.descriptionKey)}
                  </p>
                </div>
              </div>

              {/* layoutScroll: the Badge order list measures its rows against this scroller. */}
              <motion.div layoutScroll ref={contentRef} className="scrollbar-thin flex-1 overflow-y-auto px-4 pb-6 sm:px-6">
                {searching ? (
                  <SettingsSearchResults query={query} results={results} onSelect={handleResultSelect} scoped />
                ) : (
                  <>
                    {tab === 'chat' && <ChatSettings hidePlacement />}
                    {tab === 'theme' && <MultiChatThemePicker />}
                    {tab === 'connections' && <ConnectionsSettings />}
                    {tab === 'panes' && (
                      <SettingsSection label="Mod logs and activity">
                        <SettingsRow
                          title="Collect while hidden"
                          description="Both panels keep recording while they are closed, so opening one shows what you missed."
                          help="Off frees the memory a closed panel uses. It starts empty the next time you open it, and nothing that happened while it was closed is shown."
                          control={
                            <Toggle
                              enabled={keepPanesCollecting}
                              onChange={() => onKeepPanesCollectingChange(!keepPanesCollecting)}
                              ariaLabel={t('settings-row-collect-while-hidden')}
                            />
                          }
                        />
                      </SettingsSection>
                    )}
                  </>
                )}
              </motion.div>
            </section>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
