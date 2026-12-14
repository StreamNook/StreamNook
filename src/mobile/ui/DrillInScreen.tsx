// A full-screen layer that pushes in from the right and slides back out.
// Shared by the drill-in screens (settings panels, cosmetics, a category's
// streams) so they cannot drift apart and the timing is tuned in one place.
import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

// Matches the tab-bar slide in MobileApp, just slightly longer because this
// layer travels the full width rather than 28px.
const EASE = [0.2, 0.8, 0.2, 1] as const;
const DURATION = 0.22;

interface Props {
  open: boolean;
  /** Distinct per screen, so two drill-ins never share a presence slot. */
  layerKey: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export const DrillInScreen: React.FC<Props> = ({
  open,
  layerKey,
  className = '',
  style,
  children,
}) => (
  // AnimatePresence has to sit OUTSIDE the conditional: it is what keeps the
  // subtree mounted long enough to play the exit. A screen that returns null
  // when closed can never animate away.
  <AnimatePresence>
    {open && (
      <motion.div
        key={layerKey}
        className={className}
        // Settings, mentions, a category: a row pressed while typing acts,
        // and the keyboard goes.
        data-taps-through-keyboard=""
        style={style}
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: DURATION, ease: EASE }}
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);
