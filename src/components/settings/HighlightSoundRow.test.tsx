// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => (cmd === 'get_default_settings' ? {} : null)),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
  emitTo: vi.fn(async () => {}),
}));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  WebviewWindow: class {},
  getCurrentWebviewWindow: () => ({ label: 'main', listen: vi.fn() }),
}));
vi.mock('../../utils/platform', async (original) => ({
  ...(await original<typeof import('../../utils/platform')>()),
  IS_MOBILE: false,
}));

const playSoundMock = vi.hoisted(() => vi.fn());
vi.mock('../../utils/notificationSound', async (original) => ({
  ...(await original<typeof import('../../utils/notificationSound')>()),
  playSound: playSoundMock,
}));

import { HighlightSoundRow } from './HighlightSoundRow';
import { SoundVolume } from './SoundControls';
import { useAppStore } from '../../stores/AppStore';
import type { Settings } from '../../types';

let host: HTMLElement;
let root: Root;

const setRangeValue = (input: HTMLInputElement, value: number) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

const dispatchPointer = (el: HTMLElement, type: 'pointerup' | 'pointercancel') =>
  act(() => {
    el.dispatchEvent(new Event(type, { bubbles: true }));
  });

const dispatchNativeChange = (input: HTMLInputElement) =>
  act(() => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

const dispatchKeyDown = (el: HTMLElement, key: string) =>
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });

const dispatchKeyUp = (el: HTMLElement, key: string) =>
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
  });

beforeEach(() => {
  playSoundMock.mockReset();
  act(() =>
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_highlights: {
          phrases: [],
          custom_sounds: [{ id: 'file:bell', name: 'Desk Bell', path: 'C:/sounds/bell.wav' }],
        },
      } as Settings,
    })),
  );
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const getSlider = () => host.querySelector('input[type="range"]') as HTMLInputElement | null;
const getPreviewButton = () =>
  Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('Preview')) ?? null;

describe('HighlightSoundRow', () => {
  it('renders None + options, hides controls when unset, and shows Preview, Cooldown, and Volume when set', () => {
    const onSoundChange = vi.fn();
    const onVolumeCommit = vi.fn();
    const onCooldownSave = vi.fn(async () => '3');

    act(() =>
      root.render(
        <HighlightSoundRow
          soundId={null}
          soundVolume={undefined}
          cooldownSeconds={3}
          onSoundChange={onSoundChange}
          onVolumeCommit={onVolumeCommit}
          onCooldownSave={onCooldownSave}
          labelPrefix="Phrase highlight"
        />,
      ),
    );

    const trigger = host.querySelector('button[aria-haspopup="listbox"]') as HTMLButtonElement;
    expect(trigger.closest('label')).toBeNull();
    expect(trigger.textContent).toContain('None');
    expect(getPreviewButton()).toBeNull();
    expect(getSlider()).toBeNull();
    expect(host.textContent).not.toContain('Cooldown');
    expect(host.textContent).not.toContain('Volume');

    act(() => trigger.click());
    const options = Array.from(document.body.querySelectorAll('[role="option"]')).map((o) => o.textContent);
    expect(options).toContain('None');
    expect(options).toContain('Subtle Boop');
    expect(options).toContain('Desk Bell');

    act(() =>
      root.render(
        <HighlightSoundRow
          soundId=""
          soundVolume={undefined}
          cooldownSeconds={3}
          onSoundChange={onSoundChange}
          onVolumeCommit={onVolumeCommit}
          onCooldownSave={onCooldownSave}
          labelPrefix="Phrase highlight"
        />,
      ),
    );
    expect(getSlider()).toBeNull();

    act(() =>
      root.render(
        <HighlightSoundRow
          soundId="boop"
          soundVolume={undefined}
          cooldownSeconds={5}
          onSoundChange={onSoundChange}
          onVolumeCommit={onVolumeCommit}
          onCooldownSave={onCooldownSave}
          labelPrefix="User highlight"
        />,
      ),
    );

    expect(getPreviewButton()).not.toBeNull();
    expect(host.textContent).toContain('Cooldown');
    expect(host.textContent).toContain('Volume');
    expect(getSlider()?.getAttribute('aria-label')).toBe('User highlight sound volume');
    expect(getSlider()?.value).toBe('100');
    expect(host.textContent).toContain('100%');
  });

  it('previews built-in and custom sounds at liveVolume and disables Preview at 0%', () => {
    const onSoundChange = vi.fn();
    const onVolumeCommit = vi.fn();
    const onCooldownSave = vi.fn(async () => '3');

    act(() =>
      root.render(
        <HighlightSoundRow
          soundId="boop"
          soundVolume={125}
          cooldownSeconds={3}
          onSoundChange={onSoundChange}
          onVolumeCommit={onVolumeCommit}
          onCooldownSave={onCooldownSave}
          labelPrefix="Phrase highlight"
        />,
      ),
    );

    const preview = getPreviewButton()!;
    expect(preview.disabled).toBe(false);
    act(() => preview.click());
    expect(playSoundMock).toHaveBeenCalledWith('boop', 125);

    playSoundMock.mockClear();
    act(() =>
      root.render(
        <HighlightSoundRow
          soundId="file:bell"
          soundVolume={140}
          cooldownSeconds={3}
          onSoundChange={onSoundChange}
          onVolumeCommit={onVolumeCommit}
          onCooldownSave={onCooldownSave}
          labelPrefix="Badge highlight"
        />,
      ),
    );
    act(() => getPreviewButton()!.click());
    expect(playSoundMock).toHaveBeenCalledWith('file:bell', 140);

    playSoundMock.mockClear();
    act(() =>
      root.render(
        <HighlightSoundRow
          soundId="boop"
          soundVolume={0}
          cooldownSeconds={3}
          onSoundChange={onSoundChange}
          onVolumeCommit={onVolumeCommit}
          onCooldownSave={onCooldownSave}
          labelPrefix="Phrase highlight"
        />,
      ),
    );

    const mutedPreview = getPreviewButton()!;
    expect(mutedPreview.disabled).toBe(true);
    expect(mutedPreview.getAttribute('title')).toBeNull();
    expect(mutedPreview.getAttribute('aria-label')).toBe('Muted at 0%');
    expect(host.textContent).toContain('0%');
    act(() => mutedPreview.click());
    expect(playSoundMock).not.toHaveBeenCalled();
  });

  it('updates live during drag, ignores mid-drag prop updates, holds during pending IPC, and reverts on failure', async () => {
    let resolveCommit: (() => void) | null = null;
    let rejectCommit: ((err: Error) => void) | null = null;
    const onVolumeCommit = vi.fn(
      () =>
        new Promise<void>((resolve, reject) => {
          resolveCommit = resolve;
          rejectCommit = reject;
        }),
    );

    const renderRow = (soundVolume: number) =>
      act(() =>
        root.render(
          <HighlightSoundRow
            soundId="boop"
            soundVolume={soundVolume}
            cooldownSeconds={3}
            onSoundChange={vi.fn()}
            onVolumeCommit={onVolumeCommit}
            onCooldownSave={vi.fn(async () => '3')}
            labelPrefix="Phrase highlight"
          />,
        ),
      );

    renderRow(100);
    const slider = getSlider()!;

    setRangeValue(slider, 155);
    expect(host.textContent).toContain('155%');
    expect(onVolumeCommit).not.toHaveBeenCalled();

    renderRow(80);
    expect(host.textContent).toContain('155%');
    expect(slider.value).toBe('155');

    dispatchPointer(slider, 'pointerup');
    expect(onVolumeCommit).toHaveBeenCalledTimes(1);
    expect(onVolumeCommit).toHaveBeenCalledWith(155);
    expect(host.textContent).toContain('155%');

    await act(async () => {
      rejectCommit!(new Error('ipc failed'));
    });
    expect(host.textContent).toContain('80%');
    expect(slider.value).toBe('80');

    setRangeValue(slider, 130);
    dispatchPointer(slider, 'pointerup');
    expect(onVolumeCommit).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain('130%');

    await act(async () => {
      resolveCommit!();
    });
    expect(host.textContent).toContain('80%');
  });

  it('commits strictly once on pointerup + blur/Preview click, and commits on pointercancel, native change, and dirty unmount', () => {
    const onVolumeCommit = vi.fn();

    act(() =>
      root.render(
        <HighlightSoundRow
          soundId="boop"
          soundVolume={100}
          cooldownSeconds={3}
          onSoundChange={vi.fn()}
          onVolumeCommit={onVolumeCommit}
          onCooldownSave={vi.fn(async () => '3')}
          labelPrefix="Phrase highlight"
        />,
      ),
    );

    const slider = getSlider()!;
    setRangeValue(slider, 135);
    dispatchPointer(slider, 'pointerup');
    act(() => slider.dispatchEvent(new FocusEvent('blur', { bubbles: true })));
    act(() => getPreviewButton()!.click());
    expect(onVolumeCommit).toHaveBeenCalledTimes(1);
    expect(onVolumeCommit).toHaveBeenCalledWith(135);

    onVolumeCommit.mockClear();
    playSoundMock.mockClear();
    setRangeValue(slider, 90);
    dispatchPointer(slider, 'pointercancel');
    expect(onVolumeCommit).toHaveBeenCalledTimes(1);
    expect(onVolumeCommit).toHaveBeenCalledWith(90);
    expect(playSoundMock).not.toHaveBeenCalled();

    onVolumeCommit.mockClear();
    playSoundMock.mockClear();
    setRangeValue(slider, 145);
    dispatchNativeChange(slider);
    expect(onVolumeCommit).toHaveBeenCalledTimes(1);
    expect(onVolumeCommit).toHaveBeenCalledWith(145);
    expect(playSoundMock).toHaveBeenCalledTimes(1);
    expect(playSoundMock).toHaveBeenCalledWith('boop', 145);

    onVolumeCommit.mockClear();
    playSoundMock.mockClear();
    setRangeValue(slider, 60);
    act(() => root.unmount());
    expect(onVolumeCommit).toHaveBeenCalledTimes(1);
    expect(onVolumeCommit).toHaveBeenCalledWith(60);
    expect(playSoundMock).not.toHaveBeenCalled();
    root = createRoot(host);
  });

  it('defers native change while a value key is held and commits + previews once on keyup', () => {
    const onVolumeCommit = vi.fn();

    act(() =>
      root.render(
        <HighlightSoundRow
          soundId="boop"
          soundVolume={100}
          cooldownSeconds={3}
          onSoundChange={vi.fn()}
          onVolumeCommit={onVolumeCommit}
          onCooldownSave={vi.fn(async () => '3')}
          labelPrefix="Phrase highlight"
        />,
      ),
    );

    const slider = getSlider()!;
    dispatchKeyDown(slider, 'ArrowRight');
    for (const next of [105, 110, 115]) {
      setRangeValue(slider, next);
      dispatchNativeChange(slider);
    }
    expect(onVolumeCommit).not.toHaveBeenCalled();
    expect(playSoundMock).not.toHaveBeenCalled();

    dispatchKeyUp(slider, 'ArrowRight');
    expect(onVolumeCommit).toHaveBeenCalledTimes(1);
    expect(onVolumeCommit).toHaveBeenCalledWith(115);
    expect(playSoundMock).toHaveBeenCalledTimes(1);
    expect(playSoundMock).toHaveBeenCalledWith('boop', 115);
  });

  it('coalesces overlapping commits single-flight and keeps draft volume until the queue drains', async () => {
    const resolvers: Array<() => void> = [];
    const onVolumeCommit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvers.push(resolve);
        }),
    );

    const renderRow = (soundVolume: number) =>
      act(() =>
        root.render(
          <HighlightSoundRow
            soundId="boop"
            soundVolume={soundVolume}
            cooldownSeconds={3}
            onSoundChange={vi.fn()}
            onVolumeCommit={onVolumeCommit}
            onCooldownSave={vi.fn(async () => '3')}
            labelPrefix="Phrase highlight"
          />,
        ),
      );

    renderRow(100);
    const slider = getSlider()!;

    setRangeValue(slider, 120);
    dispatchPointer(slider, 'pointerup');
    setRangeValue(slider, 150);
    dispatchPointer(slider, 'pointerup');
    setRangeValue(slider, 180);
    dispatchPointer(slider, 'pointerup');

    expect(onVolumeCommit).toHaveBeenCalledTimes(1);
    expect(onVolumeCommit).toHaveBeenCalledWith(120);
    expect(host.textContent).toContain('180%');
    expect(slider.value).toBe('180');

    await act(async () => {
      resolvers.shift()!();
    });

    expect(onVolumeCommit).toHaveBeenCalledTimes(2);
    expect(onVolumeCommit).toHaveBeenNthCalledWith(2, 180);
    renderRow(95);
    expect(host.textContent).toContain('180%');
    expect(slider.value).toBe('180');

    await act(async () => {
      resolvers.shift()!();
    });
    expect(host.textContent).toContain('95%');
    expect(slider.value).toBe('95');

    setRangeValue(slider, 140);
    dispatchPointer(slider, 'pointerup');
    setRangeValue(slider, 165);
    await act(async () => {
      resolvers.shift()!();
    });
    expect(host.textContent).toContain('165%');
    expect(slider.value).toBe('165');
  });

  it('commits 0% silently, skips preview on clean 0% pointerup, and exposes aria-valuetext and aria-hidden readout', () => {
    const onVolumeCommit = vi.fn();

    const renderRow = (soundVolume: number) =>
      act(() =>
        root.render(
          <HighlightSoundRow
            soundId="boop"
            soundVolume={soundVolume}
            cooldownSeconds={3}
            onSoundChange={vi.fn()}
            onVolumeCommit={onVolumeCommit}
            onCooldownSave={vi.fn(async () => '3')}
            labelPrefix="Phrase highlight"
          />,
        ),
      );

    renderRow(100);
    const slider = getSlider()!;
    const readout = slider.nextElementSibling as HTMLElement;
    expect(slider.getAttribute('aria-valuetext')).toBe('100%');
    expect(readout.getAttribute('aria-hidden')).toBe('true');

    setRangeValue(slider, 0);
    expect(slider.getAttribute('aria-valuetext')).toBe('0%, muted');
    dispatchPointer(slider, 'pointerup');
    expect(onVolumeCommit).toHaveBeenCalledTimes(1);
    expect(onVolumeCommit).toHaveBeenCalledWith(0);
    expect(playSoundMock).not.toHaveBeenCalled();

    renderRow(0);
    onVolumeCommit.mockClear();
    playSoundMock.mockClear();
    expect(slider.getAttribute('aria-valuetext')).toBe('0%, muted');
    dispatchPointer(slider, 'pointerup');
    expect(onVolumeCommit).not.toHaveBeenCalled();
    expect(playSoundMock).not.toHaveBeenCalled();
  });
});

describe('SoundVolume standalone contract', () => {
  it('plays strictly once on native change + keyUp(ArrowRight) without onCommit and ignores keyUp(Tab)', () => {
    function Harness() {
      const [val, setVal] = useState(100);
      return <SoundVolume value={val} onChange={setVal} sound="boop" label="Mention volume" />;
    }

    act(() => root.render(<Harness />));
    const slider = getSlider()!;

    setRangeValue(slider, 105);
    dispatchNativeChange(slider);
    dispatchKeyUp(slider, 'ArrowRight');
    expect(playSoundMock).toHaveBeenCalledTimes(1);
    expect(playSoundMock).toHaveBeenCalledWith('boop', 105);

    playSoundMock.mockClear();
    dispatchKeyUp(slider, 'Tab');
    expect(playSoundMock).not.toHaveBeenCalled();

    playSoundMock.mockClear();
    dispatchPointer(slider, 'pointerup');
    expect(playSoundMock).toHaveBeenCalledTimes(1);
    expect(playSoundMock).toHaveBeenCalledWith('boop', 105);
  });
});
