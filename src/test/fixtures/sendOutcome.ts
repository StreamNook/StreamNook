import type { CheerCheck } from '../../services/bitsService';
import type { SendChannelOutcome } from '../../stores/chatConnectionStore';

/** `send_chat_message` answers in the exact shape Rust serializes
 *  (`SentMessage` flattening `SendResult`). A posted line carries the wait
 *  before the next one: `0` with slow mode off, the room's interval with it on. */

export function sentOutcome(messageId: string | null = null, slowModeWaitMs: number | undefined = 0): SendChannelOutcome {
  return {
    message_id: messageId,
    is_sent: true,
    drop_reason: null,
    ...(slowModeWaitMs === undefined ? {} : { slow_mode_wait_ms: slowModeWaitMs }),
    unconfirmed: false,
  };
}

export function droppedOutcome(dropReason: string | null = 'Twitch refused it'): SendChannelOutcome {
  return { message_id: null, is_sent: false, drop_reason: dropReason, unconfirmed: false };
}

export function slowedOutcome(waitMs: number): SendChannelOutcome {
  return {
    message_id: null,
    is_sent: false,
    drop_reason: `Slow mode: you can send again in ${Math.ceil(waitMs / 1000)}s.`,
    slow_mode_wait_ms: waitMs,
    unconfirmed: false,
  };
}

export function heldOutcome(dropReason = 'AutoMod is holding the message for review'): SendChannelOutcome {
  return { message_id: null, is_sent: false, drop_reason: dropReason, unconfirmed: false, held: true };
}

export function unconfirmedOutcome(): SendChannelOutcome {
  return { message_id: null, is_sent: false, drop_reason: null, unconfirmed: true };
}

export function cheerOutcome(text: string, channel = 'room', total = 100): SendChannelOutcome {
  const cheer: CheerCheck = {
    channel,
    channel_id: '40',
    text,
    total,
    balance: 500,
    problems: [],
    needs_bits: false,
    icon_url: null,
    plain_text: text,
  };
  return { message_id: null, is_sent: false, drop_reason: null, unconfirmed: false, cheer };
}
