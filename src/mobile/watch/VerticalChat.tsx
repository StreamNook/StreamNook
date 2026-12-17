// The tall layout's chat chrome (SN-40): the pieces around the one chat pane
// the watch layer always shows in its vertical mode. Their rules live in
// verticalChatParts.ts and verticalView.ts. The iPhone's twin is
// Watch/VerticalChat.swift.
import React from 'react';
import { ChatTeardropText } from 'phosphor-react';
import { useChatTabsStore } from '../chat/chatTabsStore';
import { useT } from '../../i18n';
import { useMissedCount } from './verticalChatParts';
import { missedSpoken, missedWords, type VerticalChatState } from './verticalView';

/** While chat is cleared the count of rows that arrived since sits inside the
 *  button on tinted glaze, never as a mark on its corner; a VOD's replay counts nothing. */
export const VerticalChatButton: React.FC<{
  state: VerticalChatState;
  replay: boolean;
  onPress: () => void;
}> = ({ state, replay, onPress }) => {
  const t = useT();
  const room = useChatTabsStore((s) => s.activeChannel);
  const cleared = state === 'cleared';
  const count = useMissedCount(room, cleared && !replay);
  const words = missedWords(count);
  return (
    <button
      type="button"
      data-vertical-chrome=""
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}
      aria-label={cleared ? missedSpoken(count, t) : t('vertical-chat-hide')}
      aria-pressed={!cleared}
      className={`chrome-glaze chrome-glaze--control ${words ? 'chrome-glaze--tinted px-3' : ''} pointer-events-auto flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full text-textPrimary transition-[padding] duration-150`}
    >
      <ChatTeardropText size={18} weight={cleared ? 'regular' : 'fill'} />
      {words && <span className="text-[13px] font-bold leading-none tabular-nums">{words}</span>}
    </button>
  );
};

/** The watch layer owns the drag, through the props it hands in. */
export const VerticalChatHandle: React.FC<React.HTMLAttributes<HTMLDivElement>> = (props) => {
  const t = useT();
  return (
    <div
      {...props}
      data-tall-region="handle"
      data-vertical-chrome=""
      role="button"
      tabIndex={0}
      aria-label={t('vertical-chat-collapse')}
      className="relative flex h-[22px] w-full shrink-0 items-center justify-center"
      style={{ touchAction: 'none' }}
    >
      {/* glass-exempt: a grabber mark, not a surface */}
      <span aria-hidden className="pointer-events-none h-[5px] w-9 rounded-full bg-textMuted/55" />
    </div>
  );
};
