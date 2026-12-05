import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import type { MotionMode } from '../../types';
import { useLowPower } from '../../utils/lowPower';
import { watchPictureVisibility } from '../../utils/pictureVisibility';
import { isWindowAway, isWindowHidden, onWindowAway, onWindowVisibility } from '../../utils/windowVisibility';
import { useMotionMode } from './useMotionMode';

export interface NookLiveInputs {
  hidden: boolean;
  away: boolean;
  lowPower: boolean;
  motionMode: MotionMode;
  seen: boolean;
  stageShown: boolean;
}

export function nookLive({ hidden, away, lowPower, motionMode, seen, stageShown }: NookLiveInputs): boolean {
  return !hidden && !away && !lowPower && motionMode === 'full' && seen && stageShown;
}

export function useNookLive(wrapperRef: RefObject<HTMLElement | null>, stageShown: boolean): boolean {
  const lowPower = useLowPower();
  const motionMode = useMotionMode();
  const hidden = useSyncExternalStore(onWindowVisibility, isWindowHidden, isWindowHidden);
  const away = useSyncExternalStore(onWindowAway, isWindowAway, isWindowAway);
  const [seen, setSeen] = useState<boolean>(false);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    return watchPictureVisibility(el, setSeen);
  }, [wrapperRef]);

  return nookLive({ hidden, away, lowPower, motionMode, seen, stageShown });
}
