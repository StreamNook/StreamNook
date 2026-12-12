// The pinned mentions of one desktop chat surface (SN-284), mounted in the pinned
// message's slot so the pins and the channel's pin share one place.

import { memo, useCallback, useEffect, useMemo } from 'react';
import { MentionPinsBlock, type PinsForm } from './MentionPins';
import { pinsFormOf, pinsMeasureForm } from './pinsForm';
import { StackCard } from '../chat/ChatOverlayStack';
import type { StackCardControl, StackKind } from '../chat/chatTopStack';
import { roomRef, useMentionPins, usePinSurface } from '../../hooks/useMentionPins';
import { useDesktopChatShown } from '../../hooks/useChatSurfaceShown';
import { requestMentionFocus } from '../../stores/mentionFocusStore';
import { openProfilePopup } from '../../utils/openProfilePopup';
import { Logger } from '../../utils/logger';
import type { PinRoomRef } from '../../utils/pinSurfaces';
import type { MentionPin } from '../../types';
import type { ProviderId } from '../../types/providers';

const DESKTOP_OPENS = ['twitch', 'kick', 'youtube', 'tiktok'];

export interface DesktopPinsProps {
  /** `main-chat`, `dock`, `pane:<...>`, `main-provider`, `blended`. */
  surfaceId: string;
  rooms: PinRoomRef[];
  active: boolean;
  chatViewActive: boolean;
  searchOpen: boolean;
  /** Rust's form for the pins card; `full` when the host has no stack layout. */
  form?: PinsForm;
  height?: number;
  moreCards?: number;
  onOpenOwn: (pin: MentionPin) => void;
  /** One-click reply to an own-chat pin without jumping chat (SN-814). */
  onReply?: (pin: MentionPin) => void;
  onMeasure?: (m: { form: PinsForm; height: number }) => void;
  /** The answer, for a host that lays its stack out around the pins. */
  onPins?: (pins: readonly MentionPin[]) => void;
  className?: string;
  /** The pins as the `mention_pins` card of the top-of-chat stack. */
  stack?: StackCardControl;
  measure?: (kind: StackKind, form: 'strip' | 'open' | 'line', height: number) => void;
}

export function useDesktopPins(p: Pick<DesktopPinsProps, 'surfaceId' | 'rooms' | 'active' | 'chatViewActive' | 'searchOpen'>) {
  const shown = useDesktopChatShown({ chatViewActive: p.chatViewActive, searchOpen: p.searchOpen });
  const roomsKey = JSON.stringify(p.rooms);
  const spec = useMemo(
    () => ({
      id: p.surfaceId,
      rooms: JSON.parse(roomsKey) as PinRoomRef[],
      active: p.active,
      shown,
      mode: '',
      strips_only: false,
      over_video: false,
      opens: DESKTOP_OPENS,
    }),
    [p.surfaceId, roomsKey, p.active, shown],
  );
  const { reportVisible } = usePinSurface(spec);
  const answer = useMentionPins(p.surfaceId);
  return { shown, reportVisible, ...answer };
}

/** Uses the pin's own channel, never the surface's, and no moderator context. */
export function openPinnedProfile(pin: MentionPin, e: React.MouseEvent): void {
  const row = pin.row;
  void openProfilePopup({
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    color: row.color ?? '',
    badges: [],
    channelId: row.tags?.['room-id'] ?? pin.entry.channel_id ?? '',
    channelName: pin.entry.channel_login || pin.channel_mark?.channel || '',
    isModerator: false,
    provider: (row.provider ?? 'twitch') as ProviderId,
    clientX: e.clientX,
    clientY: e.clientY,
  }).catch((err) => Logger.debug('[MentionPins] profile card failed:', err));
}

function DesktopPinsView(props: DesktopPinsProps) {
  const { shown, reportVisible, pins } = useDesktopPins(props);
  const { onPins } = props;
  const openOther = useCallback((pin: MentionPin) => {
    // The inbox reads it when its row is opened, not here.
    requestMentionFocus({ id: pin.entry.id, room: pin.entry.room });
  }, []);
  // The host's `onOpenOwn` tells Rust the mention was opened (`open_mention`) and
  // scrolls to it: asking here too would be a second call for one tap.
  const openOwn = props.onOpenOwn;
  useEffect(() => {
    onPins?.(pins);
  }, [pins, onPins]);
  const { stack, measure } = props;
  const onPresence = stack?.onPresence;
  const present = pins.length > 0 && !props.searchOpen;
  useEffect(() => {
    onPresence?.(present ? 'pins' : null);
  }, [onPresence, present]);
  useEffect(() => () => onPresence?.(null), [onPresence]);
  const onMeasure = useCallback(
    (m: { form: PinsForm; height: number }) => {
      props.onMeasure?.(m);
      measure?.('mention_pins', pinsMeasureForm(m.form), m.height);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the host's callback is read on each measure
    [measure, props.onMeasure],
  );
  if (!present) return null;
  if (stack) {
    if (!stack.placed || stack.form === 'folded') return null;
    return (
      <StackCard kind="mention_pins" control={stack} className="w-full">
        <MentionPinsBlock
          pins={pins}
          form={pinsFormOf(stack.form)}
          height={stack.height}
          moreCards={stack.moreCards}
          shown={shown}
          reportVisible={reportVisible}
          onOpenOwn={openOwn}
          onOpenOther={openOther}
          onReply={props.onReply}
          onUsernameClick={openPinnedProfile}
          onMeasure={onMeasure}
          className={props.className}
        />
      </StackCard>
    );
  }
  return (
    <MentionPinsBlock
      pins={pins}
      form={props.form ?? 'full'}
      height={props.height}
      moreCards={props.moreCards}
      shown={shown}
      reportVisible={reportVisible}
      onOpenOwn={openOwn}
      onOpenOther={openOther}
      onReply={props.onReply}
      onUsernameClick={openPinnedProfile}
      onMeasure={props.onMeasure}
      className={props.className ?? 'max-h-[40vh]'}
    />
  );
}

/** Memoized: a chat that takes a message every few frames re-renders its host, never the pins. */
export const DesktopPins = memo(DesktopPinsView);

export { roomRef };
export default DesktopPins;
