// Sending one message to one chat source, whichever platform it is on. Keep one
// copy of this routing: a second implementation once invoked `send_chat_message`
// with null ids, which made the backend skip Helix and fall back to an IRC
// write that does not deliver.

import { invoke } from '@tauri-apps/api/core';
import { asAtMention } from './mentionMatch';
import { sendChannelMessage, injectSystemMessage, systemSourceFor, throwIfLineRefused, type SendAsAccount } from '../stores/chatConnectionStore';
import { useAppStore } from '../stores/AppStore';
import { t as translate } from '../i18n';
import { throwIfSlowModeRefused } from '../stores/chatSlowModeStore';
import { twitchRoomLogin } from './providerKey';
import type { ProviderId } from '../types/providers';

export interface ChatSource {
  channel: string;
  provider?: ProviderId;
}

export const sourceProviderOf = (c: ChatSource): ProviderId => c.provider ?? 'twitch';

/** Stable per-source key, shared by the picker, the merge match and this router. */
export const sourceKeyOf = (c: ChatSource) => `${sourceProviderOf(c)}::${c.channel.toLowerCase()}`;

/**
 * Send `text` to one source. With `reply`, route a reply through that provider's
 * own mechanism: Twitch and Kick thread natively off the parent message id;
 * YouTube and TikTok have no threaded reply, so we @mention the recipient instead.
 */
export async function sendToSource(
  c: ChatSource,
  text: string,
  reply?: { parentId: string; parentUser: string },
  senderAccount?: SendAsAccount | null,
): Promise<void> {
  const prov = sourceProviderOf(c);
  if (prov === 'twitch') {
    // The shared store path sends via Helix with the real broadcaster and
    // sender ids and adds the optimistic copy to the slice.
    const cu = useAppStore.getState().currentUser;
    if (!cu?.user_id) throw new Error(translate('send-to-source-sign-in-twitch'));
    const outcome = await sendChannelMessage(
      twitchRoomLogin(c.channel),
      text,
      {
        username: cu.login || cu.username,
        displayName: cu.display_name || cu.username,
        userId: cu.user_id,
      },
      reply?.parentId,
      senderAccount,
    );
    throwIfSlowModeRefused(outcome);
    if (!outcome) throw new Error(translate('send-to-source-not-connected'));
    throwIfLineRefused(outcome);
  } else {
    // YouTube and TikTok live chat have no reply threads, so a reply becomes an
    // @mention.
    const isMentionReply = (prov === 'youtube' || prov === 'tiktok') && !!reply;
    const key = `${prov}:${c.channel.toLowerCase()}`;
    let outcome: { message_id: string | null; is_sent: boolean; drop_reason: string | null } | null;
    try {
      outcome = await invoke('provider_send_message', {
        provider: prov,
        channel: c.channel.toLowerCase(),
        text: isMentionReply ? `${asAtMention(reply!.parentUser)} ${text}` : text,
        replyTo: isMentionReply ? null : reply?.parentId ?? null,
      });
    } catch (err) {
      const words = typeof err === 'string' ? err : err instanceof Error ? err.message : '';
      throw new SourceSendRefused(key, words.trim() || translate('send-to-source-not-sent'));
    }
    if (outcome && outcome.is_sent === false) {
      throw new SourceSendRefused(key, outcome.drop_reason || translate('send-to-source-not-sent'));
    }
  }
}

/** A non-Twitch source refused the line or could not be reached. The caller
 *  posts the one chat note for `key`, since only it knows whether the words
 *  are back in its box. */
export class SourceSendRefused extends Error {
  constructor(readonly key: string, readonly reason: string) {
    super(reason);
    this.name = 'SourceSendRefused';
  }
}

export function sourceRefusedNote(err: SourceSendRefused, typed?: string): void {
  const reason = err.reason.replace(/\.$/, '');
  const text = typed
    ? translate('send-to-source-refused-with-text', { reason, text: typed })
    : translate('send-to-source-refused', { reason });
  injectSystemMessage(err.key, text, undefined, systemSourceFor(err.key));
}
