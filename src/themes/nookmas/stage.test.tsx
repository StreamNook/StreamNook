// @vitest-environment happy-dom
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AnimatePresence, MotionGlobalConfig, motion } from 'framer-motion';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
const { visListeners } = vi.hoisted(() => ({
  visListeners: new Map<string, (e: { payload?: unknown }) => void>(),
}));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: vi.fn(async (name: string, cb: (e: { payload?: unknown }) => void) => {
      visListeners.set(name, cb);
      return () => visListeners.delete(name);
    }),
  }),
}));

import { useAppStore } from '../../stores/AppStore';
import * as themesMod from '../index';
import { applyGlassBlur, applyGlassStrength, setFlatSource } from '../index';
import {
  nextStageShown,
  NOOK_COVER_KEYS,
  nookFlat,
  nookStage,
  STAGE_FALLBACK_MS,
  useNookStageShown,
} from './stage';
import { reportNookFailure, resetNookClientForTests } from './client';

describe('nookStage and nookFlat pure rules', () => {
  it('nookStage checks store theme effect via getThemeByIdWithCustom and never DOM', () => {
    const spy = vi.spyOn(themesMod, 'getThemeByIdWithCustom').mockImplementation((id) =>
      id === 'custom-nook'
        ? ({ id: 'custom-nook', name: 'Custom Nook', effect: 'nookmas' } as themesMod.Theme)
        : undefined,
    );
    try {
      const base = {
        themeId: 'custom-nook',
        customThemes: [],
        isMobile: false,
        isBooting: false,
        homeVisible: true,
        streamUrl: null,
        isLoading: false,
        isMultiNookActive: false,
      };
      document.documentElement.setAttribute('data-theme-effect', 'nookmas');
      expect(nookStage({ ...base, themeId: 'winters-glass' })).toBe(false);
      document.documentElement.removeAttribute('data-theme-effect');

      expect(nookStage(base)).toBe(true);
      expect(nookStage({ ...base, isMobile: true })).toBe(false);
      expect(nookStage({ ...base, isBooting: true })).toBe(false);
      expect(nookStage({ ...base, homeVisible: false })).toBe(false);
      expect(nookStage({ ...base, streamUrl: 'https://x' })).toBe(false);
      expect(nookStage({ ...base, isLoading: true })).toBe(false);
      expect(nookStage({ ...base, isMultiNookActive: true })).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });

  it('nextStageShown clears at once when Home stays mounted and latches when Home leaves', () => {
    expect(nextStageShown(false, true, true)).toBe(true);
    expect(nextStageShown(true, false, true)).toBe(false);
    expect(nextStageShown(true, false, false)).toBe(true);
  });

  it('nookFlat checks every synchronous input and NOOK_COVER_KEYS covers every store overlay flag in pictureVisibility', () => {
    const base = {
      hidden: false,
      away: false,
      lowPower: false,
      motionMode: 'full' as const,
      covered: false,
      failed: false,
    };
    expect(nookFlat(base)).toBe(true);
    expect(nookFlat({ ...base, hidden: true })).toBe(false);
    expect(nookFlat({ ...base, away: true })).toBe(false);
    expect(nookFlat({ ...base, lowPower: true })).toBe(false);
    expect(nookFlat({ ...base, motionMode: 'reduced' })).toBe(false);
    expect(nookFlat({ ...base, covered: true })).toBe(false);
    expect(nookFlat({ ...base, failed: true })).toBe(false);

    const pvSrc = readFileSync(resolve(__dirname, '../../utils/pictureVisibility.ts'), 'utf8');
    const blockStart = pvSrc.indexOf('const COVERING_STATE_KEYS = [');
    const blockEnd = pvSrc.indexOf('] as const;', blockStart);
    const pvBlock = pvSrc.slice(blockStart, blockEnd);
    for (const key of NOOK_COVER_KEYS) {
      expect(pvBlock).toContain(`'${key}'`);
    }
  });
});

describe('useNookStageShown hook wiring', () => {
  let host: HTMLElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    resetNookClientForTests();
    setFlatSource('performance', false);
    setFlatSource('nookmas', false);
    applyGlassBlur(true);
    applyGlassStrength(100);
    useAppStore.setState({
      isSettingsOpen: false,
      isCommandPaletteOpen: false,
      showLiveStreamsOverlay: false,
      showMarketplaceOverlay: false,
      showDropsOverlay: false,
      showBadgesOverlay: false,
      showEmoteSetsOverlay: false,
      showWhispersOverlay: false,
      showDashboardOverlay: false,
      profileModalUser: null,
      clipModal: null,
      vodModal: null,
      isPlayerFullscreen: false,
      settings: { ...useAppStore.getState().settings, motion_mode: 'full' },
    });
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.documentElement.removeAttribute('data-sn-nookmas-stage');
    vi.useRealTimers();
  });

  function Harness({
    stage,
    homeMounted,
    animateExit = true,
    onShown,
  }: {
    stage: boolean;
    homeMounted: boolean;
    animateExit?: boolean;
    onShown: (v: boolean) => void;
  }) {
    const { shown, onExitComplete } = useNookStageShown(stage, homeMounted);
    useEffect(() => {
      onShown(shown);
    }, [shown, onShown]);
    return (
      <AnimatePresence onExitComplete={animateExit ? onExitComplete : undefined}>
        {homeMounted && (
          <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            home
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  it('sets attribute & flat synchronously, swaps on Settings in same act, latches through exit or 400ms fallback, clears on re-rise, and cleans up', () => {
    let latest = false;
    const onShown = (v: boolean) => { latest = v; };

    act(() => {
      root.render(<Harness stage={true} homeMounted={true} onShown={onShown} />);
    });
    expect(latest).toBe(true);
    expect(document.documentElement.getAttribute('data-sn-nookmas-stage')).toBe('true');
    expect(document.documentElement.getAttribute('data-blur')).toBe('off');

    // Opening Settings drops flat in the same act; closing restores it.
    act(() => {
      useAppStore.setState({ isSettingsOpen: true });
    });
    expect(document.documentElement.getAttribute('data-blur')).toBe('on');
    act(() => {
      useAppStore.setState({ isSettingsOpen: false });
    });
    expect(document.documentElement.getAttribute('data-blur')).toBe('off');

    // Stage down with Home staying clears at once.
    act(() => {
      root.render(<Harness stage={false} homeMounted={true} onShown={onShown} />);
    });
    expect(latest).toBe(false);
    expect(document.documentElement.hasAttribute('data-sn-nookmas-stage')).toBe(false);
    expect(document.documentElement.getAttribute('data-blur')).toBe('on');

    // Stage up again, then Home leaving keeps attribute & flat until exit completes.
    act(() => {
      root.render(<Harness stage={true} homeMounted={true} onShown={onShown} />);
    });
    expect(latest).toBe(true);
    act(() => {
      root.render(<Harness stage={false} homeMounted={false} animateExit={false} onShown={onShown} />);
    });
    expect(latest).toBe(true);
    expect(document.documentElement.getAttribute('data-sn-nookmas-stage')).toBe('true');

    // Missing exit clears at 400 ms.
    act(() => {
      vi.advanceTimersByTime(STAGE_FALLBACK_MS);
    });
    expect(latest).toBe(false);
    expect(document.documentElement.hasAttribute('data-sn-nookmas-stage')).toBe(false);
    expect(document.documentElement.getAttribute('data-blur')).toBe('on');

    // Stage down then up within 400 ms cancels fallback so shown stays true past 400 ms.
    act(() => {
      root.render(<Harness stage={true} homeMounted={true} onShown={onShown} />);
    });
    act(() => {
      root.render(<Harness stage={false} homeMounted={false} animateExit={false} onShown={onShown} />);
    });
    act(() => {
      vi.advanceTimersByTime(200);
      root.render(<Harness stage={true} homeMounted={true} animateExit={false} onShown={onShown} />);
    });
    act(() => {
      vi.advanceTimersByTime(STAGE_FALLBACK_MS);
    });
    expect(latest).toBe(true);

    // Client failure drops flat while stage remains shown.
    act(() => {
      reportNookFailure('test failure');
    });
    expect(document.documentElement.getAttribute('data-blur')).toBe('on');

    // Unmount clears attribute & flat.
    act(() => {
      root.unmount();
    });
    expect(document.documentElement.hasAttribute('data-sn-nookmas-stage')).toBe(false);
    expect(document.documentElement.getAttribute('data-blur')).toBe('on');
    root = createRoot(host);
  });

  it('source pin: App wires onExitComplete and passes latched shown to stage-bound NookCanvases', () => {
    const appSrc = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8');
    expect(appSrc).toContain('useNookStageShown(');
    expect(appSrc).toContain('onExitComplete={onHomeExitComplete}');
    expect(appSrc).toContain('<NookCanvas mode="theme" stageShown={nookStageShown}');
  });
});
