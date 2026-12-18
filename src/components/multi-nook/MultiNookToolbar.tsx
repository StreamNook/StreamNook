import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useDroppable, useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { isGridVisible, usemultiNookStore } from '../../stores/multiNookStore';
import { useTutorialStore } from '../../stores/tutorialStore';
import { makeKey } from '../../utils/providerKey';
import { GRID_PICKER_PROVIDERS, gridRefusal, type ProviderId } from '../../types/providers';
import { Plus, Maximize2, Minimize2, MessageSquare, MessageSquareOff, Loader2, X, ArrowLeft, RefreshCcw, ShieldCheck, Search, Radio, Volume2, VolumeX, Eye, EyeOff } from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';
import { useAppStore } from '../../stores/AppStore';
import { ChannelItem, useChannelSearch, itemKey, parseTypedChannel, isWatchUrl } from './channelSearch';
import { ChannelResultRow } from './ChannelResultRow';
import MultiNookPresets from './MultiNookPresets';
import MultiNookLayoutPicker from './MultiNookLayoutPicker';
import { alignTiles } from './tileSync';
import { IS_MOBILE } from '../../utils/platform';
import { NookStreamTabs } from './NookStreamTabs';
import { tuckSlideStyle, useTuckHold } from './tuckReveal';
import { useT } from '../../i18n';
import { Rich } from '../../i18n/Rich';

/** The toolbar tucked away ("Make room for chat"): it slides over the top of the stage instead of taking a row. */
export interface ToolbarTuck {
  shown: boolean;
  /** The toolbar's top in stage coordinates (`toolbarPlacement`). */
  top: number;
  /** The dock band's top (`dockBandPlacement`). */
  dockTop: number;
  /** False for the first hidden frame, so opening never shows the toolbar sliding away. */
  animate: boolean;
}

interface MultiNookToolbarProps {
  isDragging?: boolean;
  dockDropId?: string;
  dockedPrefix?: string;
  /** Shift an untucked toolbar down by the titlebar height while an auto-hidden
   *  TitleBar is revealed, so the two bars never overlap or steal clicks (SN-927/928/884). */
  clearTitleBar?: boolean;
  tuck?: ToolbarTuck;
  /** The sliding part while tucked. */
  tuckSlideRef?: React.Ref<HTMLDivElement>;
}

const MultiNookToolbar: React.FC<MultiNookToolbarProps> = ({
  isDragging = false,
  dockDropId = 'dock-drop-zone',
  dockedPrefix = 'docked::',
  clearTitleBar = false,
  tuck,
  tuckSlideRef,
}) => {
  const t = useT();
  const {
    slots,
    addSlot,
    isChatHidden,
    toggleChatHidden,
    toggleMultiNook,
    resyncAllSlots,
    isAllMuted,
    toggleAllMuted,
    maximizedSlotId,
    pipOverlaysHidden,
    togglePipOverlaysHidden,
  } = usemultiNookStore(
    useShallow((s) => ({
      slots: s.slots,
      addSlot: s.addSlot,
      isChatHidden: s.isChatHidden,
      toggleChatHidden: s.toggleChatHidden,
      toggleMultiNook: s.toggleMultiNook,
      resyncAllSlots: s.resyncAllSlots,
      isAllMuted: s.isAllMuted,
      toggleAllMuted: s.toggleAllMuted,
      maximizedSlotId: s.maximizedSlotId,
      pipOverlaysHidden: s.pipOverlaysHidden,
      togglePipOverlaysHidden: s.togglePipOverlaysHidden,
    })),
  );
  const minimizedSlots = slots.filter(s => s.isMinimized);
  const poppedOutSlots = slots.filter(s => s.poppedOut);
  const visibleCount = slots.filter(isGridVisible).length;
  const isMaximizing = maximizedSlotId != null && slots.some((s) => s.id === maximizedSlotId && isGridVisible(s));
  const { isDocked: isTutorialDocked, setIsDocked: setTutorialDocked } = useTutorialStore();

  const showModLogs = useAppStore((s) => s.settings.show_mod_logs ?? false);
  const layoutMode = useAppStore((s) => s.settings.multi_nook_layout?.mode ?? 'grid');
  const sliced = layoutMode === 'sliced' && !isMaximizing && visibleCount > 0;
  const toggleModLogs = useCallback(() => {
    const st = useAppStore.getState();
    st.updateSettings({ ...st.settings, show_mod_logs: !(st.settings.show_mod_logs ?? false) });
  }, []);

  const { setNodeRef: setDockRef, isOver } = useDroppable({ id: dockDropId });

  // --- Add Channel Search (collapsible panel) ---
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  useTuckHold(isSearchOpen);
  const [isAdding, setIsAdding] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  // Channels already visible in the grid, excluded from every list so you can't add a
  // duplicate. Docked or popped-out slots stay searchable so picking them restores or
  // focuses them instead of dead-ending on "already in the view" (SN-543).
  //
  // Deliberately NOT wrapped in useMemo: react-hooks/preserve-manual-memoization
  // rejects memoizing on `slots` here and is an error in this repo, so a fresh
  // Set per render is the shape the lint allows.
  const existingKeys = new Set(
    slots.filter(isGridVisible).map((s) => makeKey(s.provider ?? 'twitch', s.channelLogin)),
  );

  // Shared finder: live following + debounced multi-platform search + keyboard nav.
  const {
    searchInput,
    setSearchInput,
    query,
    isSearching,
    followingItems,
    offlineItems,
    searchItems,
    visibleItems,
    followedCount,
    highlightIndex,
    setHighlightIndex,
    listRef,
    refreshFollowing,
    reset: resetSearch,
    // An offline channel is a tile too: it shows its offline card, keeps its
    // chat, and starts playing when the channel goes live.
  } = useChannelSearch({
    excludeKeys: existingKeys,
    providers: GRID_PICKER_PROVIDERS,
    includeOffline: true,
    active: isSearchOpen,
  });

  // Focus input when the panel opens, and refresh the live-following list so it's
  // current the moment the panel appears.
  useEffect(() => {
    if (isSearchOpen) {
      refreshFollowing();
      // Not on a handheld: focusing here raises the keyboard before it is wanted
      // (on a second screen it also swallows the first tap in the list).
      if (IS_MOBILE) return;
      // Small delay for the expand animation to start
      const focusTimer = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 80);
      return () => clearTimeout(focusTimer);
    }
  }, [isSearchOpen, refreshFollowing]);

  const closeSearch = () => {
    setIsSearchOpen(false);
    resetSearch();
  };

  // Click outside to close. Inlines the close behaviour (rather than depending on
  // the unmemoized closeSearch) so the listener only re-binds when the panel
  // opens/closes; resetSearch is stable from the hook.
  useEffect(() => {
    if (!isSearchOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
        resetSearch();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isSearchOpen, resetSearch]);

  const handleSelectItem = async (item: ChannelItem) => {
    if (!item.login) return;
    setIsAdding(true);
    await addSlot(item.login, item.provider ?? 'twitch');
    closeSearch();
    setIsAdding(false);
  };

  const pastedUrl = isWatchUrl(searchInput);
  const parsedTyped = query ? parseTypedChannel(searchInput) : null;
  const typedKey = parsedTyped ? makeKey(parsedTyped.provider, parsedTyped.channel) : null;
  const typedAlreadyInGrid = Boolean(typedKey && existingKeys.has(typedKey));
  const typedExistingSlot = typedKey
    ? slots.find((s) => makeKey(s.provider ?? 'twitch', s.channelLogin) === typedKey) ?? null
    : null;
  const directTyped =
    parsedTyped &&
    typedKey &&
    !typedAlreadyInGrid &&
    (!isSearching || pastedUrl) &&
    !gridRefusal(parsedTyped.provider, t) &&
    !visibleItems.some((it) => itemKey(it) === typedKey)
      ? parsedTyped
      : null;
  const totalNavigable = visibleItems.length + (directTyped ? 1 : 0);

  const handleAddDirectTyped = async (typed: { provider: ProviderId; channel: string }) => {
    if (isAdding) return;
    setIsAdding(true);
    await addSlot(typed.channel, typed.provider);
    closeSearch();
    setIsAdding(false);
  };

  const handleKeyDown = async (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSearch();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex(i => Math.min(i + 1, Math.max(totalNavigable - 1, 0)));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex(i => Math.max(i - 1, 0));
      return;
    }
    if (e.key === 'Enter') {
      if (isAdding) return;
      if (pastedUrl && parsedTyped) {
        e.preventDefault();
        await handleAddDirectTyped(parsedTyped);
        return;
      }
      if (directTyped && highlightIndex === visibleItems.length) {
        e.preventDefault();
        await handleAddDirectTyped(directTyped);
        return;
      }
      const target = visibleItems[highlightIndex];
      if (target) {
        e.preventDefault();
        await handleSelectItem(target);
      } else if (searchInput.trim() && !isSearching) {
        // Fallback for a channel the search did not surface. Typed text carries no
        // platform, so it is read through parseTypedChannel: a bare name is
        // Twitch, and the app's own `kick:xqc` form adds a Kick channel instead
        // of a Twitch channel literally named "kick:xqc".
        const typed = parseTypedChannel(searchInput);
        if (!typed) {
          useAppStore.getState().addToast(t('multi-nook-toolbar-not-a-channel', { input: searchInput.trim() }), 'info');
          return;
        }
        e.preventDefault();
        await handleAddDirectTyped(typed);
      }
    }
  };

  /* The strip that carries MultiNook's own controls.

          It paints NOTHING. It used to be a full-bleed `bg-surface/50` row with a
          hard bottom border, which put a second horizontal bar in the old visual
          language directly beneath the floating, glazed title bar: a
          double-decker, with the lower deck flat and bordered. What reads as a
          bar here is now only the two glaze clusters, in exactly the material
          the title bar 40px above wears, floating over the app background.

          It still RESERVES its height, and that is deliberate rather than
          leftover. A tile's own chrome is anchored to the top of the tile
          (identity on the left, follow/spotlight/dock/close on the right), so
          clusters hovering over the first row would sit on top of the very
          controls the pointer went there for. Reserving the strip costs 44px of
          grid and buys no collision anywhere; see StreamNook_Floating_Title_Bar
          for the same decision taken the other way, one level up, where nothing
          was underneath to collide with.

          Also still the dock drop zone: the whole strip accepts a dragged tile,
          which is where the gesture has always been aimed.

          Tucked, it reserves nothing: it slides over the top of the stage, its
          empty middle lets the pointer through to the tiles, and the drop zone
          is a fixed band beside it, never inside the sliding part, so a drag
          measures it where it really is. */
  const strip = (
      <div
        ref={tuck ? undefined : setDockRef}
        className={`nook-toolbar relative h-11 bg-transparent px-3 max-[400px]:px-2 max-[400px]:!gap-x-1.5 ${tuck || clearTitleBar ? 'pointer-events-none' : ''}`}
      >
        {/* Leaving the grid, either way round: Browse keeps every tile playing
            behind Home, Exit stops them. Two ways out of one surface, so they
            share a cluster and a hairline separates them. */}
        <div className="flex justify-self-start">
          <div
            data-tuck-slide={clearTitleBar ? '' : undefined}
            className="chrome-glaze titlebar-icon-group shrink-0 pointer-events-auto"
          >
            {slots.length > 0 ? (
              <>
                <Tooltip content={t('multi-nook-toolbar-browse-tip')} delay={200} side="bottom">
                  <button
                    onClick={() => useAppStore.getState().toggleHome()}
                    className="titlebar-icon-btn gap-1.5 !px-2.5"
                  >
                    <ArrowLeft size={16} />
                    <span className="text-[12.5px] font-semibold max-[600px]:hidden">{t('multi-nook-toolbar-browse')}</span>
                  </button>
                </Tooltip>
                <span className="mx-0.5 h-4 w-px bg-borderSubtle" aria-hidden />
                <Tooltip content={t('multi-nook-toolbar-exit-stop-tip')} delay={200} side="bottom">
                  <button
                    onClick={toggleMultiNook}
                    className="titlebar-icon-btn hover:!text-error hover:!bg-error/10"
                  >
                    <X size={16} />
                  </button>
                </Tooltip>
              </>
            ) : (
              <Tooltip content={t('multi-nook-toolbar-leave-tip')} delay={200} side="bottom">
                <button
                  onClick={toggleMultiNook}
                  className="titlebar-icon-btn gap-1.5 !px-2.5 group hover:!text-error hover:!bg-error/10"
                >
                  <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" />
                  <span className="text-[12.5px] font-semibold">{t('multi-nook-toolbar-exit')}</span>
                </button>
              </Tooltip>
            )}
          </div>

        </div>

        <div className="flex min-w-0 justify-center">
          <NookStreamTabs
            dockedPrefix={dockedPrefix}
            landing={!isDragging || tuck ? 'none' : isOver ? 'over' : 'ready'}
            clearTitleBar={clearTitleBar}
          />
          {slots.length === 0 && isTutorialDocked && (
            <div
              data-tuck-slide={clearTitleBar ? '' : undefined}
              className="flex items-center gap-2 flex-1 overflow-x-auto scrollbar-none mask-edges py-1 pointer-events-auto"
            >
                <TutorialDockPill onUndock={() => setTutorialDocked(false)} />
              </div>
          )}
        </div>

        {/* Everything that acts ON the grid, in one cluster wearing the title
            bar's material. Three jobs, hairline-separated in the order you reach
            for them: put a stream in (add, presets), fix the streams that are in
            (resync, mute all), decide what is shown beside them (mod logs,
            chat). The cluster is one surface so the eleven-ish controls read as
            a toolkit rather than as a row of loose buttons. */}
        {/* A phone has no room for the field and the buttons at once. */}
        <div
          data-tuck-slide={clearTitleBar ? '' : undefined}
          className={`chrome-glaze titlebar-icon-group relative z-30 justify-self-end pointer-events-auto max-[400px]:!gap-0 max-[400px]:[&_.titlebar-icon-btn]:!min-w-[28px] max-[400px]:[&_.titlebar-icon-btn]:!px-1 ${isSearchOpen ? 'max-[600px]:[&>*:not(:first-child)]:hidden' : ''}`}
        >
          {/* Add Stream — Collapsible search */}
          {/* On a phone the list hangs from the whole cluster: hung from this
              button it ran off the left edge. */}
          <div ref={searchContainerRef} className="relative max-[600px]:static">
            {/* Collapsed, this is one more icon in the cluster and wears no
                surface of its own: a glass button inside a glass cluster is two
                materials arguing. Open, it becomes a real input and takes the
                recessed field treatment, which is the cue that it now accepts
                typing. */}
            <div className={`
              flex items-center rounded-full transition-all duration-300 overflow-hidden
              ${isSearchOpen ? 'w-56 glass-input' : 'w-8 h-[30px]'}
            `}>
              {isSearchOpen ? (
                <>
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={t('multi-nook-toolbar-search-placeholder')}
                    className="bg-transparent border-none text-sm text-textPrimary placeholder:text-textMuted flex-1 px-3 py-1.5 outline-none h-8"
                    disabled={isAdding || slots.length >= 25}
                  />
                  {isSearching ? (
                    <div className="pr-2 flex items-center">
                      <Loader2 size={14} className="text-accent animate-spin" />
                    </div>
                  ) : searchInput && (
                    <button
                      onClick={closeSearch}
                      className="pr-2 text-textMuted hover:text-textPrimary transition-colors"
                    >
                      <X size={14} />
                    </button>
                  )}
                </>
              ) : (
                <Tooltip
                  content={slots.length >= 25 ? t('multi-nook-toolbar-grid-full') : t('multi-nook-toolbar-add-stream')}
                  delay={200}
                  side="bottom"
                >
                  <button
                    onClick={() => {
                      if (slots.length < 25) setIsSearchOpen(true);
                    }}
                    disabled={slots.length >= 25}
                    className="titlebar-icon-btn !min-w-0 w-full h-full disabled:opacity-40"
                  >
                    <Plus size={16} />
                  </button>
                </Tooltip>
              )}
            </div>

            {/* Smart list — live following on open, instant filter + Twitch search while typing */}
            {isSearchOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 z-50">
                {/* The menu glass: its plate stays near-opaque at every glassiness, since
                    this menu floats directly over the (bright) video grid with no dimming scrim. */}
                <div className="glass-flyout no-live-blur rounded-xl !p-0 overflow-hidden">
                  <div ref={listRef} className="max-h-80 overflow-y-auto custom-scrollbar p-1.5">

                    {/* Live following (instant, from cache) */}
                    {followingItems.length > 0 && (
                      <>
                        <div className="px-2.5 pt-1.5 pb-1 flex items-center gap-1.5">
                          <Radio size={11} className="text-red-500" />
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                            {query ? t('multi-nook-toolbar-following-live') : t('multi-nook-toolbar-live-now')}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          {followingItems.map((item, i) => (
                            <ChannelResultRow
                              key={`f-${itemKey(item)}`}
                              item={item}
                              index={i}
                              highlighted={highlightIndex === i}
                              disabled={isAdding}
                              reason={gridRefusal(item.provider ?? 'twitch', t)}
                              onSelect={handleSelectItem}
                              onHover={setHighlightIndex}
                            />
                          ))}
                        </div>
                      </>
                    )}

                    {/* Offline favorites and follows, most recently live first */}
                    {offlineItems.length > 0 && (
                      <>
                        <div className="px-2.5 pt-2 pb-1 flex items-center gap-1.5">
                          <span aria-hidden className="h-[7px] w-[7px] rounded-full border-[1.5px] border-textMuted" />
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                            {t('multi-nook-toolbar-offline')}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          {offlineItems.map((item, i) => {
                            const idx = followingItems.length + i;
                            return (
                              <ChannelResultRow
                                key={`o-${itemKey(item)}`}
                                item={item}
                                index={idx}
                                highlighted={highlightIndex === idx}
                                disabled={isAdding}
                                reason={gridRefusal(item.provider ?? 'twitch', t)}
                                onSelect={handleSelectItem}
                                onHover={setHighlightIndex}
                              />
                            );
                          })}
                        </div>
                      </>
                    )}

                    {/* Channel search across every platform the grid accepts (debounced) */}
                    {query && (searchItems.length > 0 || isSearching) && (
                      <>
                        <div className="px-2.5 pt-2 pb-1 flex items-center gap-1.5">
                          <Search size={11} className="text-textMuted" />
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                            {t('multi-nook-toolbar-all-channels')}
                          </span>
                          {isSearching && <Loader2 size={11} className="text-accent animate-spin ml-auto" />}
                        </div>
                        <div className="space-y-0.5">
                          {searchItems.map((item, i) => {
                            const idx = followingItems.length + offlineItems.length + i;
                            return (
                              <ChannelResultRow
                                key={`s-${itemKey(item)}`}
                                item={item}
                                index={idx}
                                highlighted={highlightIndex === idx}
                                disabled={isAdding}
                                reason={gridRefusal(item.provider ?? 'twitch', t)}
                                onSelect={handleSelectItem}
                                onHover={setHighlightIndex}
                              />
                            );
                          })}
                        </div>
                      </>
                    )}

                    {/* Direct-add row when the exact typed channel or pasted URL is not in the fuzzy results */}
                    {directTyped && (
                      <div className={visibleItems.length > 0 ? 'mt-1 pt-1 border-t border-white/10' : ''}>
                        <button
                          type="button"
                          disabled={isAdding}
                          onMouseEnter={() => setHighlightIndex(visibleItems.length)}
                          onClick={() => handleAddDirectTyped(directTyped)}
                          className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                            highlightIndex === visibleItems.length
                              ? 'bg-white/12 text-textPrimary'
                              : 'text-textSecondary hover:bg-white/8 hover:text-textPrimary'
                          }`}
                        >
                          <Plus size={13} className="text-accent shrink-0" />
                          <span className="truncate font-medium">
                            {directTyped.provider !== 'twitch' ? (
                              typedExistingSlot?.isMinimized ? (
                                <Rich
                                  id="multi-nook-toolbar-direct-restore-provider"
                                  args={{ channel: directTyped.channel, provider: directTyped.provider }}
                                  tags={{ name: (c) => <span className="text-textPrimary font-semibold">{c}</span> }}
                                />
                              ) : typedExistingSlot?.poppedOut ? (
                                <Rich
                                  id="multi-nook-toolbar-direct-focus-popout-provider"
                                  args={{ channel: directTyped.channel, provider: directTyped.provider }}
                                  tags={{ name: (c) => <span className="text-textPrimary font-semibold">{c}</span> }}
                                />
                              ) : (
                                <Rich
                                  id="multi-nook-toolbar-direct-add-provider"
                                  args={{ channel: directTyped.channel, provider: directTyped.provider }}
                                  tags={{ name: (c) => <span className="text-textPrimary font-semibold">{c}</span> }}
                                />
                              )
                            ) : typedExistingSlot?.isMinimized ? (
                              <Rich
                                id="multi-nook-toolbar-direct-restore"
                                args={{ channel: directTyped.channel }}
                                tags={{ name: (c) => <span className="text-textPrimary font-semibold">{c}</span> }}
                              />
                            ) : typedExistingSlot?.poppedOut ? (
                              <Rich
                                id="multi-nook-toolbar-direct-focus-popout"
                                args={{ channel: directTyped.channel }}
                                tags={{ name: (c) => <span className="text-textPrimary font-semibold">{c}</span> }}
                              />
                            ) : (
                              <Rich
                                id="multi-nook-toolbar-direct-add"
                                args={{ channel: directTyped.channel }}
                                tags={{ name: (c) => <span className="text-textPrimary font-semibold">{c}</span> }}
                              />
                            )}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Empty states */}
                    {visibleItems.length === 0 && (
                      query ? (
                        isSearching && !directTyped ? (
                          <div className="px-4 py-5 flex items-center justify-center gap-2.5">
                            <Loader2 size={14} className="text-accent animate-spin" />
                            <span className="text-xs text-textSecondary font-medium">{t('multi-nook-toolbar-searching')}</span>
                          </div>
                        ) : !directTyped ? (
                          <div className="px-4 py-5 text-center">
                            <span className="text-xs text-textMuted">
                              {typedAlreadyInGrid && parsedTyped
                                ? t('multi-nook-toolbar-already-in-grid', { channel: parsedTyped.channel })
                                : t('multi-nook-toolbar-no-channels-found', { query: searchInput })}
                            </span>
                          </div>
                        ) : null
                      ) : (
                        <div className="px-4 py-5 text-center">
                          <span className="text-xs text-textMuted">
                            {followedCount === 0
                              ? t('multi-nook-toolbar-no-followed-live')
                              : t('multi-nook-toolbar-type-to-search')}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Presets. Saved, named channel sets openable in one click */}
          <MultiNookPresets />

          {/* Layout: Grid, or one main stream with the rest small. */}
          <MultiNookLayoutPicker />

          {layoutMode === 'pip' && visibleCount > 1 && !isMaximizing && (
            <Tooltip
              content={pipOverlaysHidden ? t('multi-nook-toolbar-show-floating') : t('multi-nook-toolbar-hide-floating')}
              delay={200}
              side="bottom"
            >
              <button
                onClick={togglePipOverlaysHidden}
                aria-pressed={pipOverlaysHidden}
                aria-label={pipOverlaysHidden ? t('multi-nook-toolbar-show-floating') : t('multi-nook-toolbar-hide-floating')}
                className={`titlebar-icon-btn ${pipOverlaysHidden ? 'is-active !text-accent' : 'hover:!text-accent'}`}
              >
                {pipOverlaysHidden ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </Tooltip>
          )}

          <span className="mx-0.5 h-4 w-px bg-borderSubtle" aria-hidden />

          {/* Resync: line every playing tile up at one delay behind live, in
              place, and retry any tile that failed to load. */}
          <Tooltip content={t('multi-nook-toolbar-resync-tip')} delay={200} side="bottom">
            <button
              onClick={() => {
                resyncAllSlots();
                alignTiles();
              }}
              disabled={slots.length === 0}
              className="titlebar-icon-btn hover:!text-accent active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RefreshCcw size={16} />
            </button>
          </Tooltip>

          {/* Mute All Toggle — cuts audio on every tile at once. Per-tile mute
              state is untouched, so unmuting restores the previous audio focus. */}
          <Tooltip content={isAllMuted ? t('multi-nook-toolbar-unmute-all') : t('multi-nook-toolbar-mute-all')} delay={200} side="bottom">
            <button
              onClick={toggleAllMuted}
              disabled={slots.length === 0}
              aria-pressed={isAllMuted}
              className={`titlebar-icon-btn disabled:opacity-40 disabled:cursor-not-allowed ${
                isAllMuted ? 'is-active !text-error' : 'hover:!text-error'
              }`}
            >
              {isAllMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </Tooltip>

          <span className="mx-0.5 h-4 w-px bg-borderSubtle" aria-hidden />

          {/* Mod View Toggle — shows/hides the Moderator Logs pane (persisted) */}
          <Tooltip content={showModLogs ? t('multi-nook-toolbar-hide-mod-logs') : t('multi-nook-toolbar-show-mod-logs')} delay={200} side="bottom">
            <button
              onClick={toggleModLogs}
              aria-pressed={showModLogs}
              className={`titlebar-icon-btn ${showModLogs ? 'is-active !text-success' : 'hover:!text-success'}`}
            >
              <ShieldCheck size={16} />
            </button>
          </Tooltip>

          {/* Chat Toggle */}
          {/* Sliced has a chat under every stream and no shared panel to hide. */}
          <Tooltip
            content={sliced ? t('multi-nook-toolbar-chat-sliced-tip') : isChatHidden ? t('multi-nook-toolbar-show-chat') : t('multi-nook-toolbar-hide-chat')}
            delay={200}
            side="bottom"
          >
            <button
              onClick={toggleChatHidden}
              aria-pressed={isChatHidden}
              disabled={sliced}
              className={`titlebar-icon-btn disabled:cursor-default disabled:opacity-40 ${isChatHidden ? 'is-active' : 'hover:!text-error'}`}
            >
              {isChatHidden ? <MessageSquareOff size={16} /> : <MessageSquare size={16} />}
            </button>
          </Tooltip>

        </div>
      </div>
  );

  // The same two children in both modes, so tucking or untucking restyles the
  // strip in place and an open menu stays open.
  return (
    <>
      {tuck ? (
        <div
          ref={setDockRef}
          data-nook-dock-band
          className="pointer-events-none absolute inset-x-0 z-[29] h-11"
          style={{ top: tuck.dockTop }}
        >
          {isDragging && (
            <DockDropOutline
              isOver={isOver}
              labelled={minimizedSlots.length === 0 && poppedOutSlots.length === 0}
            />
          )}
        </div>
      ) : null}
      <div
        data-nook-toolbar
        ref={tuck ? tuckSlideRef : undefined}
        data-tuck-slide={tuck ? '' : undefined}
        className={
          tuck
            ? 'pointer-events-none absolute inset-x-0 top-0 z-30'
            : `${clearTitleBar ? 'pointer-events-none ' : ''}relative z-[35]`
        }
        style={
          tuck
            ? tuckSlideStyle(tuck)
            : ({
                transform: clearTitleBar ? 'translateY(40px)' : 'translateY(0px)',
                transition: 'transform 200ms ease-out',
                WebkitAppRegion: 'no-drag',
              } as React.CSSProperties)
        }
      >
        {strip}
      </div>
    </>
  );
};

/**
 * The drop target, drawn only while a tile is in the air.
 *
 * It used to be a full-bleed shimmer sweeping the whole bar, in a hardcoded
 * violet that ignored the theme. With the bar itself gone there is no surface
 * for a sweep to travel across, so the target is a bounded outline sitting
 * inside the strip's own gutter: a dashed rule while the tile is merely
 * airborne, a solid accent ring once it is over the strip. Both derive from
 * --color-accent, so a theme change carries.
 *
 * The label only when there is room for it. Docked pills occupy the middle of
 * the strip, which is the only place a centred label can go, and a caption
 * reading through a row of channel names is worse than no caption: the
 * outline alone already says "target".
 */
const DockDropOutline: React.FC<{ isOver: boolean; labelled: boolean }> = ({ isOver, labelled }) => {
  const t = useT();
  return (
    <div
      aria-hidden
      className={`
        pointer-events-none absolute inset-x-2 inset-y-1 rounded-full
        flex items-center justify-center
        transition-[background-color,border-color,box-shadow] duration-200
        ${isOver
          ? 'border border-accent/60 bg-accent/10 shadow-[0_0_20px_rgba(var(--color-accent-rgb),0.12)_inset]'
          : 'border border-dashed border-white/15'
        }
      `}
    >
      {labelled && (
        <span
          className={`text-[11.5px] font-semibold transition-colors duration-200 ${
            isOver ? 'text-accent' : 'text-textMuted'
          }`}
        >
          {isOver ? t('multi-nook-toolbar-release-to-dock') : t('multi-nook-toolbar-drop-to-dock')}
        </span>
      )}
    </div>
  );
};

/** Draggable fake pill for the tutorial */
const TutorialDockPill: React.FC<{
  onUndock: () => void;
}> = ({ onUndock }) => {
  const t = useT();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: `docked::tutorial::dock`,
  });

  const style = transform
    ? {
        transform: CSS.Translate.toString(transform),
        zIndex: isDragging ? 50 : undefined,
      }
    : undefined;

  return (
    <Tooltip content={t('multi-nook-toolbar-tutorial-drag-restore')} delay={500} side="bottom">
      <div
        ref={setNodeRef}
        style={style}
        // Same material as a real dock pill, tinted so the tutorial's stand-in
        // is obviously not one of your streams.
        className={`
          group flex h-[30px] items-center gap-2 pl-1 pr-1 chrome-glaze chrome-glaze--control
          cursor-grab active:cursor-grabbing ring-1 ring-emerald-400/30
          transition-all duration-300 shrink-0 touch-none
          ${isDragging
            ? 'opacity-80 scale-105 shadow-[0_0_20px_color-mix(in_srgb,var(--color-success)_30%,transparent)] ring-1 ring-emerald-400'
            : 'hover:text-white'
          }
        `}
        {...attributes}
        {...listeners}
      >
        <div className="flex items-center gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
        <div className="w-5 h-5 rounded-full bg-emerald-400/20 flex items-center justify-center">
            <Minimize2 size={12} className="text-emerald-400" />
        </div>
        <span className="text-xs font-semibold text-emerald-400 truncate max-w-[130px] select-none pr-1">
          {t('multi-nook-toolbar-tutorial-pill-label')}
        </span>
      </div>
      <Tooltip content={t('multi-nook-toolbar-tutorial-restore')} delay={200} side="bottom">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onUndock();
          }}
          className="w-5 h-5 flex items-center justify-center rounded-full bg-emerald-400/20 text-emerald-400 hover:bg-emerald-400 hover:text-white transition-all ml-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Maximize2 size={10} strokeWidth={3} />
        </button>
      </Tooltip>
    </div>
  </Tooltip>
  );
};

export default MultiNookToolbar;

