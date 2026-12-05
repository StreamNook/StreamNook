import { useAppStore } from '../../stores/AppStore';
import type { MotionMode } from '../../types';
import { useBatteryLowPower } from '../../utils/lowPower';

// Battery Saver (phone only) steps Full down to Reduced; Performance mode
// never touches Motion (see MotionScope).
export function useMotionMode(): MotionMode {
  const chosen: MotionMode = useAppStore((s) => s.settings.motion_mode) ?? 'full';
  const lowPower = useBatteryLowPower();
  return lowPower && chosen === 'full' ? 'reduced' : chosen;
}
