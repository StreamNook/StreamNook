import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useAppStore } from '../../stores/AppStore';
import { getThemeByIdWithCustom, setFlatSource } from '../index';
import type { CustomTheme, MotionMode } from '../../types';
import { useLowPower } from '../../utils/lowPower';
import { isWindowAway, isWindowHidden, onWindowAway, onWindowVisibility } from '../../utils/windowVisibility';
import { isNookFailed, subscribeNookStill } from './client';
import { useNookPeekController, type NookPeekMode } from './peek';
import { useMotionMode } from './useMotionMode';

export const STAGE_FALLBACK_MS = 400;

// Store overlay and fullscreen flags matching `COVERING_STATE_KEYS` in
// `src/utils/pictureVisibility.ts:56-75`. Used synchronously for `nookFlat`
// so the flat-glass swap lands in the same render as opening/closing an overlay.
export const NOOK_COVER_KEYS = [
  'isSettingsOpen',
  'isCommandPaletteOpen',
  'showLiveStreamsOverlay',
  'showMarketplaceOverlay',
  'showDropsOverlay',
  'showBadgesOverlay',
  'showEmoteSetsOverlay',
  'showWhispersOverlay',
  'showDashboardOverlay',
  'profileModalUser',
  'clipModal',
  'vodModal',
  'isPlayerFullscreen',
] as const;

export interface NookStageInputs {
  themeId: string;
  customThemes?: CustomTheme[];
  isMobile: boolean;
  isBooting: boolean;
  homeVisible: boolean;
  streamUrl: string | null;
  isLoading: boolean;
  isMultiNookActive: boolean;
}

export function nookStage({
  themeId,
  customThemes,
  isMobile,
  isBooting,
  homeVisible,
  streamUrl,
  isLoading,
  isMultiNookActive,
}: NookStageInputs): boolean {
  return (
    getThemeByIdWithCustom(themeId, customThemes)?.effect === 'nookmas' &&
    !isMobile &&
    !isBooting &&
    homeVisible &&
    !streamUrl &&
    !isLoading &&
    !isMultiNookActive
  );
}

export function nextStageShown(prevShown: boolean, stage: boolean, homeMounted: boolean): boolean {
  if (stage) return true;
  if (homeMounted) return false;
  return prevShown;
}

export interface NookFlatInputs {
  hidden: boolean;
  away: boolean;
  lowPower: boolean;
  motionMode: MotionMode;
  covered: boolean;
  failed: boolean;
}

export function nookFlat({ hidden, away, lowPower, motionMode, covered, failed }: NookFlatInputs): boolean {
  return !hidden && !away && !lowPower && motionMode === 'full' && !covered && !failed;
}

export const NookStageShownContext = createContext(false);

export function useNookStageShownValue(): boolean {
  return useContext(NookStageShownContext);
}

export function useNookStageShown(stage: boolean, homeMounted: boolean): { shown: boolean; onExitComplete: () => void; peekMode: NookPeekMode } {
  const [latched, setLatched] = useState<boolean>(stage);
  const [prevStage, setPrevStage] = useState<boolean>(stage);
  if (prevStage !== stage) {
    setPrevStage(stage);
    if (stage) setLatched(true);
    else if (homeMounted) setLatched(false);
  }
  const shown = stage || (!homeMounted && latched);

  const stageRef = useRef(stage);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFallback = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  useLayoutEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    if (stage || homeMounted || !latched) {
      clearFallback();
      return;
    }
    fallbackTimerRef.current = setTimeout(() => {
      fallbackTimerRef.current = null;
      if (!stageRef.current) setLatched(false);
    }, STAGE_FALLBACK_MS);
    return clearFallback;
  }, [stage, homeMounted, latched, clearFallback]);

  const onExitComplete = useCallback(() => {
    if (!stageRef.current) {
      clearFallback();
      setLatched(false);
    }
  }, [clearFallback]);

  const lowPower = useLowPower();
  const motionMode = useMotionMode();
  const covered = useAppStore((s) => NOOK_COVER_KEYS.some((k) => Boolean(s[k])));
  const failed = useSyncExternalStore(subscribeNookStill, isNookFailed, isNookFailed);
  const hidden = useSyncExternalStore(onWindowVisibility, isWindowHidden, isWindowHidden);
  const away = useSyncExternalStore(onWindowAway, isWindowAway, isWindowAway);

  const flatWanted = nookFlat({ hidden, away, lowPower, motionMode, covered, failed });
  const peekMode = useNookPeekController({
    stageShown: shown,
    covered,
    hidden,
    away,
    lowPower,
  });

  useLayoutEffect(() => {
    if (typeof document !== 'undefined') {
      if (shown) document.documentElement.setAttribute('data-sn-nookmas-stage', 'true');
      else document.documentElement.removeAttribute('data-sn-nookmas-stage');
    }
    setFlatSource('nookmas', shown && flatWanted);
  }, [shown, flatWanted]);

  useLayoutEffect(() => {
    return () => {
      if (typeof document !== 'undefined') {
        document.documentElement.removeAttribute('data-sn-nookmas-stage');
      }
      setFlatSource('nookmas', false);
    };
  }, []);

  return { shown, onExitComplete, peekMode };
}
