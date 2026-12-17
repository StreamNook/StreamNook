// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { useAppStore } from '../../stores/AppStore';
import { setLowPowerSource } from '../../utils/lowPower';
import { composerVerticalPadding, resolveSendVisualState } from './composerParts';
import { ComposerSendButton, type ComposerSendButtonProps } from './ComposerSendButton';

describe('composerVerticalPadding', () => {
  it('optically centers single-line text at default, smaller, and larger chat font sizes', () => {
    expect(composerVerticalPadding(14, true, false)).toEqual({
      paddingTop: '8px',
      paddingBottom: '6px',
      minHeight: '34px',
    });
    expect(composerVerticalPadding(14, false, false)).toEqual({
      paddingTop: '9px',
      paddingBottom: '7px',
      minHeight: '36px',
    });
    expect(composerVerticalPadding(12, true, false)).toEqual({
      paddingTop: '9.5px',
      paddingBottom: '7.5px',
      minHeight: '34px',
    });
    expect(composerVerticalPadding(14, true, true)).toEqual({
      paddingTop: '8px',
      paddingBottom: '4px',
      minHeight: '34px',
    });
  });
});

describe('resolveSendVisualState', () => {
  it('resolves priority cleanly across restricted, slow, idle, streak, cheer, command, reply, and ready', () => {
    expect(resolveSendVisualState({ disabled: true, ready: true, restricted: true, slowRemaining: 5 })).toBe('idle');
    expect(resolveSendVisualState({ disabled: true, ready: false, locked: true })).toBe('locked');
    expect(resolveSendVisualState({ disabled: true, ready: true, slowRemaining: 10 })).toBe('slow');
    expect(resolveSendVisualState({ disabled: true, ready: false })).toBe('idle');
    expect(resolveSendVisualState({ disabled: false, ready: true, watchStreak: true })).toBe('streak');
    expect(resolveSendVisualState({ disabled: false, ready: true, resub: true })).toBe('streak');
    expect(resolveSendVisualState({ disabled: false, ready: true, cheerActive: true })).toBe('cheer');
    expect(resolveSendVisualState({ disabled: false, ready: true, commandValid: true })).toBe('command');
    expect(resolveSendVisualState({ disabled: false, ready: true, replyTint: '#ff7ad9' })).toBe('reply');
    expect(resolveSendVisualState({ disabled: false, ready: true })).toBe('ready');
  });
});

describe('ComposerSendButton', () => {
  let container: HTMLDivElement;
  let root: Root;

  const renderBtn = async (props: Partial<ComposerSendButtonProps> = {}) => {
    await act(async () => {
      root.render(<ComposerSendButton disabled={false} ready {...props} />);
    });
  };

  beforeEach(() => {
    useAppStore.setState((s) => ({ settings: { ...s.settings, motion_mode: 'full' } }));
    setLowPowerSource('battery', { quiet: false, still: false, flat: false });
    setLowPowerSource('performance', { quiet: false, still: false, flat: false });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    useAppStore.setState((s) => ({ settings: { ...s.settings, motion_mode: 'full' } }));
    setLowPowerSource('battery', { quiet: false, still: false, flat: false });
    setLowPowerSource('performance', { quiet: false, still: false, flat: false });
  });

  it('keeps an outline plane when idle or restricted and switches to a filled plane when ready', async () => {
    await renderBtn({ disabled: true, ready: false });
    const btn = container.querySelector('button')!;
    expect(btn.getAttribute('data-send-state')).toBe('idle');
    expect(btn.querySelector('svg path[stroke="currentColor"]')).not.toBeNull();

    await renderBtn({ disabled: true, ready: true, restricted: true });
    expect(btn.getAttribute('data-send-state')).toBe('idle');
    expect(btn.hasAttribute('data-chat-restricted')).toBe(true);
    expect(btn.querySelector('svg path[stroke="currentColor"]')).not.toBeNull();

    await renderBtn({ disabled: true, ready: false, locked: true });
    expect(btn.getAttribute('data-send-state')).toBe('locked');
    expect(btn.querySelector('.sn-send-lock')).not.toBeNull();
    expect(btn.querySelector('svg path[stroke="currentColor"]')).not.toBeNull();

    await renderBtn({ disabled: false, ready: true });
    expect(btn.getAttribute('data-send-state')).toBe('ready');
    expect(btn.querySelector('svg path[stroke="currentColor"]')).toBeNull();
  });

  it('applies reply tint, command, cheer gem, and slow-mode draining progress ring', async () => {
    await renderBtn({ disabled: false, ready: true, replyTint: '#7fe7ff' });
    const btn = container.querySelector('button')!;
    expect(btn.getAttribute('data-send-state')).toBe('reply');
    expect(btn.style.getPropertyValue('--sn-send-tint')).toBe('#7fe7ff');

    await renderBtn({ disabled: false, ready: true, commandValid: true });
    expect(btn.getAttribute('data-send-state')).toBe('command');

    await renderBtn({ disabled: false, ready: true, cheerIconUrl: 'https://example.test/cheer.png' });
    expect(btn.getAttribute('data-send-state')).toBe('cheer');
    expect(btn.querySelector('img')?.getAttribute('src')).toBe('https://example.test/cheer.png');

    await renderBtn({ disabled: true, ready: true, slowRemaining: 15, slowTotal: 30, slowCountLabel: '15s' });
    expect(btn.getAttribute('data-send-state')).toBe('slow');
    expect(btn.querySelector('.sn-send-count')?.textContent).toBe('15');
    expect(btn.querySelector('.sn-send-ring-arc')?.getAttribute('stroke-dasharray')).toBe('50 100');
  });

  it('fires a finite launch micro-impulse only at full motion and clears it after 260 ms', async () => {
    vi.useFakeTimers();
    await renderBtn({ launchTick: 0 });
    const btn = container.querySelector('button')!;
    expect(btn.getAttribute('data-send-launch')).toBeNull();

    await renderBtn({ launchTick: 1 });
    expect(btn.getAttribute('data-send-launch')).toBe('true');

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(btn.getAttribute('data-send-launch')).toBeNull();

    useAppStore.setState((s) => ({ settings: { ...s.settings, motion_mode: 'reduced' } }));
    await renderBtn({ launchTick: 2 });
    expect(btn.getAttribute('data-send-launch')).toBeNull();
  });
});
