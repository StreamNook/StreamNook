// The phone player's bottom bar: its buttons in order, which ones a stream shows, and
// which give way when the row is too narrow. Pure, so the rules are tested; MobilePlayer
// draws them. The iPhone keeps the same list in PlayerChrome.

/** Left to right: the most used at the right, under the thumb, Minimize last. Clip sits
 *  after Share, as on the iPhone. */
export const BAR_ORDER = ['cast', 'share', 'clip', 'mute', 'reload', 'settings', 'chat', 'turn', 'rotate', 'minimize'] as const;

export type BarSlot = (typeof BAR_ORDER)[number];

/** The narrowest a bar button gets (`.sn-bar-btn` shrinks from 44 to this). */
export const BAR_BUTTON_MIN_PX = 34;

/** What gives way first when the buttons cannot fit even at their narrowest. Clip never
 *  does (it is the one action nothing else offers). */
export const GIVE_WAY_ORDER: readonly BarSlot[] = ['rotate', 'cast'];

export interface ClipSlotFacts {
  signedIn: boolean;
  twitch: boolean;
  live: boolean;
  /** A video plays (a channel's video, a room's latest broadcast, a rewind). */
  vod: boolean;
  /** A channel that is not streaming, opened as its offline room. */
  offline: boolean;
  /** A clip plays in the player. */
  clipPlaying: boolean;
}

/** The Clip button: a signed-in viewer on a Twitch live stream or video (not an offline room
 *  with nothing playing, not a clip). */
export function clipSlotShown(f: ClipSlotFacts): boolean {
  if (!f.signedIn || !f.twitch || f.clipPlaying) return false;
  return f.vod || (f.live && !f.offline);
}

/** The slots to leave out so `buttons` (the shown slots' buttons, a slot drawing two counts
 *  two) fit `freePx` at their narrowest. */
export function barGiveWay(shown: readonly BarSlot[], buttons: number, freePx: number): Set<BarSlot> {
  const out = new Set<BarSlot>();
  let count = buttons;
  for (const slot of GIVE_WAY_ORDER) {
    if (count * BAR_BUTTON_MIN_PX <= freePx) break;
    if (shown.includes(slot)) {
      out.add(slot);
      count -= 1;
    }
  }
  return out;
}
