// Chat's text size, one step at a time, without leaving chat. Changes the profile in charge of
// the size when there is one, since the plain setting would change nothing you can see.
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, TextAa } from 'phosphor-react';
import { useHeaderPanel } from '../../hooks/useHeaderPanel';
import { useAppStore } from '../../stores/AppStore';
import { CHAT_PROFILE_FONT_SIZE_MAX, getProfilesList } from '../../utils/chatProfiles';
import { setSettingsFields } from '../../utils/settingsFields';
import { Tooltip } from '../ui/Tooltip';
import { useChatProfileControl, useEffectiveChatSettings } from './chatProfileContextStore';

const PANEL_WIDTH = 176;
const SMALLEST = 10;
const LARGEST = 48;
const USUAL = 14;

function saveSize(size: number, profileId: string | null): void {
  const { settings, addToast } = useAppStore.getState();
  const profiles = getProfilesList(settings.chat_profiles);
  const inCharge = profiles.find((p) => p.id === profileId && p.overrides?.font_size !== undefined);
  const change = inCharge
    ? {
        path: 'chat_profiles.profiles',
        value: profiles.map((p) => (p === inCharge ? { ...p, overrides: { ...p.overrides, font_size: size } } : p)),
      }
    : { path: 'chat_design.font_size', value: size };
  useAppStore.setState(({ settings: now }) => ({
    settings: (inCharge
      ? { ...now, chat_profiles: { ...now.chat_profiles, profiles: change.value } }
      : { ...now, chat_design: { ...now.chat_design, font_size: size } }) as typeof now,
  }));
  void setSettingsFields({ [change.path]: change.value }).catch(() => addToast("Couldn't save the text size", 'error'));
}

export default function ChatTextSizeButton() {
  const { open, toggle, triggerRef, panelRef, markInside, style } = useHeaderPanel(PANEL_WIDTH);
  const size = Math.round(useEffectiveChatSettings().chatDesign?.font_size ?? USUAL);
  const { profile } = useChatProfileControl();
  const largest = profile?.overrides?.font_size === undefined ? LARGEST : CHAT_PROFILE_FONT_SIZE_MAX;
  const step = (by: number) => saveSize(Math.max(SMALLEST, Math.min(largest, size + by)), profile?.id ?? null);
  const button =
    'grid h-8 w-9 place-items-center rounded-lg text-textSecondary transition-colors hover:bg-textPrimary/[0.08] hover:text-textPrimary disabled:pointer-events-none disabled:opacity-40';
  return (
    <>
      <Tooltip content="Text size" side="bottom" disabled={open} suppressPointerFocus>
        <button
          ref={triggerRef}
          type="button"
          aria-label="Text size"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          className={`chat-header-btn chat-header-shortcut ${open ? 'is-active' : ''}`}
        >
          <TextAa size={14} weight="bold" aria-hidden />
        </button>
      </Tooltip>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-label="Text size"
              data-sn-owns-keys=""
              onPointerDownCapture={markInside}
              onClick={(e) => e.stopPropagation()}
              style={style}
              initial={{ opacity: 0, y: -4, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="glass-flyout rounded-xl p-1.5"
            >
              <div className="flex items-center justify-between">
                <button type="button" aria-label="Smaller text" disabled={size <= SMALLEST} onClick={() => step(-1)} className={button}>
                  <Minus size={14} weight="bold" aria-hidden />
                </button>
                <span aria-live="polite" className="text-[13px] font-medium tabular-nums text-textPrimary">
                  {size} px
                </span>
                <button type="button" aria-label="Larger text" disabled={size >= largest} onClick={() => step(1)} className={button}>
                  <Plus size={14} weight="bold" aria-hidden />
                </button>
              </div>
              {size !== USUAL && (
                <button
                  type="button"
                  onClick={() => step(USUAL - size)}
                  className="mt-1 w-full rounded-lg py-1.5 text-[12px] font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary"
                >
                  Back to {USUAL} px
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
