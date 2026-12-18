// The message box's settings-driven look, shared by chat's composer
// (ChatWidget) and Settings > Chat's preview, so the preview draws the box
// from the same code chat does: which prompt shows, whether the emote button
// and the wallet balance show, the room modes as chip or prompt, and the
// field's and Send button's looks.
import type { CSSProperties } from 'react';
import type { ChatInputSettings } from '../../types';
import type { RoomModeView } from '../../stores/chatConnectionStore';
import { t as defaultT, type TranslateFn } from '../../i18n';
import { summarizeRoomModes } from './roomModeSummary';

/** What the composer's situation is, beyond your settings. */
export interface ComposerSituation {
  /** You can send here (signed in on this platform). */
  canSend: boolean;
  provider: string;
  /** Twitch wants you to sign in again before you can send. */
  signInOwed: boolean;
  watchStreak: boolean;
  resub: boolean;
  /** Sub-only, and you cannot bypass it. */
  subOnlyBlocked: boolean;
  inputDisabled: boolean;
  /** The room's modes as Rust words them (null when it reports none). */
  roomModes: RoomModeView | null;
}

export interface ComposerLook {
  showEmoteButton: boolean;
  showPointsBalance: boolean;
  pointsBalanceInline: boolean;
  hideBitsBalance: boolean;
  walletGains: 'chest' | 'all';
  /** The room's modes for the chip at the field's end (null: none, or shown
   *  as the prompt instead). */
  roomModesChip: RoomModeView | null;
  /** The prompt in the empty field, full and for a narrow row. */
  placeholder: string;
  placeholderNarrow: string;
  /** The box shows the idle "Send a message", so its hints may teach what the
   *  emote menu holds. Any prompt saying something you can act on (sign in,
   *  a streak, a room mode, sub-only) wins over them, and a disabled or
   *  prompt-less box teaches nothing. */
  teaches: boolean;
}

/** Your Chat Input settings applied to the composer's situation. */
export function composerLook(
  prefs: ChatInputSettings | undefined,
  s: ComposerSituation,
  translate: TranslateFn = defaultT,
): ComposerLook {
  const roomModes = (prefs?.show_room_modes ?? true) && s.roomModes && s.roomModes.modes.length > 0 ? s.roomModes : null;
  const roomModesAsPrompt = prefs?.room_modes_style !== 'chip';
  const modeSummary = roomModes ? summarizeRoomModes(roomModes) : null;
  const roomModePrompt = roomModesAsPrompt ? (modeSummary?.prompt ?? roomModes?.prompt ?? null) : null;
  const roomModePromptShort = roomModesAsPrompt ? (modeSummary?.promptShort ?? roomModes?.prompt_short ?? null) : null;
  const full = !s.canSend
    ? s.provider === 'twitch'
      ? translate('chat-signin-banner')
      : s.provider === 'kick'
      ? translate('chat-connect-kick')
      : s.provider === 'youtube'
      ? translate('chat-connect-youtube')
      : translate('chat-connect-tiktok')
    : s.signInOwed
    ? translate('chat-signin-again')
    : s.watchStreak
    ? translate('chat-watch-streak')
    : s.resub
    ? translate('chat-resub')
    : roomModePrompt ?? (s.subOnlyBlocked ? translate('chat-sub-only') : translate('chat-send-placeholder'));
  // The same prompt in a word or two for a narrow composer row, where the
  // full one is cut mid-word: Chromium draws no ellipsis on a textarea
  // placeholder. utils/composerNarrow.ts swaps between the two.
  const narrow = !s.canSend
    ? translate('chat-connect-narrow')
    : s.signInOwed
    ? translate('chat-connect-narrow')
    : s.watchStreak || s.resub
    ? translate('chat-send-narrow')
    : roomModePromptShort ?? (s.subOnlyBlocked ? translate('chat-sub-only-narrow') : translate('chat-send-narrow'));
  // The placeholder keeps its text whenever it is saying something the user
  // can act on (connect your account, sub-only, a room mode), so hiding it
  // only ever drops the idle "Send a message" prompt.
  const placeholder = prefs?.hide_placeholder && !s.inputDisabled && !s.watchStreak && !roomModePrompt ? '' : full;
  return {
    showEmoteButton: !prefs?.hide_emote_button,
    showPointsBalance: !prefs?.hide_points_balance,
    pointsBalanceInline: !!prefs?.show_points_balance_inline,
    hideBitsBalance: prefs?.hide_bits_balance === true,
    walletGains: prefs?.wallet_gains === 'chest' ? 'chest' : 'all',
    roomModesChip: roomModes && !roomModesAsPrompt ? roomModes : null,
    placeholder,
    placeholderNarrow: placeholder ? narrow : '',
    teaches:
      s.canSend &&
      !s.signInOwed &&
      !s.watchStreak &&
      !s.resub &&
      !roomModePrompt &&
      // A mode that stops you, or a warning to acknowledge, says so in the
      // chip style too: nothing to teach over it.
      !s.roomModes?.blocked &&
      !s.roomModes?.warning &&
      !s.subOnlyBlocked &&
      !s.inputDisabled &&
      !prefs?.hide_placeholder,
  };
}

/** 36px clears the inset emote button; 12px is the plain inset once it is
 *  hidden; the send-as picker takes 74px. */
export const composerPaddingLeft = (sendAsPicker: boolean, emoteButton: boolean) =>
  `${sendAsPicker ? 74 : emoteButton ? 36 : 12}px`;

export const COMPOSER_LINE_HEIGHT = 1.4;
export const COMPOSER_MIN_HEIGHT_IN_SHELL = 34;
export const COMPOSER_MIN_HEIGHT_STANDALONE = 36;

/** Shared vertical padding for the composer textarea, hint layer, /remind
 *  backdrop and spellcheck underlay so single-line text and caret sit
 *  optically centered beside the inset deck icon at any chat font size. */
export function composerVerticalPadding(
  fontPx = 14,
  inShell = true,
  compactBottom = false,
): { paddingTop: string; paddingBottom: string; minHeight: string } {
  const minH = inShell ? COMPOSER_MIN_HEIGHT_IN_SHELL : COMPOSER_MIN_HEIGHT_STANDALONE;
  const linePx = fontPx * COMPOSER_LINE_HEIGHT;
  const halfSlack = Math.max(6, (minH - linePx) / 2);
  // Latin cap-height sits ~0.8–1px above line-box geometric center due to descender room.
  const top = Math.round((halfSlack + 1) * 2) / 2;
  const bottom = compactBottom ? 4 : Math.max(4, Math.round((halfSlack - 1) * 2) / 2);
  return {
    paddingTop: `${top}px`,
    paddingBottom: `${bottom}px`,
    minHeight: `${minH}px`,
  };
}

export function composerShellLook(o: {
  watchStreak: boolean;
  commandValid: boolean;
  isCommand: boolean;
  /** While a reply is open, the answered author's color (chat/replyThread replyTint). */
  replyTint?: string;
}): { className: string; style: CSSProperties } {
  const className = `glass-input flex w-full flex-col transition-all duration-300 ${
    o.watchStreak
      ? 'ring-2 ring-amber-500/50 bg-amber-500/5 shadow-[0_0_15px_color-mix(in_srgb,var(--color-warning)_15%,transparent)]'
      : ''
  }`;
  const style: CSSProperties =
    o.commandValid && !o.watchStreak
      ? {
          backgroundColor: 'rgba(200, 224, 232, 0.1)',
          borderColor: 'var(--color-accent)',
          boxShadow: '0 0 16px color-mix(in srgb, var(--color-accent-neon) 25%, transparent), inset 4px 4px 10px -3px rgba(0, 0, 0, 0.6)',
        }
      : o.isCommand && !o.watchStreak
      ? {
          backgroundColor: 'rgba(255, 255, 255, 0.04)',
          borderColor: 'rgba(255, 255, 255, 0.2)',
        }
      : o.replyTint && !o.watchStreak
      ? { borderColor: `color-mix(in srgb, ${o.replyTint} 45%, transparent)` }
      : {};
  return { className, style };
}

/** The message field's look for what it holds. */
export function composerInputLook(o: {
  remindOverlay: boolean;
  watchStreak: boolean;
  commandValid: boolean;
  isCommand: boolean;
  paddingLeft: string;
  inShell?: boolean;
  fontSizePx?: number;
  compactBottom?: boolean;
}): { className: string; style: CSSProperties } {
  const inShell = !!o.inShell;
  const vertical = composerVerticalPadding(o.fontSizePx, inShell, !!o.compactBottom);
  const className = `sn-composer-input relative block w-full text-sm resize-none overflow-hidden scrollbar-thin leading-[1.4] self-center transition-all duration-300 ${
    inShell ? 'bg-transparent border-0 outline-none focus:outline-none' : o.remindOverlay ? '' : 'glass-input'
  } ${
    o.watchStreak
      ? inShell
        ? 'placeholder-amber-500/60 text-textPrimary'
        : 'ring-2 ring-amber-500/50 bg-amber-500/5 shadow-[0_0_15px_color-mix(in_srgb,var(--color-warning)_15%,transparent)] placeholder-amber-500/60 text-textPrimary'
      : o.commandValid && !o.remindOverlay
      ? 'font-bold tracking-wide'
      : ''
  }`;
  const style: CSSProperties = {
    minHeight: vertical.minHeight,
    maxHeight: '120px',
    paddingTop: vertical.paddingTop,
    paddingBottom: vertical.paddingBottom,
    paddingLeft: o.paddingLeft,
    paddingRight: 'var(--sn-room-pad, 12px)',
    ...(o.remindOverlay
      ? {
          color: 'transparent',
          caretColor: 'var(--color-text-primary)',
          background: 'transparent',
          border: inShell ? 0 : '1px solid transparent',
          boxShadow: 'none',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
          wordSpacing: '0.4em',
          transition: 'none',
        }
      : o.commandValid && !o.watchStreak
      ? inShell
        ? { color: 'var(--color-accent)' }
        : {
            backgroundColor: 'rgba(200, 224, 232, 0.1)',
            borderColor: 'var(--color-accent)',
            boxShadow: '0 0 16px color-mix(in srgb, var(--color-accent-neon) 25%, transparent), inset 4px 4px 10px -3px rgba(0, 0, 0, 0.6)',
            color: 'var(--color-accent)',
          }
      : o.isCommand && !o.watchStreak
      ? inShell
        ? { color: 'var(--color-text-primary)' }
        : {
            backgroundColor: 'rgba(255, 255, 255, 0.04)',
            borderColor: 'rgba(255, 255, 255, 0.2)',
            color: 'var(--color-text-primary)',
          }
      : { color: 'var(--color-text-primary)' }),
  };
  return { className, style };
}

export type SendVisualState = 'idle' | 'locked' | 'ready' | 'reply' | 'command' | 'cheer' | 'streak' | 'slow';

export function resolveSendVisualState(o: {
  disabled: boolean;
  ready: boolean;
  locked?: boolean;
  watchStreak?: boolean;
  resub?: boolean;
  commandValid?: boolean;
  replyTint?: string;
  cheerActive?: boolean;
  slowRemaining?: number;
  restricted?: boolean;
}): SendVisualState {
  if (o.restricted) return 'idle';
  if (o.locked) return 'locked';
  if (!o.watchStreak && (o.slowRemaining ?? 0) > 0) return 'slow';
  if (o.disabled || !o.ready) return 'idle';
  if (o.watchStreak || o.resub) return 'streak';
  if (o.cheerActive) return 'cheer';
  if (o.commandValid) return 'command';
  if (o.replyTint) return 'reply';
  return 'ready';
}

/** The Send button's look. */
export const sendButtonClass = (watchStreak: boolean) =>
  `sn-send-btn sn-composer-tool relative flex-shrink-0 flex items-center justify-center self-center w-9 h-9 rounded-[10px] disabled:cursor-not-allowed ${
    watchStreak ? 'sn-send-btn--streak text-white' : 'glass-button text-white'
  }`;

