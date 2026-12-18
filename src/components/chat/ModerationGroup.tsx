// The Moderation card: Announce, Unban requests (while someone asks), Stop
// running nuke (while one watches), Unpin message, Blocked terms and Clear
// chat, which asks in place. Shared by the Tools menu and the Manage channel
// window's Moderation page. Every result shows on its row; nothing toasts.
import { useEffect, useState } from 'react';
import { Eraser, Lightning, Megaphone, Prohibit, PushPinSlash, ShieldCheck, SignIn } from 'phosphor-react';
import { invoke } from '@tauri-apps/api/core';
import { usePinStore } from '../../stores/pinStore';
import { readTool, runTool, toolKey, useManagerStore } from './managerStore';
import { GroupCard, MenuRow, RowButton, type Layout } from './managerKit';
import { t as translate, useT } from '../../i18n';

const words = (e: unknown, fallback: string) => (typeof e === 'string' && e ? e : fallback);

export function ModerationGroup({
  layout,
  channelId,
  channelLogin,
  unbanCount,
  onOpen,
  onAnnounce,
  modRoom,
  hideTitle = false,
}: {
  /** The window's Moderation page already says what this is. */
  hideTitle?: boolean;
  layout: Layout | 'menu';
  channelId: string;
  channelLogin: string;
  unbanCount: number;
  /** Open Blocked terms or Unban requests in place of the card. */
  onOpen: (page: 'blocked' | 'unban') => void;
  /** Open the Announce panel (the menu); the window has its own page. */
  onAnnounce?: () => void;
  /** Open the encrypted Mod Room chat view (Tools menu only, SN-789). */
  modRoom?: { unread: number; mentions: number; onOpen: () => void };
}) {
  const t = useT();
  const v = useManagerStore();
  const [nukes, setNukes] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);

  // Read when the card shows: the engine holds this in a plain module Map
  // with no store behind it.
  useEffect(() => {
    let alive = true;
    void invoke<number>('nuke_active', { channel: channelLogin })
      .then((n) => alive && setNukes(n))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [channelLogin]);

  const nukeKey = toolKey(channelId, 'mod:nuke');
  const unpinKey = toolKey(channelId, 'mod:unpin');
  const clearKey = toolKey(channelId, 'mod:clear');
  const nuke = readTool(v, nukeKey);
  const unpin = readTool(v, unpinKey);
  const clear = readTool(v, clearKey);
  const lineOf = (e: { phase: string; line: string | null }) => (e.phase === 'done' || e.phase === 'failed' ? e.line : null);

  const stopNukes = () =>
    void runTool(nukeKey, async () => {
      try {
        const n = await invoke<number>('nuke_stop', { channel: channelLogin });
        setNukes(0);
        return { ok: true, message: translate('moderation-group-stopped-nukes', { count: n }) };
      } catch (e) {
        return { ok: false, message: words(e, translate('moderation-group-stop-failed')) };
      }
    });
  const unpinMessage = () =>
    void runTool(unpinKey, async () => {
      try {
        await invoke('unpin_chat_message', { broadcasterId: channelId });
        usePinStore.getState().requestRefresh();
        return { ok: true, message: translate('moderation-group-unpinned') };
      } catch (e) {
        return { ok: false, message: words(e, translate('moderation-group-nothing-pinned')) };
      }
    });
  const clearChat = () => {
    setConfirmClear(false);
    void runTool(clearKey, async () => {
      try {
        await invoke('clear_chat', { broadcasterId: channelId });
        return { ok: true, message: translate('moderation-group-chat-cleared') };
      } catch (e) {
        return { ok: false, message: words(e, translate('moderation-group-clear-failed')) };
      }
    });
  };

  return (
    <GroupCard title={t('moderation-group-title')} layout={layout} hideTitle={hideTitle}>
      {modRoom && (
        <MenuRow
          layout={layout}
          icon={<ShieldCheck size={16} />}
          label={t('moderation-group-mod-room')}
          detail={t('moderation-group-mod-room-detail')}
          trailing={
            modRoom.unread > 0 ? (
              <span
                className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold leading-[18px] tabular-nums ${
                  modRoom.mentions > 0 ? 'bg-red-500/85 text-white' : 'bg-accent/25 text-accent'
                }`}
              >
                {modRoom.unread > 9 ? '9+' : modRoom.unread}
              </span>
            ) : undefined
          }
          onClick={modRoom.onOpen}
        />
      )}
      {onAnnounce && <MenuRow layout={layout} icon={<Megaphone size={16} />} label={t('moderation-group-announce')} onClick={onAnnounce} />}
      {unbanCount > 0 && (
        <MenuRow
          layout={layout}
          // Coming back in: phosphor 1.4.1 has no open door, and a shut one said the opposite.
          icon={<SignIn size={16} />}
          label={t('moderation-group-unban-requests')}
          trailing={<span className="text-[12px] tabular-nums text-textSecondary">{unbanCount}</span>}
          onClick={() => onOpen('unban')}
        />
      )}
      {(nukes > 0 || nuke.phase !== 'idle') && (
        <MenuRow
          layout={layout}
          icon={<Lightning size={16} weight="fill" className="text-warning" />}
          label={t('moderation-group-stop-nuke')}
          line={lineOf(nuke)}
          failed={nuke.phase === 'failed'}
          trailing={
            nukes > 0 && (
              <RowButton
                layout={layout}
                disabled={nuke.phase === 'working'}
                onClick={stopNukes}
              >
                {t('moderation-group-stop-count', { count: nukes })}
              </RowButton>
            )
          }
        />
      )}
      <MenuRow
        layout={layout}
        icon={<PushPinSlash size={16} />}
        label={t('moderation-group-unpin-message')}
        line={lineOf(unpin)}
        failed={unpin.phase === 'failed'}
        trailing={
          <RowButton
            layout={layout}
            disabled={unpin.phase === 'working'}
            onClick={unpinMessage}
          >
            {t('moderation-group-unpin')}
          </RowButton>
        }
      />
      <MenuRow layout={layout} icon={<Prohibit size={16} />} label={t('moderation-group-blocked-terms')} onClick={() => onOpen('blocked')} />
      {confirmClear ? (
        <div
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            e.stopPropagation();
            setConfirmClear(false);
          }}
        >
          <MenuRow
            layout={layout}
            icon={<Eraser size={16} />}
            danger
            label={t('moderation-group-clear-everyone')}
            below={
              <>
                <RowButton
                  layout={layout}
                  tone="commit"
                  autoFocus
                  onClick={clearChat}
                >
                  {t('common-clear')}
                </RowButton>
                <RowButton layout={layout} onClick={() => setConfirmClear(false)}>
                  {t('common-cancel')}
                </RowButton>
              </>
            }
          />
        </div>
      ) : (
        <MenuRow
          layout={layout}
          icon={<Eraser size={16} />}
          label={t('moderation-group-clear-chat')}
          line={lineOf(clear)}
          failed={clear.phase === 'failed'}
          trailing={
            <RowButton layout={layout} disabled={clear.phase === 'working'} onClick={() => setConfirmClear(true)}>
              {t('common-clear')}
            </RowButton>
          }
        />
      )}
    </GroupCard>
  );
}

export default ModerationGroup;
