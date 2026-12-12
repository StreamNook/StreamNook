import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { useMotionMode } from '../themes/nookmas/useMotionMode';

/**
 * Applies the user's Motion preference (Interface > Motion) across the whole
 * window: `data-motion` on <html> drives the CSS layer (globals.css), and
 * framer-motion's `reducedMotion` handles the JS-driven animations ('reduced'
 * and 'off' drop transform/layout motion, fades stay). Defaults to 'full'.
 */
export function MotionScope({ children }: { children: ReactNode }) {
  const mode = useMotionMode();

  useEffect(() => {
    document.documentElement.dataset.motion = mode;
  }, [mode]);

  return (
    <MotionConfig reducedMotion={mode === 'full' ? 'never' : 'always'}>
      {children}
    </MotionConfig>
  );
}
