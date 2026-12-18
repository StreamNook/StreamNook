// Quality picker as a bottom sheet. Same store round-trip as the desktop menu:
// AppStore.availableQualities -> changeStreamQuality (the backend restarts the
// loopback stream at the chosen quality).
import React, { useRef, useState } from 'react';
import { ArrowsHorizontal, Check, Queue } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { useStreamQueueStore } from '../../stores/streamQueueStore';
import { MobileSheet } from '../ui/MobileSheet';
import { qualityLabel as menuLabel } from '../../utils/quality';
import { SleepTimerSection } from './SleepTimerSection';
import { useT, type TranslateFn } from '../../i18n';

// Row names, the same words the iPhone sheet uses. Labelled here rather than
// with CSS `capitalize`, which read the raw keys back as "Audio_only" and
// "Worst". A named tier keeps its own spelling past the first letter, so
// "1080p60 (source)" is not turned into "1080p60 (Source)".
const qualityLabel = (q: string, autoPlaying: string | null, t: TranslateFn): string => {
  switch (q) {
    case 'best':
      return menuLabel(q, t, autoPlaying);
    case 'audio_only':
      return t('m-quality-sheet-audio-only');
    case 'worst':
      return t('m-quality-sheet-lowest');
    default:
      return q.charAt(0).toUpperCase() + q.slice(1);
  }
};

const qualityRows = (available: string[]): string[] => [
  ...available.filter((q) => q === 'best'),
  ...available.filter((q) => q !== 'best'),
];

export const QualitySheet: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const t = useT();
  const availableQualities = useAppStore((s) => s.availableQualities);
  const changeStreamQuality = useAppStore((s) => s.changeStreamQuality);
  const savedQuality = useAppStore((s) => s.settings.quality);
  const autoQuality = useAppStore((s) => s.autoQuality);
  const flipVideoHorizontal = useAppStore((s) => s.settings.video_player?.flip_video_horizontal === true);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const queueCount = useStreamQueueStore((s) => s.items.length);
  const openQueueOnExitRef = useRef(false);
  const [selected, setSelected] = useState<string | null>(null);

  const current = selected ?? savedQuality ?? 'best';

  const pick = (quality: string) => {
    setSelected(quality);
    onClose();
    void changeStreamQuality(quality);
  };

  const openStreamQueue = () => {
    openQueueOnExitRef.current = true;
    onClose();
  };

  const toggleFlipHorizontal = () => {
    const cur = useAppStore.getState().settings;
    void updateSettings({
      ...cur,
      video_player: {
        ...cur.video_player,
        flip_video_horizontal: !cur.video_player?.flip_video_horizontal,
      },
    });
  };

  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      onExited={() => {
        if (openQueueOnExitRef.current) {
          openQueueOnExitRef.current = false;
          useStreamQueueStore.getState().setOpen(true);
        }
      }}
      title={t('m-quality-sheet-title')}
    >
      {availableQualities.length === 0 ? (
        <div className="py-6 text-center text-sm text-textMuted">
          {t('m-quality-sheet-empty')}
        </div>
      ) : (
        <div className="flex flex-col">
          {qualityRows(availableQualities).map((q) => {
            // "best" is shown as Auto on a phone, because it no longer means
            // "the highest tier that exists" - it means the highest tier this
            // SCREEN can show, stepped down while the connection cannot carry
            // it. Calling that "best" would read as a downgrade to anyone who
            // noticed the resolution drop.
            //
            // Keeping it labelled and pickable is the point, not decoration: a
            // named tier is written to settings and persists across launches and
            // across channels, so without an obvious way back, one curious tap
            // on 1440p60 would silently disable the screen-size cap for good.
            const isAuto = q === 'best';
            return (
              <button
                key={q}
                onClick={() => pick(q)}
                className="sn-touch flex items-center justify-between px-2 text-[15px] text-textPrimary active:opacity-70"
              >
                <span className="flex flex-col items-start leading-tight">
                  <span>{qualityLabel(q, autoQuality, t)}</span>
                  {isAuto && (
                    <span className="text-[11px] text-textMuted">{t('m-quality-sheet-auto-note')}</span>
                  )}
                </span>
                {/* The tick matches the label's size, never bigger than the
                    words it marks. */}
                {current === q && <Check size={15} className="text-accent shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
      <SleepTimerSection />
      <div className="mt-2 border-t border-borderSubtle pt-2 flex flex-col">
        <button
          type="button"
          aria-pressed={flipVideoHorizontal}
          onClick={toggleFlipHorizontal}
          className="sn-touch flex w-full items-center justify-between px-2 text-[15px] text-textPrimary active:opacity-70"
        >
          <span className="flex items-center gap-2.5">
            <ArrowsHorizontal size={18} className={flipVideoHorizontal ? 'text-accent' : 'text-textSecondary'} />
            <span>{t('player-menu-flip-horizontal')}</span>
          </span>
          <span
            className={`text-[13px] font-semibold ${
              flipVideoHorizontal ? 'text-accent' : 'text-textMuted'
            }`}
          >
            {flipVideoHorizontal ? t('common-on') : t('common-off')}
          </span>
        </button>
        <button
          type="button"
          onClick={openStreamQueue}
          className="sn-touch flex w-full items-center justify-between px-2 text-[15px] text-textPrimary active:opacity-70"
        >
          <span className="flex items-center gap-2.5">
            <Queue size={18} className="text-textSecondary" />
            <span>{t('m-quality-sheet-stream-queue')}</span>
          </span>
          <span className="text-[13px] font-semibold text-textMuted tabular-nums">
            {queueCount > 0 ? t('m-quality-sheet-queued', { count: queueCount }) : t('m-quality-sheet-queue-empty')}
          </span>
        </button>
      </div>
    </MobileSheet>
  );
};
