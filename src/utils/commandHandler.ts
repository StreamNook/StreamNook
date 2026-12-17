// Slash commands run in Rust: `run_slash_command` (services/slash_dispatch.rs)
// parses the line, does the work and answers what the composer does next.
// This file only applies that answer: the toasts, the page actions Rust cannot
// take (slashUi.ts), the lines printed in the room, and the text to send.

import { invoke } from '@tauri-apps/api/core';
import { t as translate } from '../i18n';
import { useAppStore } from '../stores/AppStore';
import { usePinStore } from '../stores/pinStore';
import { useSendAccountStore } from '../stores/sendAccountStore';
import { throwIfSlowModeRefused, TwitchSlowModeError } from '../stores/chatSlowModeStore';
import { Logger } from './logger';
import { IS_ANDROID, IS_MOBILE } from './platform';
import { applySlashUi, noticeIn, type SlashUi } from './slashUi';
import { getListening } from './songListening';

export { noticeIn } from './slashUi';

export interface SlashOutcome {
  /** False: not a command StreamNook runs; send the text as typed. */
  handled: boolean;
  /** Text to send as an ordinary chat message in the room. */
  send: string | null;
  /** The parent message `send` replies to (/reply). */
  reply_to?: string;
  /** Pin `send` once Twitch has given it an id (/pin <message>). */
  pin_after_send?: boolean;
  clear_draft: boolean;
  toasts: { text: string; kind: 'success' | 'error' | 'info' }[];
  /** Lines printed in this room's chat that only you see. */
  notices: string[];
  ui: SlashUi | null;
}

const PLATFORM = IS_ANDROID ? 'android' : IS_MOBILE ? 'ios' : 'desktop';

/** Ask Rust to run `text` typed in `channel` (a bare Twitch login, or a
 *  provider room key such as `kick:slug`). */
export function runSlashCommand(text: string, broadcasterId: string, channel: string, depth = 0): Promise<SlashOutcome> {
  const accountId = useSendAccountStore.getState().sendAsId ?? null;
  return invoke<SlashOutcome>('run_slash_command', {
    channel,
    broadcasterId,
    text,
    depth,
    platform: PLATFORM,
    accountId,
  });
}

/** Send `text` with a reply parent or a pin, through the chat store's own send
 *  path (the optimistic row and its reconciliation live there). */
async function sendSpecial(channel: string, text: string, replyTo: string | undefined, pin: boolean): Promise<void> {
  const addToast = useAppStore.getState().addToast;
  const user = useAppStore.getState().currentUser;
  if (!user) {
    addToast(
      pin ? translate('command-handler-pin-sign-in') : translate('command-handler-reply-sign-in'),
      'error',
    );
    return;
  }
  const { sendChannelMessage } = await import('../stores/chatConnectionStore');
  const info = {
    username: user.login || user.username,
    displayName: user.display_name || user.username,
    userId: user.user_id,
    color: undefined,
    badges: '',
  };
  try {
    const outcome = await sendChannelMessage(channel, text, info, replyTo, null, pin ? { pinAfterSend: true } : undefined);
    if (!outcome) {
      addToast(
        pin ? translate('command-handler-pin-not-connected') : translate('command-handler-not-connected'),
        'error',
      );
      return;
    }
    // A dropped message is not pinned. Desktop prints Twitch's reason in the
    // room; the phone prints no row for it, so it is said here.
    if (!outcome.is_sent && outcome.unconfirmed) {
      if (pin) addToast(translate('command-handler-pin-unconfirmed'), 'warning');
      return;
    }
    if (outcome.held) {
      if (pin) addToast(translate('command-handler-pin-automod-held'), 'warning');
      return;
    }
    if (!outcome.is_sent) {
      throwIfSlowModeRefused(outcome);
      if (IS_MOBILE && outcome.drop_reason) {
        addToast(translate('command-handler-not-sent', { reason: outcome.drop_reason }), 'error');
      } else if (pin && !outcome.drop_reason) {
        addToast(translate('command-handler-pin-not-sent'), 'error');
      }
      return;
    }
    if (!pin) return;
    if (outcome.pin_error) {
      addToast(outcome.pin_error, 'error');
      return;
    }
    usePinStore.getState().requestRefresh();
    addToast(translate('command-handler-pin-sent'), 'success');
  } catch (err: unknown) {
    if (err instanceof TwitchSlowModeError) throw err;
    addToast(
      typeof err === 'string'
        ? err
        : pin
          ? translate('command-handler-pin-failed')
          : translate('command-handler-reply-failed'),
      'error',
    );
  }
}

/** Apply an answer in the room it was typed in. `source`: the chat pane it was
 *  typed in, so a page action meant for that pane (/poll, /clearmessages)
 *  reaches only it. */
export async function applySlashOutcome(
  outcome: SlashOutcome,
  channel: string,
  broadcasterId: string,
  sendMessageToChat: (msg: string) => void,
  source = '',
): Promise<void> {
  const addToast = useAppStore.getState().addToast;
  for (const t of outcome.toasts) addToast(t.text, t.kind);
  // Android says "Listening..." in chat for /song; a /song while a listening
  // already runs says nothing. Read before the ui runs, which starts this
  // command's own listening.
  const quiet = IS_ANDROID && outcome.ui?.kind === 'identify_song' && getListening() !== null;
  // Before the lines, so /clearmessages prints into the emptied chat and
  // /reconnect says so after the reload.
  if (outcome.ui) await applySlashUi(outcome.ui, channel, broadcasterId, source);
  if (!quiet) for (const line of outcome.notices) noticeIn(channel, line);
  if (outcome.send != null) {
    if (outcome.reply_to || outcome.pin_after_send) {
      await sendSpecial(channel, outcome.send, outcome.reply_to, !!outcome.pin_after_send);
    } else {
      await sendMessageToChat(outcome.send);
    }
  }
}

/**
 * Run a typed line through Rust and apply the answer. True when it was a
 * command (the caller clears the box); false when the caller should send the
 * text as typed. `onRunFailed` runs when Rust could not run it at all, so a
 * caller that already cleared the box can put the typed line back.
 */
export const handleSlashCommand = async (
  message: string,
  broadcasterId: string,
  broadcasterLogin: string,
  sendMessageToChat: (msg: string) => void,
  depth = 0,
  source = '',
  onRunFailed?: () => void,
): Promise<boolean> => {
  let outcome: SlashOutcome;
  try {
    outcome = await runSlashCommand(message, broadcasterId, broadcasterLogin, depth);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    Logger.error('[Command Handler] run_slash_command failed:', err);
    useAppStore.getState().addToast(translate('command-handler-command-failed', { error: errMsg }), 'error');
    onRunFailed?.();
    return true;
  }
  if (!outcome.handled) return false;
  await applySlashOutcome(outcome, broadcasterLogin, broadcasterId, sendMessageToChat, source);
  return true;
};
