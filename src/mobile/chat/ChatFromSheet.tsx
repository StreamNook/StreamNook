// "Chat from" on the phone: which of a streamer's platforms the stream's chat
// comes from, whichever of them is playing. Rust holds the choice
// (`chat_tabs_set_chat_from`); this sheet lists what is linked, offers what a
// lookup finds, and passes the tap on.

import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Check } from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { GroupCard, GroupFooter, GroupRow } from '../ui/GroupedList';
import { ProviderMark } from '../../components/ProviderLogo';
import { PROVIDERS, type ProviderId } from '../../types/providers';
import { Logger } from '../../utils/logger';
import type { LinkMember } from '../../types';
import { useChatTabsStore } from './chatTabsStore';
import { useT } from '../../i18n';

interface Choice extends LinkMember {
  selected: boolean;
  /** Switched off for every channel in Settings. */
  off: boolean;
}

/** What a lookup found, waiting for a yes. Mirrors Rust's `LinkSuggestion`. */
interface Suggestion {
  provider: ProviderId;
  channel: string;
  candidate: LinkMember;
  title: string;
  is_live: boolean;
}

const ICON = 22;

export const ChatFromSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  /** The room the stream tab shows: any channel of the streamer finds the group. */
  provider: ProviderId;
  channel: string;
}> = ({ open, onClose, provider, channel }) => {
  const t = useT();
  const setChatFrom = useChatTabsStore((s) => s.setChatFrom);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [found, setFound] = useState<Suggestion[]>([]);
  /** The lookup for the streamer's other platforms is still running. */
  const [answered, setAnswered] = useState(false);
  const looking = open && !answered;

  const reload = useCallback(async () => {
    try {
      setChoices(await invoke<Choice[]>('get_chat_from_choices', { provider, channel }));
    } catch (err) {
      Logger.warn('[ChatFrom] could not read the platforms:', err);
    }
  }, [provider, channel]);

  // Opening the sheet is the ask: read what is linked and look for the rest.
  useEffect(() => {
    if (!open) return;
    let live = true;
    invoke<Choice[]>('get_chat_from_choices', { provider, channel })
      .then((list) => live && setChoices(list))
      .catch((err) => Logger.warn('[ChatFrom] could not read the platforms:', err));
    // Asked while the list shows what is already linked; the answer can take a
    // moment (it searches the other platforms) and arrives as one list.
    invoke<Suggestion[]>('chat_from_suggest', { provider, channel })
      .then((list) => live && setFound(list))
      .catch((err) => Logger.warn('[ChatFrom] lookup failed:', err))
      .finally(() => live && setAnswered(true));
    return () => {
      live = false;
      setAnswered(false);
    };
  }, [open, provider, channel]);

  const linked = (p: ProviderId) => choices.some((c) => c.provider === p);
  const offers = found.filter((s) => !linked(s.candidate.provider));

  const answer = async (s: Suggestion, action: 'link' | 'dismiss') => {
    setFound((prev) => prev.filter((p) => p.candidate.provider !== s.candidate.provider));
    try {
      await invoke('update_channel_link', {
        provider,
        channel,
        member: { display_name: null, avatar: null, ...s.candidate },
        action,
      });
      await reload();
    } catch (err) {
      Logger.error('[ChatFrom] could not update the link:', err);
    }
  };

  const pick = (c: Choice) => {
    if (c.off) return;
    setChatFrom(provider, channel, { provider: c.provider, channel: c.channel });
    onClose();
  };

  const name = (m: LinkMember) => m.display_name || m.channel;

  return (
    <MobileSheet open={open} onClose={onClose} title={t('m-chat-from-sheet-title')} maxHeightFraction={0.6}>
      {choices.length > 0 && (
        <>
          <GroupCard>
            {choices.map((c) => (
              <GroupRow
                key={`${c.provider}:${c.channel}`}
                onClick={() => pick(c)}
                disabled={c.off}
                icon={<ProviderMark provider={c.provider} size={ICON} />}
                detail={
                  c.off
                    ? t('m-chat-from-sheet-off', { provider: PROVIDERS[c.provider].label })
                    : t('m-chat-from-sheet-chat', { provider: PROVIDERS[c.provider].label })
                }
                trailing={c.selected ? <Check size={18} weight="bold" className="text-accent" aria-hidden /> : undefined}
              >
                {name(c)}
              </GroupRow>
            ))}
          </GroupCard>
          <GroupFooter className="px-4 pt-2">
            {t('m-chat-from-sheet-footer')}
          </GroupFooter>
        </>
      )}

      {offers.length > 0 && (
        <div className={choices.length > 0 ? 'pt-4' : ''}>
          <GroupCard>
            {offers.map((s) => (
              <React.Fragment key={s.candidate.provider}>
                <GroupRow
                  onClick={() => void answer(s, 'link')}
                  icon={<ProviderMark provider={s.candidate.provider} size={ICON} />}
                  detail={
                    s.is_live
                      ? s.title
                        ? t('m-chat-from-sheet-live-title', {
                            provider: PROVIDERS[s.candidate.provider].label,
                            title: s.title,
                          })
                        : t('m-chat-from-sheet-live', { provider: PROVIDERS[s.candidate.provider].label })
                      : t('m-chat-from-sheet-offline', { provider: PROVIDERS[s.candidate.provider].label })
                  }
                  trailing={<span className="text-[13px] font-semibold text-accent">{t('m-chat-from-sheet-same')}</span>}
                >
                  {name(s.candidate)}
                </GroupRow>
                <GroupRow
                  onClick={() => void answer(s, 'dismiss')}
                  icon={<span className="block w-[22px]" aria-hidden />}
                  className="!text-textMuted"
                >
                  {t('m-chat-from-sheet-not-them')}
                </GroupRow>
              </React.Fragment>
            ))}
          </GroupCard>
          <GroupFooter className="px-4 pt-2">{t('m-chat-from-sheet-link-offer')}</GroupFooter>
        </div>
      )}

      {choices.length === 0 && offers.length === 0 && (
        <GroupFooter className="px-4 py-3">
          {looking
            ? t('m-chat-from-sheet-looking')
            : t('m-chat-from-sheet-none')}
        </GroupFooter>
      )}
    </MobileSheet>
  );
};
