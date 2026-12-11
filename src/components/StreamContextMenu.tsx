import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';
import { streamProvider } from '../utils/streamProvider';
import { favoriteIdOf } from '../utils/favorites';
import { favoriteRefOf, isFavoriteNow, setFavoriteChannel } from '../utils/favoriteDoor';
import { useContextMenuStore } from '../stores/contextMenuStore';
import { useAppStore } from '../stores/AppStore';
import { usemultiNookStore } from '../stores/multiNookStore';
import {
    isChannelQueued,
    isCurrentlyPlayingSoloStream,
    isPlayableQueueProvider,
    queuedFromStream,
    useStreamQueueStore,
} from '../stores/streamQueueStore';
import { MagnifyingGlass, Queue } from 'phosphor-react';
import { LayoutGrid, Heart, UserPlus, UserMinus, Loader2, Scissors, Copy, ClipboardPaste, Type, User, MessageSquarePlus, Share2, Check, SpellCheck, BookPlus, EyeOff, Eye } from 'lucide-react';
import { Logger } from '../utils/logger';
import { invoke } from '@tauri-apps/api/core';
import { shareLinkFor } from '../utils/shareLink';
import { replaceInputRange } from '../utils/chatInputWord';
import { addToCustomDictionary } from '../utils/spellcheck';
import { openExternal } from '../utils/openExternal';
import { buildWebSearchUrl, truncateWebSearchPreview } from '../utils/webSearch';
import { Tooltip } from './ui/Tooltip';
import { gridRefusal } from '../types/providers';
import { LiveAlertMenuRow } from './LiveAlertMenuRow';
import { useT } from '../i18n';

/** Thin shell so closed StreamContextMenu holds zero AppStore / multiNookStore subscriptions. */
export const StreamContextMenu: React.FC = () => {
    const isOpen = useContextMenuStore((s) => s.isOpen);
    if (!isOpen || typeof document === 'undefined') return null;
    return <StreamContextMenuOpen />;
};

const StreamContextMenuOpen: React.FC = () => {
    const t = useT();
    const { closeMenu, toggleFollow } = useContextMenuStore.getState();
    const { isOpen, x, y, stream, inputElement, selectionText, menuType, spellStatus, spell, isFollowing, isCheckingFollow } = useContextMenuStore(
        useShallow((s) => ({
            isOpen: s.isOpen,
            x: s.x,
            y: s.y,
            stream: s.stream,
            inputElement: s.inputElement,
            selectionText: s.selectionText,
            menuType: s.menuType,
            spellStatus: s.spellStatus,
            spell: s.spell,
            isFollowing: s.isFollowing,
            isCheckingFollow: s.isCheckingFollow,
        })),
    );
    const { setProfileModalUser } = useAppStore.getState();
    // Subscribe only to favorite/hidden slices that drive menu labels while open.
    const { hiddenChannels } = useAppStore(
        useShallow((s) => ({
            hiddenChannels: s.settings.hidden_channels,
            favoriteStreamers: s.settings.favorite_streamers,
        })),
    );
    const { addSlot } = usemultiNookStore.getState();
    const slots = usemultiNookStore((s) => s.slots);
    
    const menuRef = useRef<HTMLDivElement>(null);
    const [copied, setCopied] = useState(false);

    // Reset the "copied" confirmation whenever the menu closes or reopens.
    useEffect(() => { if (!isOpen) setCopied(false); }, [isOpen]);

    // Close on escape key
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closeMenu();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, closeMenu]);

    // Positioning: pin the menu's pointer-side EDGE to the click, rather than
    // offsetting the top-left corner by a guessed height.
    //
    // The old approach set `top = y - ESTIMATED_HEIGHT` when flipping upward,
    // which is only correct if the guess matches the real height. The input menu
    // has three very different heights (4 rows when there's nothing to correct,
    // ~6 with one suggestion, ~10 with five plus "Add to dictionary"), and the
    // composer sits at the bottom of the window so it flips every time. Any gap
    // between the guess and reality showed up as the menu floating well above
    // the pointer. Anchoring `bottom` instead means the menu meets the pointer
    // at whatever height it happens to be, and grows away from it.
    const MENU_WIDTH = 200;
    const webSearchUrl =
        menuType === 'selection' || menuType === 'input'
            ? buildWebSearchUrl(selectionText ?? '')
            : null;
    const menuWidth = webSearchUrl ? 260 : MENU_WIDTH;
    const queueItems = useStreamQueueStore((s) => s.items);
    const ESTIMATED_HEIGHT = menuType === 'input' ? 220 : 350;
    const EDGE_GAP = 8;

    const viewportWidth = typeof window === 'undefined' ? 0 : window.innerWidth;
    const viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight;

    // The estimate now only decides WHICH edge to pin, never where it lands, so
    // being off by a few rows costs nothing.
    const flipUp = y + ESTIMATED_HEIGHT > viewportHeight && y > viewportHeight - y;
    const flipLeft = x + menuWidth > viewportWidth;

    // Written out in full rather than assembled from fragments: Tailwind only
    // emits classes it can find as literal strings in the source.
    const transformOrigin = flipUp
        ? (flipLeft ? 'origin-bottom-right' : 'origin-bottom-left')
        : (flipLeft ? 'origin-top-right' : 'origin-top-left');

    const placement: React.CSSProperties = {
        ...(flipUp ? { bottom: viewportHeight - y } : { top: y }),
        ...(flipLeft ? { right: viewportWidth - x } : { left: x }),
        // A menu taller than the space it has scrolls rather than running off
        // the screen — reachable either way.
        maxHeight: Math.max(120, (flipUp ? y : viewportHeight - y) - EDGE_GAP),
    };

    if (!isOpen || typeof document === 'undefined') return null;

    const handleSearchWeb = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!webSearchUrl) return;
        closeMenu();
        const ok = await openExternal(webSearchUrl);
        if (!ok) {
            useAppStore.getState().addToast('Could not open browser for web search.', 'error');
        }
    };

    const webSearchLabel = webSearchUrl
        ? t('ctx-search-web-for', { query: truncateWebSearchPreview(selectionText ?? '') })
        : '';

    if (menuType === 'input' && inputElement) {
        const handleCut = (e: React.MouseEvent) => {
            e.stopPropagation();
            inputElement.focus();
            document.execCommand('cut');
            closeMenu();
        };

        const handleCopy = (e: React.MouseEvent) => {
            e.stopPropagation();
            inputElement.focus();
            document.execCommand('copy');
            closeMenu();
        };

        const handlePaste = async (e: React.MouseEvent) => {
            e.stopPropagation();
            try {
                // Bypass Tauri frontend capabilities and call Rust backend directly
                const text = await invoke<string>('read_clipboard_text_native');
                if (!text) {
                    closeMenu();
                    return;
                }

                const start =
                    inputElement instanceof HTMLInputElement || inputElement instanceof HTMLTextAreaElement
                        ? inputElement.selectionStart ?? 0
                        : 0;
                const end =
                    inputElement instanceof HTMLInputElement || inputElement instanceof HTMLTextAreaElement
                        ? inputElement.selectionEnd ?? 0
                        : 0;

                replaceInputRange(inputElement, start, end, text);
            } catch (err) {
                Logger.error("Failed to paste", err);
            }
            closeMenu();
        };

        const handleSelectAll = (e: React.MouseEvent) => {
            e.stopPropagation();
            inputElement.focus();
            document.execCommand('selectAll');
            closeMenu();
        };

        const applySuggestion = (e: React.MouseEvent, suggestion: string) => {
            e.stopPropagation();
            if (!spell) return;
            // Only the letters are replaced — the range excludes surrounding
            // punctuation, so "recieve," becomes "receive," and not "receive".
            replaceInputRange(inputElement, spell.start, spell.end, suggestion);
            closeMenu();
        };

        const handleAddToDictionary = (e: React.MouseEvent) => {
            e.stopPropagation();
            if (!spell) return;
            void addToCustomDictionary(spell.word);
            closeMenu();
        };

        const rowClass = 'flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-white hover:bg-white/[0.06] transition-all';

        return createPortal(
            <div 
                className="fixed inset-0 z-[var(--sn-z-context-menu)] cursor-default"
                onPointerDown={(e) => {
                    e.stopPropagation();
                    closeMenu();
                }}
                onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    closeMenu();
                }}
            >
                <div
                    ref={menuRef}
                    className={`absolute ${webSearchUrl ? 'w-[260px]' : 'w-44'} glass-flyout rounded-xl flex flex-col overflow-y-auto scrollbar-thin animate-in fade-in zoom-in-95 duration-150 ${transformOrigin}`}
                    style={placement}
                    onPointerDown={(e) => e.stopPropagation()}
                    onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                    }}
                >
                    {/* Spelling sits above the editing actions: when there IS a
                        correction to offer, it's the reason the menu was opened. */}
                    {spellStatus === 'checking' && (
                        <div className="flex items-center gap-2 px-2 py-2 text-sm font-medium text-textMuted">
                            <Loader2 size={16} className="animate-spin" />
                            <span>{t('ctx-checking-spelling')}</span>
                        </div>
                    )}
                    {spellStatus === 'ready' && spell && (
                        <>
                            {spell.suggestions.map((suggestion) => (
                                <button
                                    key={suggestion}
                                    onClick={(e) => applySuggestion(e, suggestion)}
                                    className={rowClass}
                                >
                                    <SpellCheck size={16} />
                                    <span className="truncate">{suggestion}</span>
                                </button>
                            ))}
                            <button onClick={handleAddToDictionary} className={rowClass}>
                                <BookPlus size={16} />
                                <span>{t('ctx-add-dictionary')}</span>
                            </button>
                            <div className="h-px bg-white/[0.06] my-1 mx-2" />
                        </>
                    )}
                    <button onClick={handleCut} className={rowClass}>
                        <Scissors size={16} />
                        <span>{t('ctx-cut')}</span>
                    </button>
                    <button onClick={handleCopy} className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-white hover:bg-white/[0.06] transition-all">
                        <Copy size={16} />
                        <span>{t('ctx-copy')}</span>
                    </button>
                    {webSearchUrl && (
                        <button onClick={handleSearchWeb} className={rowClass}>
                            <MagnifyingGlass size={16} className="shrink-0" />
                            <span className="min-w-0 truncate">{webSearchLabel}</span>
                        </button>
                    )}
                    <button onClick={handlePaste} className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-white hover:bg-white/[0.06] transition-all">
                        <ClipboardPaste size={16} />
                        <span>{t('ctx-paste')}</span>
                    </button>
                    <div className="h-px bg-white/[0.06] my-1 mx-2" />
                    <button onClick={handleSelectAll} className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-white hover:bg-white/[0.06] transition-all">
                        <Type size={16} />
                        <span>{t('ctx-select-all')}</span>
                    </button>
                </div>
            </div>,
            document.body,
        );
    }

    if (menuType === 'selection') {
        const handleCopy = async (e: React.MouseEvent) => {
            e.stopPropagation();
            if (selectionText) {
                try {
                    await navigator.clipboard.writeText(selectionText);
                } catch (err) {
                    Logger.error("Failed to copy", err);
                }
            }
            closeMenu();
        };

        return createPortal(
            <div 
                className="fixed inset-0 z-[var(--sn-z-context-menu)] cursor-default"
                onPointerDown={(e) => {
                    e.stopPropagation();
                    closeMenu();
                }}
                onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    closeMenu();
                }}
            >
                <div
                    ref={menuRef}
                    className={`absolute ${webSearchUrl ? 'w-[260px]' : 'w-44'} glass-flyout rounded-xl flex flex-col overflow-y-auto scrollbar-thin animate-in fade-in zoom-in-95 duration-150 ${transformOrigin}`}
                    style={placement}
                    onPointerDown={(e) => e.stopPropagation()}
                    onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                    }}
                >
                    <button onClick={handleCopy} className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-white hover:bg-white/[0.06] transition-all">
                        <Copy size={16} />
                        <span>{t('ctx-copy')}</span>
                    </button>
                    {webSearchUrl && (
                        <button onClick={handleSearchWeb} className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-white hover:bg-white/[0.06] transition-all">
                            <MagnifyingGlass size={16} className="shrink-0" />
                            <span className="min-w-0 truncate">{webSearchLabel}</span>
                        </button>
                    )}
                </div>
            </div>,
            document.body,
        );
    }

    if (!stream || menuType !== 'stream') return null;

    // `favoriteIdOf`, never the raw `user_id`: Kick and Twitch both use numeric
    // ids, so right-clicking a Kick row used to write a key that could collide
    // with a Twitch favourite (and never resolve as live either way).
    const favoriteId = favoriteIdOf(stream);
    const favoriteRef = favoriteRefOf(stream);
    const isFavorite = isFavoriteNow(favoriteRef);
    const hasRoomForMultiNook = slots.length < 25;
    // Two separate reasons the item can be unavailable, and they read
    // differently: the grid is full, or this platform cannot be a tile at all.
    const gridProvider = streamProvider(stream);
    const providerRefusal = gridRefusal(gridProvider);
    const canAddToGrid = hasRoomForMultiNook && !providerRefusal;
    const canQueue = isPlayableQueueProvider(gridProvider);
    const inQueue = canQueue && isChannelQueued(queueItems, stream);
    const isPlayingNow = canQueue && !inQueue && isCurrentlyPlayingSoloStream(stream);

    const handleToggleQueue = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!canQueue || isPlayingNow) return;
        const item = queuedFromStream(stream);
        const queueStore = useStreamQueueStore.getState();
        if (inQueue) {
            void queueStore.remove(item.provider, item.login, item.userId);
            useAppStore.getState().addToast(`Removed ${stream.user_name || stream.user_login} from queue`, 'info');
        } else {
            void queueStore.add(item).then((ok) => {
                if (ok) {
                    useAppStore.getState().addToast(`Added ${stream.user_name || stream.user_login} to queue`, 'info');
                }
            });
        }
        closeMenu();
    };

    const handleFavorite = (e: React.MouseEvent) => {
        e.stopPropagation();
        // Rust names the channel, a YouTube row known only by its video included.
        void setFavoriteChannel(favoriteRef, !isFavorite);
        closeMenu();
    };

    // Rust drops a hidden channel from every browse list it builds and
    // answers; search, follows and favorites still show it, which is where
    // the same item reads Show channel.
    const hiddenEntry = favoriteId ? hiddenChannels?.find((c) => c.id === favoriteId) : undefined;
    const name = stream.user_name || stream.user_login;
    const handleHide = (e: React.MouseEvent) => {
        e.stopPropagation();
        closeMenu();
        if (!favoriteId) return;
        const { addToast, openSettings } = useAppStore.getState();
        if (hiddenEntry) {
            // Showing undoes what hiding did, a Twitch block included.
            const unblock = hiddenEntry.blocked
                ? invoke('set_hidden_channel_blocked', { id: favoriteId, blocked: false })
                : Promise.resolve();
            unblock
                .then(() => invoke('set_channel_hidden', { channel: hiddenEntry, hidden: false }))
                .then(() => addToast(hiddenEntry.blocked ? `${name} shows again and is unblocked on Twitch.` : `${name} shows again.`, 'info'))
                .catch((err) => addToast(typeof err === 'string' ? err : `Could not show ${name} again`, 'error'));
            return;
        }
        invoke('set_channel_hidden', {
            provider: favoriteRef.provider,
            userId: favoriteRef.userId ?? null,
            userLogin: favoriteRef.userLogin,
            userName: favoriteRef.userName ?? null,
            avatar: favoriteRef.avatar ?? null,
            hidden: true,
        })
            .then(() => {
                // A grid already on screen came from an answer Rust cannot
                // take back; it drops the card now (Home listens).
                window.dispatchEvent(new CustomEvent('sn:channel-hidden', { detail: favoriteId }));
                const isTwitch = streamProvider(stream) === 'twitch';
                addToast(
                    `${name} is hidden.`,
                    'info',
                    isTwitch
                        ? {
                              label: 'Also block on Twitch',
                              onClick: () => {
                                  invoke('set_hidden_channel_blocked', { id: favoriteId, blocked: true })
                                      .then(() => addToast(`${name} is blocked on Twitch.`, 'success'))
                                      .catch((err) => addToast(typeof err === 'string' ? err : `Could not block ${name}`, 'error'));
                              },
                          }
                        : { label: 'Hidden channels', onClick: () => openSettings('Interface', 'settings-section-hidden-channels') },
                );
            })
            .catch((err) => Logger.warn('[StreamContextMenu] Could not hide the channel:', err));
    };

    const handleMultiNook = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!canAddToGrid) return;

        // Trigger flying animation from context menu click position
        usemultiNookStore.getState().triggerAddAnimation(x, y, stream.user_login, gridProvider);
        addSlot(stream.user_login, gridProvider);

        closeMenu();
    };

    // Open the streamer's chat in a new MultiChat popout window without
    // starting their stream. Useful when you want chat-only mode without
    // committing CPU/bandwidth to playing the video — the popout polls live
    // metadata (viewer count, uptime, etc.) but never starts playback.
    const handleOpenInMultiChat = async (e: React.MouseEvent) => {
        e.stopPropagation();
        closeMenu();
        try {
            const { openMultiChatWindow } = await import('../utils/multichatWindow');
            await openMultiChatWindow({
                channel: stream.user_login,
                channelId: stream.user_id || undefined,
                channelName: stream.user_name || undefined,
            });
        } catch (err) {
            Logger.error('[StreamContextMenu] openMultiChatWindow failed:', err);
        }
    };

    // Copy the shareable web link. It resolves on streamnook.app, which opens the
    // app when installed and falls back to the platform's own page otherwise. Shows an inline check
    // confirmation, then dismisses so the menu isn't left hanging.
    const handleShare = async (e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            await navigator.clipboard.writeText(await shareLinkFor(stream));
            setCopied(true);
            window.setTimeout(() => { setCopied(false); closeMenu(); }, 1100);
        } catch (err) {
            Logger.error('[StreamContextMenu] Failed to copy share link:', err);
            closeMenu();
        }
    };

    const handleFollow = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isCheckingFollow) return;
        toggleFollow();
    };

    return createPortal(
        <div 
            className="fixed inset-0 z-[var(--sn-z-context-menu)] cursor-default"
            onPointerDown={(e) => {
                e.stopPropagation();
                closeMenu();
            }}
            onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                closeMenu();
            }}
        >
            {/* Global SVG Definitions for Liquid Glass Heart (Local Fallback) */}
            <svg width="0" height="0" className="absolute pointer-events-none">
                <defs>
                    <linearGradient id="glass-heart-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="rgba(255, 255, 255, 0.4)" />
                        <stop offset="30%" stopColor="rgba(236, 72, 153, 0.2)" />
                        <stop offset="100%" stopColor="rgba(236, 72, 153, 0.6)" />
                    </linearGradient>
                    <linearGradient id="glass-heart-stroke" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="rgba(255, 255, 255, 0.8)" />
                        <stop offset="100%" stopColor="rgba(255, 255, 255, 0.1)" />
                    </linearGradient>
                </defs>
            </svg>

            <div
                ref={menuRef}
                className={`absolute w-48 glass-flyout rounded-xl flex flex-col overflow-y-auto scrollbar-thin animate-in fade-in zoom-in-95 duration-150 ${transformOrigin}`}
                style={placement}
                onPointerDown={(e) => e.stopPropagation()} // Prevent closing when interacting with menu
                onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                }}
            >
                {/* Header (View Profile Action) */}
                <button 
                    onClick={(e) => {
                        e.stopPropagation();
                        setProfileModalUser(stream);
                        closeMenu();
                    }}
                    className="w-full text-left px-2 py-2 border-b border-white/[0.06] mb-1 rounded-t-lg hover:bg-white/[0.06] transition-colors group flex items-center justify-between"
                >
                    <div>
                        <span className="text-xs font-semibold text-textPrimary group-hover:text-accent transition-colors truncate block">
                            {stream.user_name}
                        </span>
                        <span className="text-[10px] text-textMuted uppercase tracking-wider block mt-0.5 group-hover:text-accent/70 transition-colors">
                            {t('ctx-view-profile')}
                        </span>
                    </div>
                    <User size={14} className="text-textMuted group-hover:text-accent transition-colors" />
                </button>

                {/* Add to MultiNook */}
                <Tooltip
                    content={providerRefusal ?? (hasRoomForMultiNook ? '' : t('ctx-grid-full'))}
                    side="right"
                    disabled={canAddToGrid}
                >
                <button
                    onClick={handleMultiNook}
                    disabled={!canAddToGrid}
                    className={`flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium transition-all w-full ${
                        canAddToGrid
                            ? 'text-textSecondary hover:text-white hover:bg-white/[0.06]'
                            : 'text-textMuted opacity-50 cursor-not-allowed'
                    }`}
                >
                    <LayoutGrid size={16} />
                    <span>{t('ctx-add-multinook')}</span>
                </button>
                </Tooltip>

                {canQueue && (
                    <button
                        type="button"
                        onClick={handleToggleQueue}
                        disabled={isPlayingNow}
                        className={`flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium transition-all w-full ${
                            isPlayingNow
                                ? 'text-textMuted opacity-55 cursor-not-allowed'
                                : inQueue
                                    ? 'text-accent hover:bg-textPrimary/[0.06]'
                                    : 'text-textSecondary hover:text-textPrimary hover:bg-textPrimary/[0.06]'
                        }`}
                    >
                        <Queue size={16} className="shrink-0" />
                        <span className="flex flex-col text-left leading-tight">
                            <span>{inQueue ? 'Remove from queue' : 'Add to queue'}</span>
                            {isPlayingNow && (
                                <span className="text-[11px] font-normal text-textMuted">Currently playing</span>
                            )}
                        </span>
                    </button>
                )}

                {/* Open chat in MultiChat — spawns a popout window pre-loaded
                    with this channel. Doesn't start the stream; chat only. */}
                <button
                    onClick={handleOpenInMultiChat}
                    className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-accent hover:bg-white/[0.06] transition-all"
                >
                    <MessageSquarePlus size={16} />
                    <span>{t('ctx-popout-chat')}</span>
                </button>

                {/* Share. Copies the stream's streamnook.app link. The icon and
                    label swap to a check + confirmation on copy, with a little pop. */}
                <button
                    onClick={handleShare}
                    className={`flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium transition-all ${
                        copied
                            ? 'text-green-400'
                            : 'text-textSecondary hover:text-accent hover:bg-white/[0.06]'
                    }`}
                >
                    <span key={copied ? 'copied' : 'share'} className="inline-flex animate-in zoom-in-50 duration-200">
                        {copied ? <Check size={16} /> : <Share2 size={16} />}
                    </span>
                    <span>{copied ? t('ctx-link-copied') : t('ctx-share')}</span>
                </button>

                {/* Favorite: every row, since Rust names the channel itself */}
                {(
                <button
                    onClick={handleFavorite}
                    className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-pink-400 hover:bg-white/[0.06] transition-all"
                >
                    <Heart 
                        size={16} 
                        fill={isFavorite ? 'url(#glass-heart-fill)' : 'none'} 
                        stroke={isFavorite ? 'url(#glass-heart-stroke)' : 'currentColor'}
                        strokeWidth={isFavorite ? 1.5 : 2}
                        className={isFavorite ? 'drop-shadow-[0_4px_8px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]' : ''} 
                    />
                    <span>{isFavorite ? t('ctx-unfavorite') : t('ctx-favorite')}</span>
                </button>
                )}

                {/* Hide from browsing */}
                {favoriteId && (
                <button
                    onClick={handleHide}
                    className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-textPrimary hover:bg-white/[0.06] transition-all"
                >
                    {hiddenEntry ? <Eye size={16} /> : <EyeOff size={16} />}
                    <span>{hiddenEntry ? t('ctx-show-channel') : t('ctx-hide-channel')}</span>
                </button>
                )}

                {/* Follow / Unfollow */}
                <button
                    onClick={handleFollow}
                    disabled={isCheckingFollow || isFollowing === null}
                    className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-purple-400 hover:bg-white/[0.06] transition-all"
                >
                    {isCheckingFollow ? (
                        <>
                            <Loader2 size={16} className="animate-spin text-textMuted" />
                            <span className="text-textMuted">{t('ctx-checking')}</span>
                        </>
                    ) : isFollowing ? (
                        <>
                            <UserMinus size={16} className="text-red-400" />
                            <span className="text-red-400">{t('ctx-unfollow')}</span>
                        </>
                    ) : (
                        <>
                            <UserPlus size={16} className="text-green-400" />
                            <span className="text-green-400">{t('ctx-follow')}</span>
                        </>
                    )}
                </button>

                {/* Live alerts: last; its slot is there from the first frame and
                    only its value waits, so nothing moves in either menu anchoring. */}
                <LiveAlertMenuRow
                    stream={stream}
                    className="flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-textSecondary hover:text-textPrimary hover:bg-white/[0.06] transition-all"
                />
            </div>
        </div>,
        document.body,
    );
};

