// The chat header's translate button. It is there while the chat translates itself, says what
// it is doing, and opens the one small panel that controls it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowClockwise, CaretRight, DownloadSimple, Translate } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { followLanguages, useChatTranslationStore } from '../../stores/chatTranslationStore';
import { useTooltipStore } from '../../stores/TooltipStore';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { TARGET_LANGUAGE_OPTIONS, isChannelAutoTranslateEnabled } from '../../utils/chatTranslation';
import { languageForRooms, languageProblem } from '../../utils/translationCopy';
import { stopTranslatingEveryChat, translateWholeChat, useSourceNames, useTargetName } from '../../utils/translateWholeChat';
import { setSettingsFields } from '../../utils/settingsFields';
import { Dropdown } from '../ui/Dropdown';
import { Toggle } from '../ui/Toggle';
import { Tooltip } from '../ui/Tooltip';

const PANEL_WIDTH = 252;
const LANGUAGES = TARGET_LANGUAGE_OPTIONS.map(({ code, label }) => ({ value: code, label }));

interface ChatTranslateButtonProps {
  /** The chat this button turns on and off. */
  chat: string | null;
  /** Every room that chat shows. */
  rooms: readonly string[];
  variant?: 'header' | 'bar';
  /** Stays in the header while the chat is not being translated. */
  always?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function ChatTranslateButton({ chat, rooms, variant = 'header', always = false, onOpenChange }: ChatTranslateButtonProps) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ top: 48, left: 8 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const settings = useAppStore((s) => s.settings.chat_translation);
  const everyChat = settings?.auto_translate_global === true;
  const on = isChannelAutoTranslateEnabled(settings, chat);
  const missing = useChatTranslationStore((s) => languageForRooms(s.languages, rooms));
  const target = useTargetName();
  const sources = useSourceNames();
  const shown = !!chat && (on || open || always || variant === 'bar');

  useEffect(() => {
    if (shown) followLanguages();
  }, [shown]);

  const move = useCallback(() => {
    const at = triggerRef.current?.getBoundingClientRect();
    if (!at) return;
    const left = Math.max(8, Math.min(at.right - PANEL_WIDTH, window.innerWidth - PANEL_WIDTH - 8));
    setPlace({ top: Math.round(at.bottom + 6), left: Math.round(left) });
  }, []);
  useLayoutEffect(() => {
    if (open) move();
  }, [open, move]);

  useEffect(() => onOpenChange?.(open), [open, onOpenChange]);

  const close = useCallback(() => setOpen(false), []);
  const markInside = useOutsidePress(open, [triggerRef, panelRef], close);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      queueMicrotask(() => triggerRef.current?.focus());
    };
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', move);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', move);
    };
  }, [open, move]);

  if (!shown) return null;

  const waiting = on ? missing : null;
  const coming = waiting?.state === 'downloading';
  const status = !waiting
    ? on
      ? `Translating to ${target || 'your language'}`
      : 'Translate chat'
    : coming
      ? `Getting ${waiting.name} ${waiting.percent}%`
      : waiting.state === 'removed'
        ? `${waiting.name} isn't on this device`
        : `Couldn't get ${waiting.name}`;
  const Glyph = !waiting || coming ? Translate : waiting.state === 'removed' ? DownloadSimple : ArrowClockwise;

  const getLanguage = () => {
    if (!waiting) return;
    void invoke('get_translation_language', { code: waiting.code }).catch(() => {
      useAppStore.getState().addToast(`Couldn't get ${waiting.name}`, 'error');
    });
  };

  const look =
    variant === 'header'
      ? `chat-header-btn ${open ? 'is-active' : on ? '!text-accent-on-surface' : ''}`
      : `inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
          on || open
            ? 'border-accent/40 bg-accent/10 text-accent-on-surface'
            : 'border-borderSubtle bg-surface/50 text-textSecondary hover:bg-textPrimary/[0.06] hover:text-textPrimary'
        }`;

  return (
    <>
      <Tooltip content={status} side="bottom" disabled={open} suppressPointerFocus>
        <button
          ref={triggerRef}
          type="button"
          data-chat-translate-button={waiting?.state ?? (on ? 'on' : 'off')}
          aria-label={status}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation();
            if (!open) useTooltipStore.getState().hideTooltip();
            setOpen((o) => !o);
          }}
          className={look}
        >
          <Glyph size={variant === 'header' ? 12 : 13} weight="bold" className={coming ? 'animate-pulse' : undefined} aria-hidden />
        </button>
      </Tooltip>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-label="Translate chat"
              data-sn-owns-keys=""
              onPointerDownCapture={markInside}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                ...place,
                width: PANEL_WIDTH,
                zIndex: 'calc(var(--sn-z-over-player-lift, 0) + 9999)',
              }}
              initial={{ opacity: 0, y: -4, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="glass-flyout rounded-xl p-1.5"
            >
              <div className="flex items-center justify-between gap-3 px-2 py-1.5">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-textPrimary">
                    {everyChat ? 'Translate every chat' : 'Translate this chat'}
                  </div>
                  <div className="mt-0.5 text-[11.5px] leading-4 text-textSecondary">
                    {target ? `New messages show in ${target}` : 'New messages show in your language'}
                  </div>
                </div>
                <Toggle
                  enabled={on}
                  ariaLabel={everyChat ? 'Translate every chat' : 'Translate this chat'}
                  onChange={() => (everyChat ? stopTranslatingEveryChat() : chat && translateWholeChat(chat, !on))}
                />
              </div>
              {waiting && (
                <div data-chat-translate-waiting={waiting.state} className="px-2 pb-2 pt-1 text-[11.5px] leading-4 text-textSecondary">
                  {coming ? (
                    <>
                      <span className="tabular-nums">{status}</span>
                      <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-textPrimary/10">
                        <div
                          className="h-full rounded-full bg-accent transition-[width] duration-200"
                          style={{ width: `${Math.max(3, waiting.percent)}%` }}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <span>{waiting.state === 'removed' ? `${status}.` : languageProblem(waiting)}</span>
                      <button
                        type="button"
                        onClick={getLanguage}
                        className="shrink-0 rounded-md px-2 py-1 font-medium text-textPrimary transition-colors hover:bg-textPrimary/[0.08]"
                      >
                        {waiting.state === 'removed' ? 'Download' : 'Try again'}
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="mx-2 my-1 h-px bg-borderSubtle" />
              <div className="flex items-center justify-between gap-3 py-0.5 pl-2 pr-1 text-[12px] text-textSecondary">
                <span>Into</span>
                <Dropdown
                  bare
                  align="right"
                  ariaLabel="Translate into"
                  value={settings?.target_language ?? 'en'}
                  options={LANGUAGES}
                  onChange={(code) => {
                    void setSettingsFields({ 'chat_translation.target_language': code }).catch(() => {
                      useAppStore.getState().addToast("Couldn't change the language", 'error');
                    });
                  }}
                  className="rounded-lg px-1 py-1 text-[12px] text-textPrimary"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  useAppStore.getState().openSettings('Chat', 'settings-section-chat-translation');
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-[12px] text-textSecondary transition-colors hover:bg-textPrimary/[0.06]"
              >
                <span>From</span>
                <span className="flex min-w-0 items-center gap-1 text-textPrimary">
                  <span className="truncate">{sources}</span>
                  <CaretRight size={11} weight="bold" className="shrink-0 text-textSecondary" aria-hidden />
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
