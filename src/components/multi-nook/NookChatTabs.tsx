// MultiNook's chats as tabs inside the chat bar: every tile's channel as a face, the one on
// screen named, with the control that keeps chat on it while the focused tile changes.
import { useMemo } from 'react';
import { PushPin } from 'phosphor-react';
import { useShallow } from 'zustand/react/shallow';
import { activeChatSlot, usemultiNookStore } from '../../stores/multiNookStore';
import { useTabLive } from '../../hooks/useTabLive';
import { makeKey } from '../../utils/providerKey';
import { liveWord, type LiveSource } from '../../utils/tabLive';
import type { MultiNookSlot } from '../../types';
import { Avatar } from '../chat/ChatDock';
import { ProviderLogo } from '../ProviderLogo';
import { TabScroller } from '../ui/TabScroller';
import { Tooltip } from '../ui/Tooltip';
import { slotSevenTvId } from './slotSevenTvId';
import { useT } from '../../i18n';

const slotKey = (slot: MultiNookSlot) => makeKey(slot.provider ?? 'twitch', slot.channelLogin);

export function NookChatTabs() {
  const t = useT();
  const { slots, activeChatChannelId, isChatPinned, setActiveChatChannelId, toggleChatPinned } = usemultiNookStore(
    useShallow((s) => ({
      slots: s.slots,
      activeChatChannelId: s.activeChatChannelId,
      isChatPinned: s.isChatPinned,
      setActiveChatChannelId: s.setActiveChatChannelId,
      toggleChatPinned: s.toggleChatPinned,
    })),
  );
  const sources = useMemo<LiveSource[]>(
    () =>
      slots.map((s) => ({
        channel: s.channelLogin,
        channelName: s.channelName,
        provider: s.provider ?? 'twitch',
        channelId: s.channelId ?? null,
      })),
    [slots],
  );
  const live = useTabLive('multinook', sources);
  const active = activeChatSlot(slots, activeChatChannelId);
  const activeKey = active ? slotKey(active) : null;
  const mixed = new Set(slots.map((s) => s.provider ?? 'twitch')).size > 1;
  const pinHint = isChatPinned ? t('nook-chat-tabs-unpin-hint') : t('nook-chat-tabs-pin-hint');

  return (
    <div
      role="group"
      aria-label={t('nook-chat-tabs-group')}
      className="chrome-glaze chrome-glaze--flat chat-header-capsule chat-nook-tabs pointer-events-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <TabScroller activeKey={activeKey} count={slots.length} fitLabel>
        <div className="flex min-w-max items-center gap-px">
          {slots.map((slot) => {
            const key = slotKey(slot);
            const isActive = key === activeKey;
            const name = slot.channelName || slot.channelLogin;
            const state = liveWord(live.byKey.get(key));
            const stateText = state === 'Live' ? t('nook-chat-tabs-live') : state === 'Offline' ? t('nook-chat-tabs-offline') : null;
            const label = stateText ? `${name}, ${stateText}` : name;
            const described = stateText ? `${name} · ${stateText}` : name;
            return (
              <span
                key={slot.id}
                data-tab-key={key}
                data-fit-whole={isActive || undefined}
                className={`chat-header-pill chat-nook-tab ${isActive ? 'is-active' : ''}`}
              >
                <Tooltip
                  content={isActive ? described : t('nook-chat-tabs-switch-to', { name: described })}
                  side="bottom"
                >
                  <button
                    type="button"
                    onClick={() => setActiveChatChannelId(key)}
                    aria-label={label}
                    aria-pressed={isActive}
                    className="chat-nook-face"
                  >
                    <Avatar
                      src={slot.profileImageUrl}
                      name={name}
                      size={18}
                      live={state === 'Live'}
                      sevenTvId={slotSevenTvId(slot)}
                    />
                    {mixed && (
                      <ProviderLogo provider={slot.provider ?? 'twitch'} size={11} className="-ml-0.5 mr-0.5 flex-shrink-0" />
                    )}
                    <span className="chat-nook-name">{name}</span>
                  </button>
                </Tooltip>
                {isActive && (
                  <Tooltip content={pinHint} side="bottom">
                    <button
                      type="button"
                      onClick={toggleChatPinned}
                      aria-label={isChatPinned ? t('nook-chat-tabs-unpin') : t('nook-chat-tabs-pin')}
                      aria-pressed={isChatPinned}
                      className="chat-nook-pin"
                    >
                      <PushPin size={12} weight={isChatPinned ? 'fill' : 'regular'} aria-hidden />
                    </button>
                  </Tooltip>
                )}
              </span>
            );
          })}
        </div>
      </TabScroller>
    </div>
  );
}
