// The one button every moderation decision goes through on the phone (Allow,
// Deny, Approve, Unban, Lift timeout), so each follows the short arming rule
// (arming.ts): dimmed and inert until its row has been on screen 0.6 s, then
// one tap acts. A tap while dimmed gives a light tick and does nothing.
import React, { useRef } from 'react';
import { hapticTick } from '../ui/haptics';

interface Props {
  label: string;
  armed: boolean;
  /** Another action is on its way. */
  busy: boolean;
  onPress: () => void;
  /** `allow` and `deny` are the paired row buttons; `link` is a row's trailing text button. */
  tone: 'allow' | 'deny' | 'link';
}

const LOOK: Record<Props['tone'], string> = {
  allow: 'h-[34px] flex-1 rounded-[10px] bg-success/15 text-[14px] font-semibold text-success',
  deny: 'h-[34px] flex-1 rounded-[10px] bg-error/15 text-[14px] font-semibold text-[color-mix(in_srgb,var(--color-error)_70%,white)]',
  link: 'shrink-0 px-1 py-1 text-[13px] font-semibold text-accent',
};

export const DecideButton: React.FC<Props> = ({ label, armed, busy, onPress, tone }) => {
  const inert = !armed || busy;
  // Judged when the finger came down, not when it lifted: a press that began
  // while the row was still dimmed never acts, however long it is held.
  const armedAtDown = useRef<boolean | null>(null);
  return (
    <button
      type="button"
      aria-disabled={inert}
      onPointerDown={() => {
        armedAtDown.current = armed;
      }}
      onClick={() => {
        const wasArmed = armedAtDown.current ?? armed;
        armedAtDown.current = null;
        if (busy) return;
        if (!wasArmed) {
          hapticTick();
          return;
        }
        onPress();
      }}
      className={`${LOOK[tone]} transition-opacity duration-200 ${inert ? 'opacity-50' : ''}`}
    >
      {label}
    </button>
  );
};
