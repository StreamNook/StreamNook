// The Emote Chest strip above the phone's composer, after the resub and watch
// streak strips: chests waiting, or opened results held for you, one line at a
// time with Open (the collection in the emote panel) and a dismiss. Rust owns
// the state (`legendary_status`); the small notice switch hides it.
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'phosphor-react';
import { invoke } from '@tauri-apps/api/core';
import { useT } from '../../i18n';
import { ACCENT_BUTTON, ACCENT_FILL, BANNER_STYLE, GLAZE_BANNER } from '../../components/ui/glazeButtons';
import { EmoteChestGlyph } from '../../components/icons/EmoteChestGlyph';
import { useAppStore } from '../../stores/AppStore';
import { useLegendaryStore } from '../../stores/legendaryStore';
import { chestTotal } from '../../services/legendaryChests';

const FOLD = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 'auto', opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.2, ease: [0.2, 0.8, 0.2, 1] },
} as const;

export function LegendaryStrip({ onOpen }: { onOpen: () => void }): ReactNode {
  const t = useT();
  const status = useLegendaryStore((s) => s.status);
  const noticeOn = useAppStore((s) => s.settings.live_notifications?.notice_legendary_chests) !== false;
  const results = !!status?.results_waiting;
  const shown = noticeOn && !!status && (results || status.unacked);
  const line = results ? t('legendary-entry-results') : t('legendary-notice-chests', { count: chestTotal(status?.chests) });
  return (
    <AnimatePresence initial={false}>
      {shown && (
        <motion.div key={results ? 'results' : 'chests'} {...FOLD} className="overflow-hidden" data-legendary-strip={results ? 'results' : 'chests'}>
          <div className="px-2.5 pt-1.5">
            <div className={`${GLAZE_BANNER} flex items-center gap-1.5 py-1 pl-2.5 pr-1`} style={BANNER_STYLE}>
              <EmoteChestGlyph size={15} className="shrink-0 text-accent-on-surface" />
              <span className="min-w-0 flex-1 line-clamp-2 py-1 text-[12px] font-semibold leading-tight text-textPrimary">
                {line}
              </span>
              <button
                type="button"
                onClick={onOpen}
                data-legendary-strip-open=""
                className={`${ACCENT_BUTTON} h-7 shrink-0 px-3 !text-[12px]`}
                style={ACCENT_FILL}
              >
                {t('legendary-open')}
              </button>
              <button
                type="button"
                onClick={() => void invoke('legendary_ack', { kind: results ? 'results' : 'chests' }).catch(() => {})}
                aria-label={t('legendary-strip-dismiss')}
                data-legendary-strip-dismiss=""
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-textMuted active:text-textSecondary"
              >
                <X size={11} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
