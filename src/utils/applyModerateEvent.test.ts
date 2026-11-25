import { describe, expect, it, vi } from 'vitest';
import type { ModLogEvent } from '../types';
import { liftActions } from '../components/chat/modLogLift';
import { applyModerateEvent, moderateDetailKey } from './applyModerateEvent';

// Payloads in Twitch's channel.moderate v2 shape (EventSub reference): an unban
// request's approve and deny keep the chatter under `unban_request`, the four
// term actions under `automod_terms`, everything else under the action's name.

const store = vi.hoisted(() => ({ added: [] as unknown[] }));

vi.mock('../stores/AppStore', () => ({
  useAppStore: { getState: () => ({ addModLog: (log: unknown) => { store.added.push(log); } }) },
}));

let added: ModLogEvent[] = [];

function capture() {
  store.added = [];
  added = store.added as ModLogEvent[];
}

describe('moderateDetailKey', () => {
  it('maps the actions Twitch nests under a shared key', () => {
    expect(moderateDetailKey('approve_unban_request')).toBe('unban_request');
    expect(moderateDetailKey('deny_unban_request')).toBe('unban_request');
    expect(moderateDetailKey('add_blocked_term')).toBe('automod_terms');
    expect(moderateDetailKey('remove_permitted_term')).toBe('automod_terms');
    expect(moderateDetailKey('ban')).toBe('ban');
    expect(moderateDetailKey('shared_chat_timeout')).toBe('shared_chat_timeout');
  });
});

describe('applyModerateEvent', () => {
  it('reads an approved unban request’s chatter from `unban_request`', () => {
    capture();
    applyModerateEvent({
      id: 'e1',
      action: 'approve_unban_request',
      broadcaster_user_login: 'Chan',
      moderator_user_name: 'Kay',
      unban_request: { is_approved: true, user_id: '77', user_login: 'gus', user_name: 'Gus', moderator_message: 'ok' },
    });
    expect(added).toHaveLength(1);
    expect(added[0].target_user_id).toBe('77');
    expect(added[0].target_user_name).toBe('Gus');
    expect(added[0].channel).toBe('chan');
  });

  it('after an approve, the older ban offers no Unban', () => {
    capture();
    applyModerateEvent({
      id: 'b1',
      action: 'ban',
      broadcaster_user_login: 'chan',
      moderator_user_name: 'Kay',
      ban: { user_id: '77', user_login: 'gus', user_name: 'Gus', reason: 'spam' },
    });
    applyModerateEvent({
      id: 'a1',
      action: 'approve_unban_request',
      broadcaster_user_login: 'chan',
      moderator_user_name: 'Mod',
      unban_request: { is_approved: true, user_id: '77', user_login: 'gus', user_name: 'Gus', moderator_message: '' },
    });
    // The approve lands a moment after the ban.
    const [ban, approve] = added;
    ban.timestamp = new Date(1_000).toISOString();
    approve.timestamp = new Date(2_000).toISOString();
    const lifts = liftActions(added, 3_000, () => true);
    expect(lifts.has(ban.id)).toBe(false);
  });
});
