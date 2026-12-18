import React, { useCallback, useEffect, useMemo, useRef, useState, useLayoutEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  Bookmark,
  BookmarkPlus,
  ListPlus,
  Pencil,
  Trash2,
  Copy,
  Play,
  ChevronLeft,
  Check,
  X,
  Plus,
  Search,
  Loader2,
  Radio,
  Image as ImageIcon,
  Gamepad2,
  Users,
  Square,
} from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';
import { ACCENT_BUTTON, ACCENT_FILL, DANGER_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { useMultiNookPresetsStore, slotToPresetChannel } from '../../stores/multiNookPresetsStore';
import { IS_MOBILE } from '../../utils/platform';
import { currentNookLayout, usemultiNookStore } from '../../stores/multiNookStore';
import { MultiNookLayout, MultiNookPreset, MultiNookPresetChannel, MultiNookPresetIcon } from '../../types';
import { ChannelItem, useChannelSearch, DEFAULT_AVATAR, itemKey, parseTypedChannel, isWatchUrl } from './channelSearch';
import { ChannelResultRow } from './ChannelResultRow';
import { Logger } from '../../utils/logger';
import { useTuckHold } from './tuckReveal';
import { makeKey } from '../../utils/providerKey';
import { GRID_PICKER_PROVIDERS, gridRefusal, type ProviderId } from '../../types/providers';
import { SevenTvAvatar } from '../SevenTvAvatar';
import { slotSevenTvId } from './slotSevenTvId';
import { useT, type TranslateFn } from '../../i18n';
import { Rich } from '../../i18n/Rich';

const MAX_NAME_LEN = 40;

/** Derive a sensible default preset name from the grid's majority game category. */
function suggestNameFromSlots(t: TranslateFn): string {
  const slots = usemultiNookStore.getState().slots;
  const counts: Record<string, number> = {};
  let best = '';
  let bestN = 0;
  for (const s of slots) {
    const g = s.gameName?.trim();
    if (!g) continue;
    counts[g] = (counts[g] || 0) + 1;
    if (counts[g] > bestN) {
      bestN = counts[g];
      best = g;
    }
  }
  return best || t('multi-nook-presets-new-preset');
}

/** The thumbnail to show for a preset: its custom icon, else its first channel's
 *  avatar, else null (caller falls back to a bookmark glyph). */
function presetThumb(preset: MultiNookPreset): { src: string; round: boolean } | null {
  if (preset.icon) return { src: preset.icon.imageUrl, round: preset.icon.type === 'channel' };
  const firstWithAvatar = preset.channels.find((c) => c.profileImageUrl);
  if (firstWithAvatar?.profileImageUrl) return { src: firstWithAvatar.profileImageUrl, round: true };
  return null;
}

type View =
  | { mode: 'list' }
  | {
      mode: 'editor';
      editingId: string | null;
      seed: MultiNookPresetChannel[];
      seedName: string;
      seedIcon?: MultiNookPresetIcon;
      /** The live grid's layout, when the preset is being saved from it. */
      seedLayout?: MultiNookLayout;
    };

const MultiNookPresets: React.FC = () => {
  const t = useT();
  const { presets, hydrate, hydrated, applyPreset, stopActivePreset } = useMultiNookPresetsStore();
  const slots = usemultiNookStore((s) => s.slots);
  const activePresetId = usemultiNookStore((s) => s.activePresetId);

  // The equipped preset (if its id still resolves to a saved preset).
  const activePreset = presets.find((p) => p.id === activePresetId) ?? null;
  const activeThumb = activePreset ? presetThumb(activePreset) : null;

  const [isOpen, setIsOpen] = useState(false);
  useTuckHold(isOpen);
  const [view, setView] = useState<View>({ mode: 'list' });
  const containerRef = useRef<HTMLDivElement>(null);

  // Seed the in-memory list from persisted settings the first time the toolbar mounts.
  useEffect(() => {
    if (!hydrated) hydrate();
  }, [hydrated, hydrate]);

  const close = useCallback(() => {
    setIsOpen(false);
    setView({ mode: 'list' });
  }, []);

  // Click-outside closes the whole popover (the editor's inline pickers live
  // inside this container, so their clicks don't trip this).
  useEffect(() => {
    if (!isOpen) return;
    function onDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        close();
      }
    }
    // Esc steps back one level, like the other toolbar menus close on it: out
    // of the editor to the list (so a half-made preset is not thrown away by
    // one key), then out of the menu.
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (view.mode === 'list') close();
      else setView({ mode: 'list' });
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, close, view.mode]);

  // The panel hangs leftwards from the button. Where the button sits too far
  // left for its width (a small screen), slide it right until it fits.
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    if (!isOpen) return;
    const place = () => {
      const r = containerRef.current?.getBoundingClientRect();
      if (!r) return;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const width = Math.min((view.mode === 'editor' ? 30 : 20) * rem, window.innerWidth - 16);
      setShift(Math.min(0, r.right - width - 8));
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [isOpen, view.mode]);

  const openNew = useCallback(() => {
    setView({ mode: 'editor', editingId: null, seed: [], seedName: '' });
  }, []);

  const openSaveCurrent = useCallback(() => {
    // One definition of the preset-channel shape, so it cannot drift from
    // slotToPresetChannel and silently drop a field (it just did, with provider).
    const seed = usemultiNookStore.getState().slots.map(slotToPresetChannel);
    // The grid as it looks now, layout included.
    setView({ mode: 'editor', editingId: null, seed, seedName: suggestNameFromSlots(t), seedLayout: currentNookLayout() });
  }, [t]);

  const openEdit = useCallback((preset: MultiNookPreset) => {
    setView({
      mode: 'editor',
      editingId: preset.id,
      seed: preset.channels,
      seedName: preset.name,
      seedIcon: preset.icon,
    });
  }, []);

  const handleLoad = useCallback(
    async (id: string, mode: 'replace' | 'append') => {
      close();
      await applyPreset(id, mode);
    },
    [applyPreset, close],
  );

  const handleStop = useCallback(async () => {
    close();
    await stopActivePreset();
  }, [stopActivePreset, close]);

  return (
    <div ref={containerRef} className="relative">
      {/* Off while the menu is open: the tip would sit on the menu's header. */}
      <Tooltip
        content={activePreset ? t('multi-nook-presets-active-tip', { name: activePreset.name }) : t('multi-nook-presets-title')}
        delay={200}
        side="bottom"
        disabled={isOpen}
      >
        <button
          onClick={() => (isOpen ? close() : setIsOpen(true))}
          aria-pressed={isOpen}
          data-nook-popup
          // Its own name: the tooltip that would give it one is off while open.
          aria-label={activePreset ? t('multi-nook-presets-active-tip', { name: activePreset.name }) : t('multi-nook-presets-title')}
          // Wears the cluster's own button treatment rather than a glass
          // button of its own: this sits INSIDE the toolbar's glaze cluster,
          // and a glass button nested in a glass cluster is two materials
          // arguing over the same 30px. An equipped preset is the exception —
          // its icon fills the button and needs a rim to read as a control, so
          // that case keeps its ring and drops the padding.
          className={`overflow-hidden transition-all duration-200 ${
            activeThumb
              ? `h-[30px] w-[30px] shrink-0 rounded-lg !p-0 ring-1 ${isOpen ? 'ring-white/30' : 'ring-white/15 hover:ring-white/30'}`
              : `titlebar-icon-btn ${isOpen ? 'is-active !text-accent' : 'hover:!text-accent'}`
          }`}
        >
          {activeThumb ? (
            // When a preset is equipped its icon IS the button (fills it), so it's
            // clearly visible at a glance instead of a tiny thumbnail lost inside
            // the glass-button chrome.
            <img
              src={activeThumb.src}
              alt=""
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                if (img.src !== DEFAULT_AVATAR) img.src = DEFAULT_AVATAR;
              }}
              className="w-full h-full object-cover"
            />
          ) : (
            <Bookmark size={16} className={activePreset ? 'text-accent' : undefined} />
          )}
        </button>
      </Tooltip>

      {isOpen && (
        <div
          className={`absolute top-full mt-2 z-50 max-w-[calc(100vw-16px)] transition-[width] duration-200 ${
            view.mode === 'editor' ? 'w-[30rem]' : 'w-80'
          }`}
          style={{ right: shift }}
        >
          <div className="glass-flyout no-live-blur rounded-xl !p-0 overflow-hidden">
            {view.mode === 'list' ? (
              <PresetListView
                presets={presets}
                hasGrid={slots.length > 0}
                activePreset={activePreset}
                onNew={openNew}
                onSaveCurrent={openSaveCurrent}
                onEdit={openEdit}
                onLoad={handleLoad}
                onStop={handleStop}
              />
            ) : (
              <PresetEditorView
                editingId={view.editingId}
                seed={view.seed}
                seedName={view.seedName}
                seedIcon={view.seedIcon}
                seedLayout={view.seedLayout}
                onDone={() => setView({ mode: 'list' })}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* List view                                                           */
/* ------------------------------------------------------------------ */

const PresetListView: React.FC<{
  presets: MultiNookPreset[];
  hasGrid: boolean;
  activePreset: MultiNookPreset | null;
  onNew: () => void;
  onSaveCurrent: () => void;
  onEdit: (preset: MultiNookPreset) => void;
  onLoad: (id: string, mode: 'replace' | 'append') => void;
  onStop: () => void;
}> = ({ presets, hasGrid, activePreset, onNew, onSaveCurrent, onEdit, onLoad, onStop }) => {
  const t = useT();
  const activeThumb = activePreset ? presetThumb(activePreset) : null;
  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 pt-2.5 pb-2">
        <div className="flex items-center gap-1.5">
          <Bookmark size={12} className="text-accent" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
            {presets.length > 0
              ? t('multi-nook-presets-header-count', { count: presets.length })
              : t('multi-nook-presets-title')}
          </span>
        </div>
        <Tooltip content={t('multi-nook-presets-new-preset')} delay={200} side="bottom">
          <button
            onClick={onNew}
            className={`${GLAZE_PILL} w-6 h-6 flex items-center justify-center hover:text-accent`}
          >
            <Plus size={13} />
          </button>
        </Tooltip>
      </div>

      {/* Now-playing banner: the equipped preset, with a Stop (eject) control */}
      {activePreset && (
        <div className="px-2 pb-2">
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-accent/[0.08] border border-accent/15">
            <div className="w-7 h-7 shrink-0 overflow-hidden bg-black/30 flex items-center justify-center rounded-md">
              {activeThumb ? (
                <img
                  src={activeThumb.src}
                  alt=""
                  className={`w-full h-full object-cover ${activeThumb.round ? 'rounded-full' : ''}`}
                />
              ) : (
                <Bookmark size={13} className="text-accent" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-accent leading-none">
                {t('multi-nook-presets-now-playing')}
              </p>
              <p className="text-[13px] font-semibold text-textPrimary truncate mt-1 leading-none">
                {activePreset.name}
              </p>
            </div>
            <Tooltip content={t('multi-nook-presets-stop-tip')} delay={250} side="bottom">
              <button
                onClick={onStop}
                className={`${GLAZE_PILL} flex items-center gap-1.5 px-2.5 py-1.5 hover:text-red-400 text-xs shrink-0`}
              >
                <Square size={11} className="fill-current" /> {t('common-stop')}
              </button>
            </Tooltip>
          </div>
        </div>
      )}

      {/* List */}
      <div className="max-h-72 overflow-y-auto custom-scrollbar px-1.5">
        {presets.length === 0 ? (
          <div className="px-3 py-6 text-center">
            <p className="text-[13px] text-textSecondary font-medium">{t('multi-nook-presets-empty-title')}</p>
            <p className="text-[12px] text-textMuted mt-1.5 leading-snug text-balance">
              {t('multi-nook-presets-empty-desc')}
            </p>
          </div>
        ) : (
          <div className="space-y-0.5 pb-1">
            {presets.map((preset) => (
              <PresetRow
                key={preset.id}
                preset={preset}
                isActive={preset.id === activePreset?.id}
                onEdit={onEdit}
                onLoad={onLoad}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer action: capture the current grid */}
      <div className="px-2 pt-1.5 pb-2 border-t border-white/[0.06]">
        <Tooltip
          content={hasGrid ? t('multi-nook-presets-save-current-tip') : t('multi-nook-presets-add-streams-first')}
          delay={300}
          side="bottom"
        >
          <button
            onClick={onSaveCurrent}
            disabled={!hasGrid}
            className={`${GLAZE_PILL} w-full flex items-center justify-center gap-2 px-3 py-2 hover:text-accent disabled:cursor-not-allowed text-[13px]`}
          >
            <BookmarkPlus size={14} />
            {t('multi-nook-presets-save-current')}
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

/** A single preset row: avatar stack + name, with load / append / edit / delete. */
const PresetRow: React.FC<{
  preset: MultiNookPreset;
  isActive: boolean;
  onEdit: (preset: MultiNookPreset) => void;
  onLoad: (id: string, mode: 'replace' | 'append') => void;
}> = ({ preset, isActive, onEdit, onLoad }) => {
  const t = useT();
  const { deletePreset, duplicatePreset } = useMultiNookPresetsStore();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const stack = preset.channels.slice(0, 4);
  const extra = preset.channels.length - stack.length;

  return (
    <div
      className={`group flex items-center gap-2 rounded-lg pl-2 pr-1 py-2 transition-colors ${
        isActive ? 'bg-white/[0.08]' : 'hover:bg-white/[0.06]'
      }`}
    >
      {/* Load (replace). The primary action covers the avatar+name area */}
      <button
        onClick={() => onLoad(preset.id, 'replace')}
        className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
      >
        {/* Icon: a custom thumbnail when set, otherwise the overlapping avatar stack */}
        {preset.icon ? (
          <img
            src={preset.icon.imageUrl}
            alt={preset.icon.label || ''}
            onError={(e) => {
              const img = e.currentTarget as HTMLImageElement;
              if (img.src !== DEFAULT_AVATAR) img.src = DEFAULT_AVATAR;
            }}
            className={`w-7 h-7 object-cover bg-black/30 shrink-0 ring-2 ring-[#101014] ${
              preset.icon.type === 'channel' ? 'rounded-full' : 'rounded-md'
            }`}
          />
        ) : (
          <div className="flex items-center shrink-0">
            {stack.length === 0 ? (
              <div className="w-7 h-7 rounded-full bg-white/[0.05] flex items-center justify-center">
                <Bookmark size={12} className="text-textMuted" />
              </div>
            ) : (
              stack.map((ch, i) => (
                <SevenTvAvatar
                  key={ch.channelLogin + i}
                  cosmeticsId={slotSevenTvId(ch)}
                  px={28}
                  src={ch.profileImageUrl || DEFAULT_AVATAR}
                  alt=""
                  onError={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
                    if (img.src !== DEFAULT_AVATAR) img.src = DEFAULT_AVATAR;
                  }}
                  className="w-7 h-7 rounded-full object-cover ring-2 ring-[#101014] bg-black/30"
                  style={{ marginLeft: i === 0 ? 0 : -10, zIndex: stack.length - i }}
                />
              ))
            )}
            {extra > 0 && (
              <div
                className="w-7 h-7 rounded-full bg-surface ring-2 ring-[#101014] flex items-center justify-center text-[10px] font-bold text-textSecondary"
                style={{ marginLeft: -10 }}
              >
                +{extra}
              </div>
            )}
          </div>
        )}

        {/* Name + count */}
        <div className="flex-1 min-w-0">
          <span
            className={`block text-[13px] font-semibold truncate leading-tight transition-colors ${
              isActive ? 'text-textPrimary' : 'text-textPrimary group-hover:text-accent'
            }`}
          >
            {preset.name}
          </span>
          <span
            className={`block text-[11px] truncate mt-0.5 leading-tight ${
              isActive ? 'text-accent/70' : 'text-textMuted'
            }`}
          >
            {isActive
              ? t('multi-nook-presets-playing-now')
              : t('multi-nook-presets-stream-count', { count: preset.channels.length })}
          </span>
        </div>
      </button>

      {/* Trailing actions */}
      {confirmingDelete ? (
        <div className="flex items-center gap-1 shrink-0 pr-0.5">
          <span className="text-[11px] text-textMuted mr-0.5">{t('multi-nook-presets-delete-confirm-prompt')}</span>
          <Tooltip content={t('multi-nook-presets-confirm-delete')} delay={150} side="bottom">
            <button
              onClick={() => deletePreset(preset.id)}
              className={`${ACCENT_BUTTON} w-6 h-6 flex items-center justify-center`}
              style={DANGER_FILL}
            >
              <Check size={13} />
            </button>
          </Tooltip>
          <Tooltip content={t('common-cancel')} delay={150} side="bottom">
            <button
              onClick={() => setConfirmingDelete(false)}
              className={`${GLAZE_PILL} w-6 h-6 flex items-center justify-center`}
            >
              <X size={13} />
            </button>
          </Tooltip>
        </div>
      ) : (
        <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <Tooltip content={t('multi-nook-presets-load-replace')} delay={200} side="bottom">
            <button
              onClick={() => onLoad(preset.id, 'replace')}
              className={`${GLAZE_PILL} w-6 h-6 flex items-center justify-center hover:text-accent`}
            >
              <Play size={12} />
            </button>
          </Tooltip>
          <Tooltip content={t('multi-nook-presets-load-append')} delay={200} side="bottom">
            <button
              onClick={() => onLoad(preset.id, 'append')}
              className={`${GLAZE_PILL} w-6 h-6 flex items-center justify-center hover:text-accent`}
            >
              <ListPlus size={13} />
            </button>
          </Tooltip>
          <Tooltip content={t('common-edit')} delay={200} side="bottom">
            <button
              onClick={() => onEdit(preset)}
              className={`${GLAZE_PILL} w-6 h-6 flex items-center justify-center hover:text-accent`}
            >
              <Pencil size={12} />
            </button>
          </Tooltip>
          <Tooltip content={t('multi-nook-presets-duplicate')} delay={200} side="bottom">
            <button
              onClick={() => duplicatePreset(preset.id)}
              className={`${GLAZE_PILL} w-6 h-6 flex items-center justify-center hover:text-accent`}
            >
              <Copy size={12} />
            </button>
          </Tooltip>
          <Tooltip content={t('common-delete')} delay={200} side="bottom">
            <button
              onClick={() => setConfirmingDelete(true)}
              className={`${GLAZE_PILL} w-6 h-6 flex items-center justify-center hover:text-red-400`}
            >
              <Trash2 size={12} />
            </button>
          </Tooltip>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Editor view                                                         */
/* ------------------------------------------------------------------ */

type EditorSubView = 'fields' | 'icon';

const PresetEditorView: React.FC<{
  editingId: string | null;
  seed: MultiNookPresetChannel[];
  seedName: string;
  seedIcon?: MultiNookPresetIcon;
  seedLayout?: MultiNookLayout;
  onDone: () => void;
}> = ({ editingId, seed, seedName, seedIcon, seedLayout, onDone }) => {
  const t = useT();
  const { createPreset, updatePreset } = useMultiNookPresetsStore();

  const [name, setName] = useState(seedName);
  const [channels, setChannels] = useState<MultiNookPresetChannel[]>(seed);
  const [icon, setIcon] = useState<MultiNookPresetIcon | undefined>(seedIcon);
  const [saving, setSaving] = useState(false);
  const [subView, setSubView] = useState<EditorSubView>('fields');
  const [searchFocused, setSearchFocused] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const channelInputRef = useRef<HTMLInputElement>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Channels already in the preset are excluded from the finder so you can't add
  // a duplicate. Keyed COMPOSITE (provider:login), matching multiNookPresetsStore's
  // own dedupe: a bare login would refuse a Kick channel because a same-named
  // Twitch one is already in the list, and the click would just do nothing.
  const exclude = useMemo(
    () => new Set(channels.map((c) => makeKey(c.provider ?? 'twitch', c.channelLogin))),
    [channels],
  );

  const {
    searchInput,
    setSearchInput,
    query,
    isSearching,
    followingItems,
    searchItems,
    visibleItems,
    followedCount,
    highlightIndex,
    setHighlightIndex,
    listRef,
    refreshFollowing,
    reset,
  } = useChannelSearch({ excludeKeys: exclude, providers: GRID_PICKER_PROVIDERS });

  useEffect(() => {
    // Not on a handheld: the keyboard would cover the form before it is wanted.
    if (IS_MOBILE) return;
    const focusTimer = setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(focusTimer);
  }, []);

  // Identity is provider-composite here for the same reason it is in the store:
  // the same login on two platforms is two different channels.
  const addChannel = (ch: MultiNookPresetChannel) => {
    const key = makeKey(ch.provider ?? 'twitch', ch.channelLogin);
    setChannels((prev) =>
      prev.some((c) => makeKey(c.provider ?? 'twitch', c.channelLogin) === key) ? prev : [...prev, ch],
    );
  };

  const removeChannel = (ch: MultiNookPresetChannel) => {
    const key = makeKey(ch.provider ?? 'twitch', ch.channelLogin);
    setChannels((prev) => prev.filter((c) => makeKey(c.provider ?? 'twitch', c.channelLogin) !== key));
  };

  const handleSelectChannel = (item: ChannelItem) => {
    addChannel({
      // undefined for Twitch, never an explicit 'twitch'. Absent means Twitch by
      // convention, and writing it out would change the byte identity of every
      // preset row already on disk.
      provider: item.provider,
      channelLogin: item.login,
      // A search row with no platform id falls back to its login (channelSearch
      // resultToItem), so that sentinel means "no real id", not "id equals name".
      channelId: item.source === 'search' && item.id === item.login ? undefined : item.id,
      channelName: item.displayName,
      profileImageUrl: item.avatarUrl,
    });
    // Clear the query so the next channel is quick to add, and keep focus.
    setSearchInput('');
    channelInputRef.current?.focus({ preventScroll: true });
  };

  const pastedUrl = isWatchUrl(searchInput);
  const parsedTyped = query ? parseTypedChannel(searchInput) : null;
  const typedKey = parsedTyped ? makeKey(parsedTyped.provider, parsedTyped.channel) : null;
  const directTyped =
    parsedTyped &&
    typedKey &&
    !exclude.has(typedKey) &&
    (!isSearching || pastedUrl) &&
    !gridRefusal(parsedTyped.provider, t) &&
    !visibleItems.some((it) => itemKey(it) === typedKey)
      ? parsedTyped
      : null;
  const totalNavigable = visibleItems.length + (directTyped ? 1 : 0);

  const handleAddDirectTyped = (typed: { provider: ProviderId; channel: string }) => {
    if (gridRefusal(typed.provider, t)) return;
    addChannel({
      provider: typed.provider === 'twitch' ? undefined : typed.provider,
      channelLogin: typed.channel,
      channelName: typed.channel,
    });
    setSearchInput('');
    channelInputRef.current?.focus({ preventScroll: true });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(i + 1, Math.max(totalNavigable - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (pastedUrl && parsedTyped) {
        handleAddDirectTyped(parsedTyped);
        return;
      }
      if (directTyped && highlightIndex === visibleItems.length) {
        handleAddDirectTyped(directTyped);
        return;
      }
      const target = visibleItems[highlightIndex];
      if (target) {
        handleSelectChannel(target);
      } else if (searchInput.trim() && !isSearching) {
        // Fallback: stash the raw channel (no metadata) when search surfaced
        // nothing. Read through parseTypedChannel so the app's own `kick:xqc`
        // form is understood; without it that text persists to disk forever as a
        // Twitch channel literally named "kick:xqc".
        const typed = parseTypedChannel(searchInput);
        if (!typed) return;
        handleAddDirectTyped(typed);
      }
    }
  };

  const canSave = name.trim().length > 0 && channels.length > 0 && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    if (editingId) {
      // null clears any removed icon; an object sets it.
      await updatePreset(editingId, { name, channels, icon: icon ?? null });
    } else {
      await createPreset(name, channels, icon, seedLayout);
    }
    setSaving(false);
    onDone();
  };

  if (subView === 'icon') {
    return (
      <PresetIconPicker
        channels={channels}
        current={icon}
        onPick={(next) => {
          setIcon(next ?? undefined);
          setSubView('fields');
        }}
        onBack={() => setSubView('fields')}
      />
    );
  }

  // Results only take over the scroll body while the user is actively searching.
  const showResults = searchFocused || query.length > 0;

  return (
    <div className="flex flex-col max-h-[80vh]">
      {/* Header */}
      <div className="flex items-center gap-2 px-2.5 pt-2.5 pb-2 shrink-0">
        <button
          onClick={onDone}
          className="chrome-glaze nav-flipper-btn shrink-0"
          style={{ '--nav-btn-size': '24px' } as React.CSSProperties}
          aria-label={t('common-back')}
        >
          <ChevronLeft size={15} />
        </button>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
          {editingId ? t('multi-nook-presets-edit-preset') : t('multi-nook-presets-new-preset')}
        </span>
      </div>

      {/* Fixed inputs: icon + name, then the channel finder */}
      <div className="px-2.5 pb-2 space-y-2 shrink-0">
        <div className="flex items-center gap-2">
          <Tooltip content={t('multi-nook-presets-set-icon')} delay={300} side="bottom">
            <button
              onClick={() => setSubView('icon')}
              className={`${GLAZE_PILL} w-9 h-9 shrink-0 flex items-center justify-center overflow-hidden hover:text-accent`}
            >
              {icon ? (
                <img
                  src={icon.imageUrl}
                  alt=""
                  className={`w-full h-full object-cover ${icon.type === 'channel' ? 'rounded-full' : ''}`}
                />
              ) : (
                <ImageIcon size={15} />
              )}
            </button>
          </Tooltip>
          <input
            ref={nameRef}
            type="text"
            value={name}
            maxLength={MAX_NAME_LEN}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
            }}
            placeholder={t('multi-nook-presets-name-placeholder')}
            className="glass-input flex-1 text-sm text-textPrimary placeholder:text-textMuted px-3 py-2 outline-none"
          />
        </div>

        <div className="glass-input flex items-center pl-3 pr-2 h-9">
          <Search size={14} className="text-textMuted shrink-0" />
          <input
            ref={channelInputRef}
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => {
              if (blurTimer.current) clearTimeout(blurTimer.current);
              setSearchFocused(true);
              refreshFollowing();
            }}
            onBlur={() => {
              blurTimer.current = setTimeout(() => setSearchFocused(false), 150);
            }}
            placeholder={t('multi-nook-presets-add-streamers-placeholder')}
            className="bg-transparent border-none text-sm text-textPrimary placeholder:text-textMuted flex-1 px-2 outline-none h-full"
          />
          {isSearching ? (
            <Loader2 size={13} className="text-accent animate-spin shrink-0" />
          ) : searchInput ? (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => reset()}
              className="text-textMuted hover:text-textPrimary transition-colors shrink-0"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
      </div>

      {/* One scroll region: search results (when searching) sit above the chosen
          channels. A single scroll container means nothing gets clipped. */}
      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-2.5 pb-2">
        {showResults && (
          // preventDefault on mousedown keeps the search input focused while you
          // click a result, so you can add several in a row without re-focusing.
          <div className="pb-2 mb-2 border-b border-white/[0.06]" onMouseDown={(e) => e.preventDefault()}>
            {followingItems.length > 0 && (
              <>
                <div className="px-1 pt-1 pb-1 flex items-center gap-1.5">
                  <Radio size={11} className="text-red-500" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    {query ? t('multi-nook-presets-following-live') : t('multi-nook-presets-live-now')}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {followingItems.map((item, i) => (
                    <ChannelResultRow
                      key={`f-${itemKey(item)}`}
                      item={item}
                      index={i}
                      highlighted={highlightIndex === i}
                      reason={gridRefusal(item.provider ?? 'twitch', t)}
                      onSelect={handleSelectChannel}
                      onHover={setHighlightIndex}
                    />
                  ))}
                </div>
              </>
            )}

            {query && (searchItems.length > 0 || isSearching) && (
              <>
                <div className="px-1 pt-2 pb-1 flex items-center gap-1.5">
                  <Search size={11} className="text-textMuted" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    {t('multi-nook-presets-all-channels')}
                  </span>
                  {isSearching && <Loader2 size={11} className="text-accent animate-spin ml-auto" />}
                </div>
                <div className="space-y-0.5">
                  {searchItems.map((item, i) => {
                    const idx = followingItems.length + i;
                    return (
                      <ChannelResultRow
                        key={`s-${itemKey(item)}`}
                        item={item}
                        index={idx}
                        highlighted={highlightIndex === idx}
                        reason={gridRefusal(item.provider ?? 'twitch', t)}
                        onSelect={handleSelectChannel}
                        onHover={setHighlightIndex}
                      />
                    );
                  })}
                </div>
              </>
            )}

            {directTyped && (
              <div className={visibleItems.length > 0 ? 'mt-1 pt-1 border-t border-white/10' : ''}>
                <button
                  type="button"
                  onMouseEnter={() => setHighlightIndex(visibleItems.length)}
                  onClick={() => handleAddDirectTyped(directTyped)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs transition-colors ${
                    highlightIndex === visibleItems.length
                      ? 'bg-white/12 text-textPrimary'
                      : 'text-textSecondary hover:bg-white/8 hover:text-textPrimary'
                  }`}
                >
                  <Plus size={13} className="text-accent shrink-0" />
                  <span className="truncate font-medium">
                    {directTyped.provider !== 'twitch' ? (
                      <Rich
                        id="multi-nook-presets-direct-add-provider"
                        args={{ channel: directTyped.channel, provider: directTyped.provider }}
                        tags={{ name: (c) => <span className="text-textPrimary font-semibold">{c}</span> }}
                      />
                    ) : (
                      <Rich
                        id="multi-nook-presets-direct-add"
                        args={{ channel: directTyped.channel }}
                        tags={{ name: (c) => <span className="text-textPrimary font-semibold">{c}</span> }}
                      />
                    )}
                  </span>
                </button>
              </div>
            )}

            {visibleItems.length === 0 && !directTyped && (
              <div className="px-4 py-3 text-center">
                <span className="text-[12px] text-textMuted">
                  {query
                    ? isSearching
                      ? t('multi-nook-presets-searching-twitch')
                      : t('multi-nook-presets-no-channels-found', { query: searchInput })
                    : followedCount === 0
                      ? t('multi-nook-presets-no-followed-live')
                      : t('multi-nook-presets-type-to-search')}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="text-[11px] font-semibold uppercase tracking-wider text-white/50 px-1 pt-0.5 pb-1">
          {channels.length > 0
            ? t('multi-nook-presets-in-preset-count', { count: channels.length })
            : t('multi-nook-presets-in-preset')}
        </div>
        {channels.length === 0 ? (
          <div className="px-2 py-4 text-center text-[12px] text-textMuted">
            {t('multi-nook-presets-search-above-hint')}
          </div>
        ) : (
          <div className="space-y-0.5 pb-1">
            {channels.map((ch) => (
              <div
                key={makeKey(ch.provider ?? 'twitch', ch.channelLogin)}
                className="group flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-white/[0.06] transition-colors"
              >
                <SevenTvAvatar
                  cosmeticsId={slotSevenTvId(ch)}
                  px={28}
                  motion="hover"
                  src={ch.profileImageUrl || DEFAULT_AVATAR}
                  alt=""
                  onError={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
                    if (img.src !== DEFAULT_AVATAR) img.src = DEFAULT_AVATAR;
                  }}
                  className="w-7 h-7 rounded-full object-cover bg-black/30 shrink-0"
                />
                <span className="flex-1 min-w-0 text-[13px] font-medium text-textPrimary truncate">
                  {ch.channelName || ch.channelLogin}
                </span>
                <Tooltip content={t('common-remove')} delay={200} side="bottom">
                  <button
                    onClick={() => removeChannel(ch)}
                    className={`${GLAZE_PILL} w-6 h-6 flex items-center justify-center hover:text-red-400 shrink-0`}
                  >
                    <X size={13} />
                  </button>
                </Tooltip>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 px-2.5 py-2.5 border-t border-white/[0.06] shrink-0">
        <button
          onClick={onDone}
          className={`${GLAZE_PILL} flex-1 px-3 py-2 text-[13px]`}
        >
          {t('common-cancel')}
        </button>
        <button
          onClick={handleSave}
          disabled={!canSave}
          className={`${ACCENT_BUTTON} flex-1 px-3 py-2 disabled:cursor-not-allowed flex items-center justify-center gap-1.5`}
          style={ACCENT_FILL}
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          {editingId ? t('common-save') : t('multi-nook-presets-create')}
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Icon picker (editor sub-view)                                       */
/* ------------------------------------------------------------------ */

interface CategoryResult {
  id: string;
  name: string;
  box_art_url?: string;
}

/** Box / cover-art URLs carry {width}x{height} placeholders (or a trailing -WxH
 *  suffix); fill them with a small portrait size for the preset icon. */
function sizedBoxArt(url: string | undefined, w: number, h: number): string {
  if (!url) return '';
  if (url.includes('{width}') && url.includes('{height}')) {
    return url.replace('{width}', String(w)).replace('{height}', String(h));
  }
  return url.replace(/-\d+x\d+\.(jpg|jpeg|png)$/i, `-${w}x${h}.$1`);
}

/** Full-width editor sub-view for choosing a preset icon: either a Twitch game
 *  category's cover art (searched live) or one of the preset's channel avatars.
 *  Rendered in place of the fields so it never fights the panel for space. */
const PresetIconPicker: React.FC<{
  channels: MultiNookPresetChannel[];
  current?: MultiNookPresetIcon;
  onPick: (icon: MultiNookPresetIcon | null) => void;
  onBack: () => void;
}> = ({ channels, current, onPick, onBack }) => {
  const t = useT();
  const [tab, setTab] = useState<'game' | 'channel'>(current?.type === 'channel' ? 'channel' : 'game');
  const [gameQuery, setGameQuery] = useState('');
  const [gameResults, setGameResults] = useState<CategoryResult[]>([]);
  const [gameLoading, setGameLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (tab !== 'game') return;
    const focusTimer = setTimeout(() => gameInputRef.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(focusTimer);
  }, [tab]);

  // Debounced category search via the existing Helix-backed command.
  useEffect(() => {
    const q = gameQuery.trim();
    if (!q) {
      setGameResults([]);
      setGameLoading(false);
      if (timer.current) clearTimeout(timer.current);
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    setGameLoading(true);
    timer.current = setTimeout(async () => {
      try {
        const res = (await invoke('search_categories', { query: q, limit: 18 })) as CategoryResult[];
        setGameResults(Array.isArray(res) ? res : []);
      } catch (e) {
        Logger.error('[MultiNookPresets] category search failed', e);
        setGameResults([]);
      } finally {
        setGameLoading(false);
      }
    }, 300);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [gameQuery]);

  // The chosen source is the filled capsule, so it reads clearly at a glance;
  // the other stays a quiet glazed pill.
  const tabClass = (active: boolean) =>
    `flex-1 flex items-center justify-center gap-1.5 py-1.5 ${
      active ? `${ACCENT_BUTTON} !text-[12px]` : `${GLAZE_PILL} text-[12px]`
    }`;

  return (
    <div className="flex flex-col max-h-[80vh]">
      {/* Header */}
      <div className="flex items-center gap-2 px-2.5 pt-2.5 pb-2 shrink-0">
        <button
          onClick={onBack}
          className="chrome-glaze nav-flipper-btn shrink-0"
          style={{ '--nav-btn-size': '24px' } as React.CSSProperties}
          aria-label={t('common-back')}
        >
          <ChevronLeft size={15} />
        </button>
        <span className="flex-1 text-[11px] font-semibold uppercase tracking-wider text-white/50">
          {t('multi-nook-presets-choose-icon')}
        </span>
        {current && (
          <button
            onClick={() => onPick(null)}
            className={`${GLAZE_PILL} h-6 px-2.5 text-[11px] hover:text-red-400`}
          >
            {t('multi-nook-presets-use-default')}
          </button>
        )}
      </div>

      {/* Source tabs */}
      <div className="px-2.5 pb-2 shrink-0">
        <div className="flex items-center gap-1">
          <button onClick={() => setTab('game')} className={tabClass(tab === 'game')} style={tab === 'game' ? ACCENT_FILL : undefined}>
            <Gamepad2 size={13} /> {t('multi-nook-presets-tab-game')}
          </button>
          <button onClick={() => setTab('channel')} className={tabClass(tab === 'channel')} style={tab === 'channel' ? ACCENT_FILL : undefined}>
            <Users size={13} /> {t('multi-nook-presets-tab-channel')}
          </button>
        </div>
      </div>

      {tab === 'game' ? (
        <>
          <div className="px-2.5 pb-2 shrink-0">
            <div className="glass-input flex items-center pl-3 pr-2 h-9">
              <Search size={14} className="text-textMuted shrink-0" />
              <input
                ref={gameInputRef}
                type="text"
                value={gameQuery}
                onChange={(e) => setGameQuery(e.target.value)}
                placeholder={t('multi-nook-presets-search-categories-placeholder')}
                className="bg-transparent border-none text-sm text-textPrimary placeholder:text-textMuted flex-1 px-2 outline-none h-full"
              />
              {gameLoading && <Loader2 size={13} className="text-accent animate-spin shrink-0" />}
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-2.5 pb-3">
            {gameResults.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {gameResults.map((g) => {
                  const art = sizedBoxArt(g.box_art_url, 144, 192);
                  const selected = current?.type === 'game' && current.label === g.name;
                  return (
                    <button
                      key={g.id}
                      onClick={() => onPick({ type: 'game', imageUrl: art, label: g.name })}
                      className={`group flex flex-col items-center gap-1 rounded-lg p-1 transition-colors ${
                        selected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="w-full aspect-[3/4] rounded-md overflow-hidden bg-black/30 ring-1 ring-white/10">
                        {art ? (
                          <img src={art} alt={g.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Gamepad2 size={18} className="text-textMuted" />
                          </div>
                        )}
                      </div>
                      <span
                        className={`w-full text-[10px] font-medium text-center truncate ${
                          selected ? 'text-textPrimary' : 'text-textSecondary group-hover:text-textPrimary'
                        }`}
                      >
                        {g.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="px-4 py-6 text-center text-[12px] text-textMuted">
                {gameQuery.trim()
                  ? gameLoading
                    ? t('multi-nook-presets-searching')
                    : t('multi-nook-presets-no-categories', { query: gameQuery })
                  : t('multi-nook-presets-search-game-hint')}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-2.5 pb-3">
          {channels.length > 0 ? (
            <div className="grid grid-cols-4 gap-2">
              {channels.map((ch) => {
                const avatar = ch.profileImageUrl || DEFAULT_AVATAR;
                const selected = current?.type === 'channel' && current.imageUrl === avatar;
                return (
                  <button
                    key={ch.channelLogin}
                    onClick={() => onPick({ type: 'channel', imageUrl: avatar, label: ch.channelName || ch.channelLogin })}
                    className={`group flex flex-col items-center gap-1 rounded-lg p-1.5 transition-colors ${
                      selected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <img
                      src={avatar}
                      alt=""
                      onError={(e) => {
                        const img = e.currentTarget as HTMLImageElement;
                        if (img.src !== DEFAULT_AVATAR) img.src = DEFAULT_AVATAR;
                      }}
                      className={`w-11 h-11 rounded-full object-cover bg-black/30 ring-2 ${
                        selected ? 'ring-accent/50' : 'ring-transparent group-hover:ring-accent/30'
                      }`}
                    />
                    <span
                      className={`w-full text-[10px] font-medium text-center truncate ${
                        selected ? 'text-textPrimary' : 'text-textSecondary group-hover:text-textPrimary'
                      }`}
                    >
                      {ch.channelName || ch.channelLogin}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-6 text-center text-[12px] text-textMuted">
              {t('multi-nook-presets-add-channels-first')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MultiNookPresets;
