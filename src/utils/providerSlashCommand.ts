// Slash commands typed into a Kick, YouTube or TikTok chat. The Twitch handler
// is Helix, GQL and raw IRC end to end, so nothing here may fall through to it.
// Moderation verbs map onto the provider's own commands; everything else says
// so out loud rather than silently doing nothing (or worse, hitting Twitch).

import { moderateChatter } from '../services/moderation';
import type { BackendChatMessage } from '../services/twitchChat';
import { useAppStore } from '../stores/AppStore';
import { t as translate } from '../i18n';
import type { ProviderId } from '../types/providers';
import { resolveCommandAlias } from './chatCommands';
import { applySlashOutcome, runSlashCommand } from './commandHandler';
import { Logger } from './logger';

export interface ProviderSlashContext {
  provider: ProviderId;
  providerKey: string | null;
  broadcasterId: string | undefined;
  channelSlug: string | undefined;
  isModerator: boolean;
  paneSource: string;
  recentMessages: () => readonly (string | BackendChatMessage)[];
  sendMessage: (msg: string) => unknown;
  notice: (text: string) => void;
}

export async function runProviderSlashCommand(
  raw: string,
  ctx: ProviderSlashContext,
  depth = 0,
): Promise<void> {
  const parts = raw.slice(1).trim().split(/\s+/);
  const cmd = (parts[0] || '').toLowerCase();
  const args = parts.slice(1);

  if (ctx.providerKey) {
    const outcome = await runSlashCommand(raw, '', ctx.providerKey, depth).catch((err) => {
      Logger.error('[Provider] run_slash_command failed:', err);
      return null;
    });
    if (outcome?.handled) {
      await applySlashOutcome(
        outcome,
        ctx.providerKey,
        '',
        (msg) => ctx.sendMessage(msg),
        ctx.paneSource,
      );
      return;
    }
  }

  const findTarget = (name: string) => {
    const wanted = name.replace(/^@/, '').toLowerCase();
    const buffered = ctx.recentMessages();
    for (let i = buffered.length - 1; i >= 0; i--) {
      const m = buffered[i];
      if (typeof m === 'string') continue;
      const bm = m as BackendChatMessage;
      if (!bm.user_id) continue;
      if (bm.username?.toLowerCase() === wanted || bm.display_name?.toLowerCase() === wanted) {
        return bm;
      }
    }
    return null;
  };

  const isYouTube = ctx.provider === 'youtube';

  const runModeration = async (
    verb: 'ban' | 'timeout' | 'unban',
    seconds: number | null,
    typed: string | null = null,
  ) => {
    if (!ctx.isModerator || (ctx.provider !== 'kick' && ctx.provider !== 'youtube')) {
      ctx.notice(translate('provider-slash-command-no-mod'));
      return;
    }
    const target = findTarget(args[0] || '');
    if (!target) {
      ctx.notice(translate('provider-slash-command-not-found', { name: args[0] || '' }));
      return;
    }
    try {
      const outcome = await moderateChatter({
        provider: isYouTube ? 'youtube' : 'kick',
        broadcasterId: ctx.broadcasterId,
        channel: ctx.channelSlug,
        targetUserId: target.user_id,
        targetName: target.display_name || target.username,
        action:
          verb === 'unban'
            ? { kind: 'unban' }
            : seconds === null
              ? { kind: 'ban' }
              : { kind: 'timeout', seconds },
        reason:
          verb === 'unban' || typed !== null
            ? null
            : args.slice(verb === 'timeout' ? 2 : 1).join(' ') || null,
        typed,
      });
      useAppStore.getState().addToast(outcome.message, 'success');
    } catch (err) {
      Logger.error('[Provider] moderation command failed:', err);
      useAppStore.getState().addToast(String(err), 'error');
    }
  };

  switch (resolveCommandAlias(cmd)) {
    case 'ban':
      await runModeration('ban', null);
      return;
    case 'timeout':
      await runModeration('timeout', 600, args.slice(1).join(' '));
      return;
    case 'purge':
      await runModeration('timeout', 1);
      return;
    case 'unban':
    case 'untimeout':
      await runModeration('unban', null);
      return;
    default:
      ctx.notice(translate('provider-slash-command-twitch-only', { cmd }));
  }
}
