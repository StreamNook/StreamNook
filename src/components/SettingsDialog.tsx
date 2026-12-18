import { useAppStore } from '../stores/AppStore';
import { IS_MOBILE } from '../utils/platform';
import SectionNav from './settings/SectionNav';
import {
  X,
  ChevronLeft,
  ScrollText,
  User,
  Search,
  LogOut,
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { motion, AnimatePresence } from 'framer-motion';
import { useScrimClose } from './settings/scrimClose';
import { edgeFade, readEdges } from './chat/edgeFade';
// Panels are lazy: exactly one renders at a time, so the whole settings tree
// (the heaviest source directory in the app) stays out of the dialog's chunk
// and each tab loads on first visit (or prefetches on hover/idle while open).
import { lazy, Suspense } from 'react';
import {
  prefetchOverlay,
  prefetchSettingsPage,
  prefetchSettingsSearch,
  settingsPanelLoaders,
} from '../utils/menuPrefetch';
const InterfaceSettings = lazy(settingsPanelLoaders.Interface);
const PlayerSettings = lazy(settingsPanelLoaders.Player);
const ChatSettings = lazy(settingsPanelLoaders.Chat);
const ModerationSettings = lazy(settingsPanelLoaders.Moderation);
const OverlaySettings = lazy(settingsPanelLoaders.Overlay);
const ThemeSettings = lazy(settingsPanelLoaders.Theme);
const IntegrationsSettings = lazy(settingsPanelLoaders.Integrations);
const NotificationsSettings = lazy(settingsPanelLoaders.Notifications);
const AutomationsSettings = lazy(settingsPanelLoaders.Automations);
const SupportSettings = lazy(settingsPanelLoaders.Support);
const ShortcutsSettings = lazy(settingsPanelLoaders.Shortcuts);
const StorageSettings = lazy(settingsPanelLoaders.Storage);
const ProfileSettings = lazy(settingsPanelLoaders.Profile);
const SettingsSearchResults = lazy(settingsPanelLoaders.Search);
import type { SettingsIndexEntry } from './settings/searchIndex';
import { findSettingTarget, flashSettingRow, revealHiddenTarget } from './settings/settingsNavigation';
import {
  PROFILE_META,
  SETTINGS_GROUPS,
  chatSubpageOf,
  pageMeta,
  resolveSettingsTarget,
  type SettingsPageId,
} from './settings/settingsTree';
import { useSettingsWide } from './settings/settingsWide';
import { DISCORD_EDITOR_SECTION, requestDiscordEditor } from './settings/discord/discordEditorRequest';
import { features } from '../features';
import { Tooltip } from './ui/Tooltip';
import { requestChangelog } from '../utils/changelogEvents';
import { SevenTvAvatar } from './SevenTvAvatar';
import { useT } from '../i18n';
import { openPluginTarget } from '../utils/pluginSearch';

const SETTINGS_PAGE_KEY: Record<SettingsPageId, string> = {
  Profile: 'settings-page-profile',
  Player: 'settings-page-player',
  Interface: 'settings-page-interface',
  Theme: 'settings-page-theme',
  'Chat:Layout': 'settings-page-chat-layout',
  'Chat:Events': 'settings-page-chat-events',
  'Chat:Highlights': 'settings-page-chat-highlights',
  'Chat:Input': 'settings-page-chat-input',
  Moderation: 'settings-page-moderation',
  Overlay: 'settings-page-overlay',
  Automations: 'settings-page-automations',
  Notifications: 'settings-page-notifications',
  Shortcuts: 'settings-page-shortcuts',
  Integrations: 'settings-page-integrations',
  Storage: 'settings-page-storage',
  Support: 'settings-page-support',
};

// Canonical bevel recipes live in globals.css as --bevel-tile / --bevel-hero.
const TILE_BEVEL = 'var(--bevel-tile)';
const HERO_BEVEL = 'var(--bevel-hero)';

const SettingsDialog = () => {
  const t = useT();
  // Actions without a subscription (stable for the store's lifetime); state
  // through a shallow-compared selector so unrelated store writes (toasts,
  // viewer counts) stop re-rendering the dialog.
  const { closeSettings, signOutActiveAccount } = useAppStore.getState();
  const {
    isSettingsOpen,
    settingsInitialTab,
    settingsInitialSection,
    settingsInitialRow,
    settingsNavSeq,
    isAuthenticated,
    currentUser,
    settings,
  } = useAppStore(
    useShallow((s) => ({
      isSettingsOpen: s.isSettingsOpen,
      settingsInitialTab: s.settingsInitialTab,
      settingsInitialSection: s.settingsInitialSection,
      settingsInitialRow: s.settingsInitialRow,
      settingsNavSeq: s.settingsNavSeq,
      isAuthenticated: s.isAuthenticated,
      currentUser: s.currentUser,
      settings: s.settings,
    })),
  );
  const [activePage, setActivePage] = useState<SettingsPageId>('Player');
  // Mobile drill-down: false shows the tab list full-screen, true shows the
  // selected tab's content with a back button. Desktop ignores this and keeps
  // both panes side by side.
  const [mobileDrilledIn, setMobileDrilledIn] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [signOutConfirm, setSignOutConfirm] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const cancelScrollRef = useRef<(() => void) | null>(null);
  const lastHandledSeqRef = useRef<number>(0);
  // Closes only for a press that began and ended on the backdrop: a badge row
  // dragged out of the dialog and dropped there leaves Settings open.
  const scrim = useScrimClose(closeSettings);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeMeta = pageMeta(activePage);
  const HeroIcon = activeMeta.icon;
  const profileActive = activePage === 'Profile';
  const activeChatPage = chatSubpageOf(activePage);
  const searching = searchQuery.trim().length > 0;
  // Default to the compact centered window. Users can opt into a full-page
  // layout that fills the entire app via Interface › Settings Window, giving
  // long tabs more room and less scrolling.
  const compactWindow = settings.compact_settings_window !== false;
  // Profile > Customize grows like the Overlay studio, so a wall of cosmetics
  // gets room.
  // The open tab asked for room (Profile > Customize, Chat with its live
  // preview column); it then draws its own section rail beside the preview.
  const tabWide = useSettingsWide();

  // Deep-link scroll. Panels mount lazily, so the target section may not exist
  // yet on the first frames; poll by rAF (2s cap) until it does, then apply the
  // same pinned-header (data-settings-sticky) compensation as before. Sync
  // mounts resolve on the first attempt, matching the old double-rAF timing.
  // The page can still be changing height while it scrolls: a freshly opened
  // tab's sections above the target finish drawing (previews, pickers, art),
  // so a scroll aimed once ended a section or two past it (a search for "/me"
  // landed on Links, below the @name style row it named). When the scroll
  // stops, the row is measured again and the scroll corrected, a few times at
  // most, and never once the reader scrolls or presses a key themselves.
  const settleOn = (container: HTMLElement, el: HTMLElement, offBy: () => number): (() => void) => {
    let corrections = 0;
    let stopped = false;
    const deadline = performance.now() + 3000;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      window.clearTimeout(fallbackTimer);
      container.removeEventListener('scrollend', onSettled);
      container.removeEventListener('wheel', stop);
      container.removeEventListener('pointerdown', stop);
      container.removeEventListener('keydown', stop);
    };
    function onSettled() {
      if (stopped) return;
      const off = offBy();
      if (!el.isConnected || Math.abs(off) <= 6 || corrections >= 3 || performance.now() > deadline) {
        stop();
        return;
      }
      corrections += 1;
      container.scrollBy({ top: off, behavior: 'smooth' });
    }
    container.addEventListener('scrollend', onSettled);
    container.addEventListener('wheel', stop, { passive: true });
    container.addEventListener('pointerdown', stop);
    container.addEventListener('keydown', stop);
    // A target already in place scrolls nowhere, so no scrollend comes; and a
    // page that grows after the scroll stopped sends none either. Look once
    // more a second in (mid-scroll, a correction just re-aims the same scroll).
    const fallbackTimer = window.setTimeout(() => {
      if (corrections === 0) onSettled();
    }, 1000);
    return stop;
  };

  const cancelActiveScroll = () => {
    cancelScrollRef.current?.();
    cancelScrollRef.current = null;
  };

  const scrollToSection = (sectionId: string, entry?: SettingsIndexEntry) => {
    cancelActiveScroll();
    let cancelled = false;
    let rafId: number | null = null;
    let stopSettle: (() => void) | null = null;
    const start = performance.now();

    const cancel = () => {
      cancelled = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      stopSettle?.();
    };
    cancelScrollRef.current = cancel;

    const attempt = () => {
      if (cancelled) return;
      // A search hit names a row: land on the row itself and flash it, since a
      // section can run to dozens of rows. A plain deep link names a section.
      const el = entry ? findSettingTarget(contentRef.current, entry) : document.getElementById(sectionId);
      // In a section the overlay builder's tabs keep closed: open it, measure
      // on the next frame.
      if (el && revealHiddenTarget(el)) {
        if (performance.now() - start < 2000) rafId = requestAnimationFrame(attempt);
        return;
      }
      if (el && contentRef.current) {
        if (entry) flashSettingRow(el);
        const container = contentRef.current;
        const offBy = () => {
          const sticky = container.querySelector('[data-settings-sticky]');
          const stickyOffset = sticky ? sticky.getBoundingClientRect().height : 0;
          return el.getBoundingClientRect().top - container.getBoundingClientRect().top - 8 - stickyOffset;
        };
        container.scrollBy({ top: offBy(), behavior: 'smooth' });
        stopSettle = settleOn(container, el, offBy);
        return;
      }
      if (performance.now() - start < 2000) rafId = requestAnimationFrame(attempt);
    };
    rafId = requestAnimationFrame(() => {
      if (!cancelled) rafId = requestAnimationFrame(attempt);
    });
  };

  const selectPage = (page: SettingsPageId) => {
    cancelActiveScroll();
    setSearchQuery('');
    setActivePage(page);
    if (contentRef.current) {
      contentRef.current.scrollTo({ top: 0 });
    }
  };

  const handleResultSelect = (entry: SettingsIndexEntry) => {
    cancelActiveScroll();
    setSearchQuery('');
    if (entry.plugin) {
      openPluginTarget(entry.plugin);
      return;
    }
    const target = resolveSettingsTarget(entry.tab, entry.section, entry.sectionId);
    setActivePage(target.page);
    if (entry.sectionId === DISCORD_EDITOR_SECTION && features.discordRpc) {
      // Its rows live in the Discord Status editor, opened over the tab.
      requestDiscordEditor(entry.title);
      return;
    }
    scrollToSection(target.scrollSectionId ?? '', entry);
  };

  // Unified deep-link handler keyed off the monotonic settingsNavSeq counter:
  // runs once per openSettings(...) call, handles repeat deep links while open,
  // never hijacks later manual sidebar clicks, and scrolls back to top when a
  // merged tab's top half (Keybindings or Cache) is requested while already open.
  useEffect(() => {
    if (!isSettingsOpen) {
      cancelActiveScroll();
      queueMicrotask(() => {
        setActivePage('Player');
        setMobileDrilledIn(false);
        setSearchQuery('');
        setSignOutConfirm(false);
      });
      return;
    }
    if (settingsNavSeq === lastHandledSeqRef.current) return;

    let live = true;
    const isRowDeepLink = Boolean(settingsInitialRow && !settingsInitialRow.startsWith('rule:'));

    queueMicrotask(() => {
      if (!live) return;
      lastHandledSeqRef.current = settingsNavSeq;
      setSearchQuery('');
      if (isRowDeepLink && settingsInitialRow) {
        // A link in the update notes names a row: land on it the way a search hit
        // does. Skip fallback section scrolling so two settleOn loops never fight.
        void import('./settings/searchIndex').then(({ findSettingsEntry }) => {
          const entry = findSettingsEntry(settingsInitialRow, settingsInitialTab);
          if (live && entry) {
            handleResultSelect(entry);
          } else if (live) {
            const fallback = resolveSettingsTarget(settingsInitialTab, undefined, settingsInitialSection);
            setActivePage(fallback.page);
            if (fallback.scrollSectionId) scrollToSection(fallback.scrollSectionId);
          }
        });
        return;
      }

      const resolved = resolveSettingsTarget(settingsInitialTab, undefined, settingsInitialSection);
      setActivePage(resolved.page);
      if (IS_MOBILE && settingsInitialTab) setMobileDrilledIn(true);
      if (resolved.scrollSectionId) {
        scrollToSection(resolved.scrollSectionId);
      } else {
        cancelActiveScroll();
        contentRef.current?.scrollTo({ top: 0 });
      }
    });

    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSettingsOpen, settingsNavSeq]);

  useEffect(() => () => cancelActiveScroll(), []);

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTo({ top: 0 });
    }
  }, [activePage, searching]);

  return (
    <AnimatePresence>
      {isSettingsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[52px]"
          {...scrim}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className={`liquid-glass-panel flex overflow-hidden ${
              IS_MOBILE
                // A phone has no room for a floating dialog with a 240px rail
                // beside a content pane: the pane collapses to ~180px and every
                // word wraps onto its own line. Go full-screen and drill down
                // instead (list of tabs -> tap -> content with a back button).
                ? 'w-full h-full'
                : !compactWindow
                // Opt-in full-page (Interface › Settings Window) fills the window
                // edge to edge for every tab.
                ? 'w-full h-full'
                : activePage === 'Overlay' || activeChatPage !== null || tabWide
                  // The Overlay builder is a design studio: fill nearly the whole
                  // window (so the live preview + all controls fit at once, no
                  // scrolling) with only a thin uniform margin. NO max cap — it
                  // scales with the screen so the preview always fits. Still inset
                  // + rounded, so its corners never poke the app's window frame.
                  // max-w/h are set (not omitted) so the grow/shrink eases the
                  // CONSTRAINT too — a max-* going to/from `none` can't animate and
                  // would snap the size abruptly.
                  ? 'w-[calc(100vw-1.5rem)] h-[calc(100vh-1.5rem)] max-w-[100vw] max-h-[100vh]'
                  : 'w-[94vw] md:w-[90vw] lg:w-[86vw] xl:w-[82vw] max-w-[1480px] h-[90vh] max-h-[980px]'
            }`}
            // Rounded in every floating mode (including the larger Overlay studio),
            // so switching tabs only eases the SIZE, never sharpens the corners.
            // Only the explicit full-page mode drops to 0 to fill edge to edge
            // without revealing blurred backdrop wedges at the corners. Explicit
            // 12<->0 (not undefined) gives the radius a defined start/end so it
            // eases symmetrically both ways.
            //
            // Scope the transition to the SIZE properties with a snappy ease-out
            // (quint): the shared `.liquid-glass-panel` uses `transition: all`,
            // which drags the 96px backdrop-filter into every resize frame and
            // makes the grow/shrink stutter. Animating only size + radius keeps it
            // smooth and snappy.
            style={{
              borderRadius: compactWindow ? 12 : 0,
              transition: ['width', 'height', 'max-width', 'max-height', 'border-radius']
                .map((p) => `${p} 0.4s cubic-bezier(0.22, 1, 0.36, 1)`)
                .join(', '),
            }}
          >
            <aside
              className={`flex flex-col border-r border-borderSubtle py-3 ${
                IS_MOBILE
                  // Drill-down step 1: the tab list owns the whole screen. Once a
                  // tab is picked it steps aside for the content pane.
                  ? `w-full flex-shrink ${mobileDrilledIn ? 'hidden' : ''}`
                  : 'w-[240px] flex-shrink-0'
              }`}
              style={IS_MOBILE ? { paddingTop: 'var(--sn-safe-top)' } : undefined}
            >
              <div className="px-2">
                {/* Who you are, as one object rather than a nav row that happens
                    to have a face on it. It holds both the identity and the
                    sign-out, so the glaze goes on the ROW: a chip with a button
                    inside it, not two controls sitting next to each other. */}
                <div className="glaze-inset glaze-chip flex items-center gap-1 bg-white/[0.10] p-1.5">
                  <button
                    type="button"
                    onMouseEnter={() => prefetchSettingsPage('Profile')}
                    onFocus={() => prefetchSettingsPage('Profile')}
                    onClick={() => {
                      selectPage('Profile');
                      if (IS_MOBILE) setMobileDrilledIn(true);
                    }}
                    className={`flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2 text-left transition-colors ${
                      profileActive && !searching
                        ? 'bg-textPrimary/[0.08] text-textPrimary'
                        : 'text-textSecondary hover:bg-textPrimary/[0.05] hover:text-textPrimary'
                    }`}
                  >
                    {isAuthenticated && currentUser?.profile_image_url ? (
                      <SevenTvAvatar
                        cosmeticsId={currentUser.user_id}
                        px={32}
                        // Twitch returns the upload at variants like
                        // {id}-profile_image-{size}x{size}.png. Force the
                        // 300x300 variant so a 32-px render has plenty of
                        // source pixels to downscale cleanly. The regex is a
                        // no-op if the URL doesn't match that shape.
                        src={currentUser.profile_image_url.replace(
                          /-(28x28|50x50|70x70|150x150)\./,
                          '-300x300.',
                        )}
                        alt=""
                        width={32}
                        height={32}
                        className="h-8 w-8 flex-shrink-0 rounded-full object-cover ring-1 ring-white/10"
                        // translateZ lifts the avatar to its own compositor
                        // layer so the parent liquid-glass-panel's heavy
                        // backdrop-filter doesn't soften the render.
                        // image-rendering hint nudges Chromium toward a
                        // crisper downscale algorithm at this aggressive ratio.
                        style={{
                          transform: 'translateZ(0)',
                          imageRendering: '-webkit-optimize-contrast' as unknown as 'auto',
                        }}
                      />
                    ) : (
                      <span
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full"
                        style={{
                          background: PROFILE_META.tint,
                          boxShadow: TILE_BEVEL,
                          border: '1px solid transparent',
                        }}
                      >
                        <User size={14} strokeWidth={2.25} className="text-textPrimary" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium text-textPrimary">
                        {isAuthenticated && currentUser
                          ? currentUser.display_name || currentUser.login
                          : t('settings-not-signed-in')}
                      </div>
                      <div className="truncate text-[11px] text-textMuted">
                        {isAuthenticated && currentUser
                          ? `@${currentUser.login}`
                          : t('setup-sign-in-twitch')}
                      </div>
                    </div>
                  </button>

                  {/* Quick sign-out for the active account, sitting next to the
                      identity pill. Two-step confirm (matching the Accounts
                      panel) so a misclick beside the Profile nav can't sign you
                      out. signOutActiveAccount promotes a linked account if one
                      exists, else fully signs out. */}
                  {isAuthenticated && currentUser &&
                    (signOutConfirm ? (
                      <div className="flex flex-shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setSignOutConfirm(false)}
                          className="rounded-md px-2 py-1 text-[11px] text-textMuted transition-colors hover:bg-white/[0.05] hover:text-textPrimary"
                        >
                          {t('common-cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSignOutConfirm(false);
                            void signOutActiveAccount();
                            closeSettings();
                          }}
                          className="rounded-md px-2 py-1 text-[11px] font-medium text-red-400 transition-colors hover:bg-red-500/10"
                        >
                          {t('settings-sign-out')}
                        </button>
                      </div>
                    ) : (
                      <Tooltip content={t('settings-sign-out')} side="bottom">
                        <button
                          type="button"
                          onClick={() => setSignOutConfirm(true)}
                          aria-label={t('settings-sign-out')}
                          className="flex-shrink-0 rounded-md p-1.5 text-textMuted transition-colors hover:bg-red-500/10 hover:text-red-400"
                        >
                          <LogOut size={15} />
                        </button>
                      </Tooltip>
                    ))}
                </div>
              </div>
              <div className="my-3 mx-4 border-b border-borderSubtle" />
              <div className="px-3 pb-3">
                <div className="relative">
                  <Search
                    size={13}
                    strokeWidth={2.25}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-textMuted"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => prefetchSettingsSearch()}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('settings-search-placeholder')}
                    className="w-full rounded-md border border-textPrimary/[0.10] bg-textPrimary/[0.04] py-1.5 pl-7 pr-7 text-[12px] text-textPrimary placeholder:text-textMuted focus:border-textPrimary/[0.20] focus:bg-textPrimary/[0.06] focus:outline-none"
                  />
                  {searching && (
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        searchInputRef.current?.focus();
                      }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-textMuted hover:bg-textPrimary/[0.08] hover:text-textPrimary"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                {!IS_MOBILE && (
                <p className="mt-1.5 whitespace-nowrap px-0.5 text-[10.5px] leading-4 text-textMuted">
                  <kbd className="sn-keycap sn-keycap--xs">Ctrl</kbd>{' '}
                  <kbd className="sn-keycap sn-keycap--xs">K</kbd> {t('settings-search-hint')}
                </p>
                )}
              </div>
              <nav
                aria-label={t('settings-dialog-sections')}
                className="scrollbar-thin flex-1 overflow-y-auto px-2 pb-2"
              >
                {SETTINGS_GROUPS.map((group) => (
                  <div key={group.id} className="pt-3.5 first:pt-1">
                    <div className="px-2 pb-1.5">
                      <span className="text-[10.5px] font-semibold uppercase tracking-[0.11em] text-textMuted/80">
                        {t.or(`settings-group-${group.id}`, group.label)}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {group.pages.map((page) => {
                        const Icon = page.icon;
                        const isActive = activePage === page.id && !searching;
                        return (
                          <button
                            key={page.id}
                            type="button"
                            onMouseEnter={() => prefetchSettingsPage(page.id)}
                            onFocus={() => prefetchSettingsPage(page.id)}
                            onClick={() => {
                              selectPage(page.id);
                              if (IS_MOBILE) setMobileDrilledIn(true);
                            }}
                            className={`flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors ${
                              isActive
                                ? 'bg-textPrimary/[0.09] text-textPrimary shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-text-primary)_8%,transparent)]'
                                : 'text-textSecondary hover:bg-textPrimary/[0.05] hover:text-textPrimary'
                            }`}
                          >
                            <span
                              className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md"
                              style={{
                                background: page.tint,
                                boxShadow: TILE_BEVEL,
                                border: '1px solid transparent',
                              }}
                            >
                              <Icon size={14} strokeWidth={2.25} className="text-textPrimary" />
                            </span>
                            <span className="truncate text-[13px] font-medium">
                              {t.or(SETTINGS_PAGE_KEY[page.id], page.label)}
                            </span>
                          </button>
                        );
                      })}
                      {/* Not a tab: the changelog is one popup, the same one that opens
                          after an update, so it opens over Settings rather than
                          being a second copy of it in here. */}
                      {group.id === 'app' && (
                        <button
                          type="button"
                          onMouseEnter={() => prefetchOverlay('changelog')}
                          onFocus={() => prefetchOverlay('changelog')}
                          onClick={() => requestChangelog()}
                          className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-textSecondary transition-colors hover:bg-textPrimary/[0.05] hover:text-textPrimary"
                        >
                          <span
                            className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md"
                            style={{
                              background: 'rgba(225, 195, 130, 0.20)',
                              boxShadow: TILE_BEVEL,
                              border: '1px solid transparent',
                            }}
                          >
                            <ScrollText size={14} strokeWidth={2.25} className="text-textPrimary" />
                          </span>
                          <span className="truncate text-[13px] font-medium">{t('settings-changelog')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </nav>
            </aside>

            <section
              className={`flex min-w-0 flex-1 flex-col ${
                IS_MOBILE && !mobileDrilledIn ? 'hidden' : ''
              }`}
              style={IS_MOBILE ? { paddingTop: 'var(--sn-safe-top)' } : undefined}
            >
              <div
                className={`flex items-center px-3 pt-3 ${
                  IS_MOBILE ? 'justify-between' : 'justify-end'
                }`}
              >
                {/* Drill-down back. Without it the only way out of a tab on a
                    phone is to close Settings entirely and reopen. */}
                {IS_MOBILE && (
                  <button
                    onClick={() => setMobileDrilledIn(false)}
                    className="-ml-1 flex items-center gap-1 rounded px-2 py-1.5 text-[13px] text-textSecondary"
                    data-sn-touch
                  >
                    <ChevronLeft size={18} />
                    {t('nav-settings')}
                  </button>
                )}
                <Tooltip content={t('common-close')} delay={200} side="bottom">
                  <button
                    onClick={closeSettings}
                    className="rounded p-1.5 text-textMuted transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
                  >
                    <X size={16} />
                  </button>
                </Tooltip>
              </div>

              <div className="flex items-center gap-3 px-8 pb-3 pt-0">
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
                  <h2 className="text-[15px] font-semibold leading-tight text-textPrimary">
                    {searching ? (
                      t('settings-search-title')
                    ) : (
                      <>
                        {activeMeta.parentLabel && (
                          <span className="font-normal text-textMuted">
                            {activeMeta.parentLabel === 'Chat' ? t('settings-page-chat') : activeMeta.parentLabel} /{' '}
                          </span>
                        )}
                        {t.or(SETTINGS_PAGE_KEY[activeMeta.id], activeMeta.label)}
                      </>
                    )}
                  </h2>
                  <p className="mt-0.5 truncate text-[11px] text-textMuted">
                    {searching
                      ? t('settings-search-results-for', { query: searchQuery })
                      : t.or(`${SETTINGS_PAGE_KEY[activeMeta.id]}-desc`, activeMeta.description)}
                  </p>
                </div>
                {/* Portal target for tab-specific actions. Tabs that want
                    to surface controls in the dialog hero (e.g. Profile's
                    share buttons) render into this slot via createPortal.
                    ml-auto pushes it to the right edge of the hero flex
                    row so it sits opposite the icon+title block, NOT
                    inside the scrolling content pane below. */}
                <div
                  id="settings-hero-actions"
                  className="ml-auto flex items-center gap-1"
                />
              </div>

              {/* layoutScroll: a Reorder list inside (Badge order) measures its
                  rows against this scroller while it auto-scrolls a drag. */}
              <motion.div
                layoutScroll
                ref={contentRef}
                style={edgeFade({ top: scrolled, bottom: false })}
                onScroll={(e) => setScrolled(readEdges(e.currentTarget).top)}
                className="scrollbar-thin flex-1 overflow-y-auto px-8 pb-8 [scrollbar-gutter:stable]"
              >
               <div className="flex items-start gap-8">
                <div className="min-w-0 flex-1">
                <Suspense
                  fallback={
                    <div className="flex h-full items-center justify-center">
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-textSecondary/40 border-t-textSecondary" />
                    </div>
                  }
                >
                {searching ? (
                  <SettingsSearchResults
                    query={searchQuery}
                    onSelect={handleResultSelect}
                  />
                ) : (
                  <>
                    {activePage === 'Profile' && <ProfileSettings />}
                    {activePage === 'Interface' && <InterfaceSettings />}
                    {activePage === 'Player' && <PlayerSettings />}
                    {activeChatPage !== null && <ChatSettings page={activeChatPage} />}
                    {activePage === 'Moderation' && <ModerationSettings />}
                    {activePage === 'Overlay' && <OverlaySettings />}
                    {activePage === 'Theme' && <ThemeSettings />}
                    {activePage === 'Integrations' && <IntegrationsSettings />}
                    {activePage === 'Notifications' && <NotificationsSettings />}
                    {activePage === 'Automations' && <AutomationsSettings />}
                    {activePage === 'Shortcuts' && <ShortcutsSettings />}
                    {activePage === 'Storage' && <StorageSettings />}
                    {activePage === 'Support' && <SupportSettings />}
                  </>
                )}
                </Suspense>
                </div>
                {/* Section rail: sticky beside the panel, spring indicator
                    follows the section being read (settings/SectionNav). */}
                {/* The overlay builder draws its own rail beside its controls. */}
                {/* Profile > Customize draws its own beside its chat preview. Chat
                    keeps this one: its sections run longer than the column has room. */}
                <SectionNav containerRef={contentRef} tabKey={activePage} hidden={searching || activePage === 'Overlay' || (activePage === 'Profile' && tabWide)} />
               </div>
              </motion.div>
            </section>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SettingsDialog;
