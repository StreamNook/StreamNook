// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmoteDeckButton } from './EmoteDeckButton';
import { useTooltipStore } from '../../stores/TooltipStore';
import { useAppStore } from '../../stores/AppStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => children ?? null,
  motion: {
    span: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
      <span className={className}>{children}</span>
    ),
  },
}));

vi.mock('../../utils/lowPower', () => ({
  useLowPower: () => false,
  useStillChat: () => false,
}));

const MOMENT = { name: 'KEKW', url: 'https://cdn.example/kekw.webp', id: 'kekw-1' };

function mount(props: Partial<Parameters<typeof EmoteDeckButton>[0]> = {}) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const onClick = vi.fn();
  const onShiftClickMoment = vi.fn();
  const render = (over: Partial<Parameters<typeof EmoteDeckButton>[0]> = {}) =>
    act(async () => {
      root.render(
        <EmoteDeckButton
          open={false}
          face="moment"
          cards={['slash', 'gif']}
          moment={MOMENT}
          smiley="😀"
          label="Emotes, GIFs and commands"
          onClick={onClick}
          onShiftClickMoment={onShiftClickMoment}
          {...props}
          {...over}
        />,
      );
    });
  return {
    host,
    onClick,
    onShiftClickMoment,
    render,
    button: () => host.querySelector('button')!,
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  useTooltipStore.getState().hideTooltip();
  useAppStore.setState((s) => ({
    settings: { ...s.settings, motion_mode: 'full' },
  }));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('EmoteDeckButton Shift+Click trending emote', () => {
  it('routes Shift+Click to onShiftClickMoment, prevents mousedown default, pulses, and enables tooltip with gap 26', async () => {
    const ui = mount();
    try {
      await ui.render();
      const btn = ui.button();
      expect(btn.getAttribute('aria-label')).toBe('Emotes, GIFs and commands');
      expect(btn.getAttribute('aria-description')).toBe('Shift-click to send KEKW');
      expect(btn.className).toContain('select-none');

      const mdShift = new MouseEvent('mousedown', { bubbles: true, cancelable: true, shiftKey: true });
      act(() => {
        btn.dispatchEvent(mdShift);
      });
      expect(mdShift.defaultPrevented).toBe(true);

      const mdPlain = new MouseEvent('mousedown', { bubbles: true, cancelable: true, shiftKey: false });
      act(() => {
        btn.dispatchEvent(mdPlain);
      });
      expect(mdPlain.defaultPrevented).toBe(false);

      act(() => {
        btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }));
      });
      expect(ui.onShiftClickMoment).toHaveBeenCalledTimes(1);
      expect(ui.onShiftClickMoment).toHaveBeenCalledWith(MOMENT);
      expect(ui.onClick).not.toHaveBeenCalled();
      expect(btn.className).toContain('sn-deck--pulse');

      act(() => {
        vi.advanceTimersByTime(180);
      });
      expect(btn.className).not.toContain('sn-deck--pulse');

      act(() => {
        btn.focus();
      });
      const tip = useTooltipStore.getState();
      expect(tip.isVisible).toBe(true);
      expect(tip.content).toBe('Shift-click to send KEKW');
      expect(tip.gap).toBe(26);

      act(() => {
        btn.blur();
      });
      expect(useTooltipStore.getState().isVisible).toBe(false);

      act(() => {
        btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        vi.advanceTimersByTime(250);
      });
      expect(useTooltipStore.getState().isVisible).toBe(true);
      expect(useTooltipStore.getState().gap).toBe(26);
    } finally {
      ui.done();
    }
  });

  it('falls back to onClick on plain click or when open, moment is null, face is slash/gif, or handler is omitted', async () => {
    const ui = mount();
    try {
      await ui.render();
      act(() => {
        ui.button().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: false }));
      });
      expect(ui.onClick).toHaveBeenCalledTimes(1);
      expect(ui.onShiftClickMoment).not.toHaveBeenCalled();

      for (const over of [
        { open: true },
        { moment: null },
        { face: 'slash' as const },
        { face: 'gif' as const },
        { onShiftClickMoment: undefined },
      ]) {
        ui.onClick.mockClear();
        ui.onShiftClickMoment.mockClear();
        await ui.render(over);
        act(() => {
          ui.button().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }));
        });
        expect(ui.onClick).toHaveBeenCalledTimes(1);
        expect(ui.onShiftClickMoment).not.toHaveBeenCalled();
      }
    } finally {
      ui.done();
    }
  });

  it('syncs tooltip gap and content when open flips while visible or during hover delay', async () => {
    const ui = mount();
    try {
      await ui.render({ open: false });
      const btn = ui.button();

      act(() => {
        btn.focus();
      });
      expect(useTooltipStore.getState().isVisible).toBe(true);
      expect(useTooltipStore.getState().content).toBe('Shift-click to send KEKW');
      expect(useTooltipStore.getState().gap).toBe(26);

      await ui.render({ open: true });
      expect(useTooltipStore.getState().isVisible).toBe(true);
      expect(useTooltipStore.getState().content).toBe('Close');
      expect(useTooltipStore.getState().gap).toBeNull();

      await ui.render({ open: false });
      expect(useTooltipStore.getState().isVisible).toBe(true);
      expect(useTooltipStore.getState().content).toBe('Shift-click to send KEKW');
      expect(useTooltipStore.getState().gap).toBe(26);

      act(() => {
        btn.blur();
      });
      expect(useTooltipStore.getState().isVisible).toBe(false);

      act(() => {
        btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        vi.advanceTimersByTime(100);
      });
      await ui.render({ open: true });
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(useTooltipStore.getState().isVisible).toBe(true);
      expect(useTooltipStore.getState().content).toBe('Close');
      expect(useTooltipStore.getState().gap).toBeNull();

      act(() => {
        btn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
      });
      expect(useTooltipStore.getState().isVisible).toBe(false);

      act(() => {
        btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        vi.advanceTimersByTime(100);
      });
      await ui.render({ open: false });
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(useTooltipStore.getState().isVisible).toBe(true);
      expect(useTooltipStore.getState().content).toBe('Shift-click to send KEKW');
      expect(useTooltipStore.getState().gap).toBe(26);
    } finally {
      ui.done();
    }
  });
});
