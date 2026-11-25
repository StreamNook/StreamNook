import { useAppStore } from '../stores/AppStore';

/**
 * Build a ModLogEvent from a Twitch `channel.moderate` EventSub payload and push
 * it into this window's mod-log store. Shared by the main window (App) and the
 * MultiChat popout: the dedicated moderation socket (Rust) emits one
 * `eventsub://channel-moderate` event to every window, and each window enriches
 * its own log with the acting moderator's identity. The `addModLog` de-dupe
 * merges this with the anonymized IRC entry for the same action.
 */
/**
 * Where a `channel.moderate` (v2) event keeps an action's details: most actions
 * under their own name (`ban`, `slow`, `shared_chat_timeout`), an unban
 * request's approve and deny under `unban_request`, and the four term actions
 * under `automod_terms` (Twitch's EventSub reference; Rust's
 * `room_mod_log::detail_key` is the same map).
 */
export function moderateDetailKey(action: string): string {
  switch (action) {
    case 'approve_unban_request':
    case 'deny_unban_request':
      return 'unban_request';
    case 'add_blocked_term':
    case 'add_permitted_term':
    case 'remove_blocked_term':
    case 'remove_permitted_term':
      return 'automod_terms';
    default:
      return action;
  }
}

export function applyModerateEvent(data: Record<string, unknown>) {
  const action = (data.action as string) || 'unknown';
  const eventDetails = data[moderateDetailKey(action)] as Record<string, unknown> | undefined;
  const targetUserFallback = String(data.target_user_name || data.target_user_login || '');

  useAppStore.getState().addModLog({
    id: String(data.id || Date.now() + Math.random()),
    action,
    timestamp: new Date().toISOString(),
    moderator_name: String(data.moderator_user_name || data.moderator_user_login || 'Unknown'),
    moderator_id: (data.moderator_user_id as string) || undefined,
    moderator_login: (data.moderator_user_login as string) || undefined,
    target_user_name: (eventDetails?.user_name as string) || targetUserFallback,
    target_user_id: (eventDetails?.user_id as string) || (data.target_user_id as string) || undefined,
    target_user_login: (eventDetails?.user_login as string) || (data.target_user_login as string) || undefined,
    // For deletes, the channel.moderate `delete` object carries the removed text.
    message: (eventDetails?.message_body as string) || undefined,
    reason: (eventDetails?.reason as string) || undefined,
    duration: eventDetails?.expires_at
      ? undefined
      : ((eventDetails?.duration as number) ?? (eventDetails?.wait_time_seconds as number)),
    channel: String(data.broadcaster_user_login || '').toLowerCase() || undefined,
    channel_display: (data.broadcaster_user_name as string) || undefined,
    source: 'eventsub',
    details: data,
  });
}
