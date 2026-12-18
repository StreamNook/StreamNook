// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  motion: {
    div: ({ children, className, ...rest }: { children?: ReactNode; className?: string } & Record<string, unknown>) => (
      <div className={className} data-legendary-strip={rest['data-legendary-strip'] as string}>
        {children}
      </div>
    ),
  },
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));

import { invoke } from '@tauri-apps/api/core';
import { t } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { useLegendaryStore } from '../../stores/legendaryStore';
import type { LegendaryStatus } from '../../services/legendaryChests';
import { LegendaryStrip } from './LegendaryStrip';

const STATUS: LegendaryStatus = {
  eligible: true,
  owns: true,
  chests: { free: 0, paid: 2, ftue: 0 },
  unacked: true,
  results_waiting: false,
  opening: false,
  can_show_entry: true,
  entry_label: 'Emote Collection, 8 of 20 · 2 Emote Chests',
};

const setNotice = (on: boolean) => {
  const prev = useAppStore.getState().settings;
  useAppStore.setState({
    settings: { ...prev, live_notifications: { ...(prev.live_notifications ?? {}), notice_legendary_chests: on } },
  } as Partial<ReturnType<typeof useAppStore.getState>>);
};

describe('LegendaryStrip', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onOpen = vi.fn();
  const q = (sel: string) => container.querySelector(sel);
  const render = async () => {
    await act(async () => {
      root.render(<LegendaryStrip onOpen={onOpen} />);
    });
  };

  beforeEach(() => {
    vi.mocked(invoke).mockClear();
    onOpen.mockClear();
    setNotice(true);
    useLegendaryStore.setState({ status: STATUS });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useLegendaryStore.setState({ status: null });
  });

  it('shows the chests line while chests are unacked, with Open and a dismiss that acks them', async () => {
    await render();
    expect(q('[data-legendary-strip]')?.getAttribute('data-legendary-strip')).toBe('chests');
    expect(container.textContent).toContain(t('legendary-notice-chests', { count: 2 }));
    act(() => (q('[data-legendary-strip-open]') as HTMLButtonElement).click());
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(vi.mocked(invoke)).not.toHaveBeenCalled();
    act(() => (q('[data-legendary-strip-dismiss]') as HTMLButtonElement).click());
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('legendary_ack', { kind: 'chests' });
  });

  it('puts held results in place of the chests line, and its dismiss acks the results', async () => {
    useLegendaryStore.setState({ status: { ...STATUS, results_waiting: true } });
    await render();
    expect(q('[data-legendary-strip]')?.getAttribute('data-legendary-strip')).toBe('results');
    expect(container.textContent).toContain(t('legendary-entry-results'));
    act(() => (q('[data-legendary-strip-dismiss]') as HTMLButtonElement).click());
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('legendary_ack', { kind: 'results' });
  });

  it('stays away with the small notice switched off, with nothing new, and before the status loads', async () => {
    setNotice(false);
    await render();
    expect(q('[data-legendary-strip]')).toBeNull();
    setNotice(true);
    useLegendaryStore.setState({ status: { ...STATUS, unacked: false } });
    await render();
    expect(q('[data-legendary-strip]')).toBeNull();
    useLegendaryStore.setState({ status: null });
    await render();
    expect(q('[data-legendary-strip]')).toBeNull();
  });

  it('wraps longer localized chest copy up to two lines instead of single-line truncating', async () => {
    await render();
    const text = q('[data-legendary-strip] span');
    expect(text?.className).toContain('line-clamp-2');
    expect(text?.className).not.toContain('truncate');
  });
});
