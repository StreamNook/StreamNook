import { useEffect, type ReactNode } from 'react';
import { MotionConfig, MotionGlobalConfig } from 'framer-motion';
import { useMotionMode } from '../themes/nookmas/useMotionMode';
import { isWindowHidden, onWindowVisibility } from '../utils/windowVisibility';
import { releaseClosedLayouts } from '../utils/releaseClosedLayouts';

releaseClosedLayouts();

/**
 * Finishes animations at once while a window that was on screen is hidden. An
 * exit needs frames to end and a hidden window draws none, so every row past a
 * list's cap stayed mounted until the window came back. The global flag and
 * not MotionConfig's `skipAnimations`: that one is read only as an element
 * mounts, so rows already on screen would still wait. A window still waiting
 * for its first showing keeps its opening animations.
 */
function skipMotionWhileHidden(): () => void {
  let shown = false;
  const sync = () => {
    const hidden = isWindowHidden();
    if (!hidden) shown = true;
    MotionGlobalConfig.skipAnimations = hidden && shown;
  };
  sync();
  const off = onWindowVisibility(sync);
  return () => {
    off();
    MotionGlobalConfig.skipAnimations = false;
  };
}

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

  useEffect(() => skipMotionWhileHidden(), []);

  return (
    <MotionConfig reducedMotion={mode === 'full' ? 'never' : 'always'}>
      {children}
    </MotionConfig>
  );
}
