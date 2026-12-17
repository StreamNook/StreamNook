// The readout for the player's swipe dials: brightness on the left half of
// the picture, volume on the right. One capsule in the middle of the video,
// shown only while a finger is dialing and for a beat after it lifts, so the
// final value can be read. It never takes a touch: the band underneath owns
// the gesture.
import React, { forwardRef, useImperativeHandle, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowsInSimple, ArrowsOutSimple, SpeakerHigh, SpeakerLow, SpeakerNone, Sun, SunDim } from 'phosphor-react';
import { useT, type TranslateFn } from '../../i18n';

export type DialAxis = 'brightness' | 'volume';

export interface DialReading {
  axis: DialAxis;
  /** 0..1 */
  value: number;
  /** Brightness only: the screen is back on the phone's own level. The
   *  readout then says Auto over an empty track, whatever `value` holds. */
  auto?: boolean;
}

const iconFor = (axis: DialAxis, value: number) => {
  if (axis === 'brightness') return value < 0.5 ? SunDim : Sun;
  if (value <= 0.001) return SpeakerNone;
  return value < 0.5 ? SpeakerLow : SpeakerHigh;
};

const readoutText = (dial: DialReading, t: TranslateFn) => (dial.auto ? t('dial-indicator-auto') : `${Math.round(dial.value * 100)}%`);

export const DialIndicator: React.FC<{ dial: DialReading | null }> = ({ dial }) => {
  const t = useT();
  const level = dial && !dial.auto ? dial.value : 0;
  return (
    <AnimatePresence>
      {dial && (
        <motion.div
          key={dial.axis}
          className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <motion.div
            className="chrome-glaze chrome-glaze--frosted flex items-center gap-3 px-4 h-11 text-white"
            initial={{ scale: 0.94 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            role="status"
            aria-live="polite"
            aria-label={t('dial-indicator-reading', {
              axis: dial.axis === 'brightness' ? t('dial-indicator-brightness') : t('dial-indicator-volume'),
              value: readoutText(dial, t),
            })}
          >
            {React.createElement(iconFor(dial.axis, level), { size: 20, weight: 'fill' })}
            <div className="relative w-28 h-[3px] rounded-full bg-white/25 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-accent"
                style={{ width: `${Math.round(level * 100)}%` }}
              />
            </div>
            <span className="text-[13px] font-semibold tabular-nums w-9 text-right">{readoutText(dial, t)}</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/** The pinch's readout (SN-30): what the release chose, for a beat, in the
 *  dial readout's spot and capsule. Null shows nothing. */
export const ZoomIndicator: React.FC<{ fill: boolean | null }> = ({ fill }) => {
  const t = useT();
  return (
  <AnimatePresence>
    {fill !== null && (
      <motion.div
        key={fill ? 'fill' : 'fit'}
        className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
      >
        <motion.div
          className="chrome-glaze chrome-glaze--frosted flex items-center gap-2.5 px-4 h-11 text-white"
          initial={{ scale: 0.94 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          role="status"
          aria-live="polite"
        >
          {fill ? <ArrowsOutSimple size={20} weight="bold" /> : <ArrowsInSimple size={20} weight="bold" />}
          <span className="text-[13px] font-semibold">{fill ? t('dial-indicator-zoomed') : t('dial-indicator-fit')}</span>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
  );
};

export interface WatchHudHandle {
  setDial: (reading: DialReading | null) => void;
  setZoomNote: (fill: boolean | null) => void;
}

/** Isolates high-frequency dial/zoom readout updates from WatchScreen. */
export const WatchHudOverlay = forwardRef<WatchHudHandle>((_, ref) => {
  const [dial, setDial] = useState<DialReading | null>(null);
  const [zoomNote, setZoomNote] = useState<boolean | null>(null);
  useImperativeHandle(ref, () => ({ setDial, setZoomNote }), []);
  return (
    <>
      <DialIndicator dial={dial} />
      <ZoomIndicator fill={zoomNote} />
    </>
  );
});
WatchHudOverlay.displayName = 'WatchHudOverlay';
