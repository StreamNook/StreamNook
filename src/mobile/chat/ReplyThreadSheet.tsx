import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { useChannelChat } from '../../stores/chatConnectionStore';
import type { BackendChatMessage } from '../../services/twitchChat';
import type { EmoteSet } from '../../services/emoteService';
import {
  isRealMessageId,
  mergeThread,
  readReplyThread,
  type ReplyClickContext,
  type ReplyThreadEntry,
} from '../../utils/chatTriageHelpers';
import { EmoteText, emoteWordMap, useTextEmotes, type TextEmotesTarget } from '../../utils/emoteText';
import { useNameColorAdjust } from '../../hooks/useNameColor';
import { useT } from '../../i18n';
import { isHeldRowId } from './heldRows';

export interface OpenMobileReplyThread {
  channelKey: string;
  rootId: string;
  parentMsgId: string;
  context?: ReplyClickContext;
}

export interface ReplyThreadOverrideSource {
  messages: Array<string | BackendChatMessage>;
  renderToken: number;
}

export interface ReplyThreadSheetProps {
  thread: OpenMobileReplyThread | null;
  channelKey: string | null;
  override?: ReplyThreadOverrideSource | null;
  hiddenIds?: ReadonlySet<string> | null;
  emoteTarget: TextEmotesTarget;
  emotes: EmoteSet | null;
  noSend: boolean;
  replyEnabled: boolean;
  onReply: (root: ReplyThreadEntry) => void;
  onClose: () => void;
  onJump: (id: string) => void;
}

export const ReplyThreadSheet: React.FC<ReplyThreadSheetProps> = ({
  thread,
  channelKey,
  override = null,
  hiddenIds = null,
  emoteTarget,
  emotes,
  noSend,
  replyEnabled,
  onReply,
  onClose,
  onJump,
}) => {
  useEffect(() => {
    if (!thread) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [thread, onClose]);

  return (
    <MobileSheet open={thread != null} onClose={onClose} fill flush maxHeightFraction={0.78}>
      {thread && (
        <ReplyThreadSheetBody
          key={`${thread.channelKey}\u0000${thread.rootId}`}
          thread={thread}
          channelKey={channelKey}
          override={override}
          hiddenIds={hiddenIds}
          emoteTarget={emoteTarget}
          emotes={emotes}
          noSend={noSend}
          replyEnabled={replyEnabled}
          onReply={onReply}
          onClose={onClose}
          onJump={onJump}
        />
      )}
    </MobileSheet>
  );
};

interface BodyProps extends Omit<ReplyThreadSheetProps, 'thread'> {
  thread: OpenMobileReplyThread;
}

const ReplyThreadSheetBody: React.FC<BodyProps> = ({
  thread,
  channelKey,
  override = null,
  hiddenIds = null,
  emoteTarget,
  emotes,
  noSend,
  replyEnabled,
  onReply,
  onClose,
  onJump,
}) => {
  const t = useT();
  const live = useChannelChat(override ? null : channelKey);
  const src = override ?? live;
  const inScope = useCallback((id: string) => !isHeldRowId(id) && !hiddenIds?.has(id), [hiddenIds]);

  const [view, setView] = useState(
    () => readReplyThread(src.messages, thread.parentMsgId, thread.context, inScope).view,
  );

  useEffect(() => {
    const { view: next, liveIds } = readReplyThread(src.messages, thread.parentMsgId, thread.context, inScope);
    setView((prev) => mergeThread(prev, next, liveIds));
  }, [src.messages, src.renderToken, thread, inScope]);

  const texts = useMemo(
    () => [view.root, ...view.replies].filter((entry) => !entry.segments).map((entry) => entry.content),
    [view],
  );
  const textEmotes = useTextEmotes(emoteTarget, texts, emotes);
  const emoteMapOf = (entry: ReplyThreadEntry) =>
    entry.segments ? emoteWordMap(entry.segments, emotes) : textEmotes(entry.content);

  const adjustNameColor = useNameColorAdjust();
  const total = 1 + view.replies.length;
  const canReply = replyEnabled && isRealMessageId(view.root.id);

  const renderEntry = (entry: ReplyThreadEntry, isRoot: boolean) => {
    const nameColor = adjustNameColor(entry.color) || entry.color;
    const keyPrefix = isRoot ? 'mobile-thread-root' : `mobile-thread-${entry.id}`;
    const body = (
      <>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-semibold truncate" style={{ color: nameColor }}>
            {entry.displayName}
          </span>
          {!entry.inHistory && (
            <span className="shrink-0 rounded-full bg-surface-hover/70 px-1.5 py-0.5 text-[10px] font-medium text-textMuted">
              {t('chat-thread-left-chat-tag')}
            </span>
          )}
        </div>
        <p className="mt-1 text-[13.5px] leading-snug text-textPrimary/95 break-words">
          <EmoteText text={entry.content} emoteMap={emoteMapOf(entry)} keyPrefix={keyPrefix} />
        </p>
      </>
    );

    if (entry.inHistory) {
      return (
        <button
          key={entry.id}
          type="button"
          onClick={() => onJump(entry.id)}
          aria-label={t('chat-thread-jump', { name: entry.displayName, text: entry.content })}
          className={
            isRoot
              ? 'w-full text-left rounded-xl border border-borderSubtle/60 bg-surface-hover/35 px-3.5 py-2.5 transition-colors active:bg-surface-hover/65'
              : 'w-full text-left rounded-lg px-3 py-2 transition-colors active:bg-surface-hover/60 hover:bg-surface-hover/35'
          }
        >
          {body}
        </button>
      );
    }

    return (
      <div
        key={entry.id}
        className={
          isRoot
            ? 'w-full text-left rounded-xl border border-borderSubtle/50 bg-surface-hover/25 px-3.5 py-2.5'
            : 'w-full text-left rounded-lg px-3 py-2 opacity-85'
        }
      >
        {body}
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-borderSubtle/60 px-4 py-3 shrink-0">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold leading-tight text-textPrimary">{t('chat-thread-heading')}</h2>
          <p className="mt-0.5 text-xs text-textSecondary">{t('chat-thread-count', { count: total })}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!noSend && (
            <button
              type="button"
              disabled={!canReply}
              onClick={() => onReply(view.root)}
              className="rounded-full bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent transition-colors active:bg-accent/25 disabled:opacity-45 disabled:cursor-default"
            >
              {t('chat-thread-reply')}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('chat-thread-close')}
            className="flex h-8 w-8 items-center justify-center rounded-full text-textSecondary transition-colors active:bg-surface-hover"
          >
            <X size={16} weight="bold" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3">
        {renderEntry(view.root, true)}
        {view.replies.length > 0 && (
          <div className="ml-2 border-l-2 border-borderSubtle/60 pl-3 space-y-1.5">
            {view.replies.map((entry) => renderEntry(entry, false))}
          </div>
        )}
      </div>
    </div>
  );
};
