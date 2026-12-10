// @vitest-environment happy-dom
import { act, createRef, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelBitsFace } from '../../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  motion: {
    span: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => (
      <span
        aria-live={rest['aria-live'] as 'polite' | undefined}
        className={rest.className as string | undefined}
      >
        {children}
      </span>
    ),
  },
}));

vi.mock('../ui/Tooltip', () => ({
  Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => (
    <div>
      <div data-testid="tooltip-content">{content}</div>
      {children}
    </div>
  ),
}));

import { WalletFace, type WalletPoints } from './ChannelWallet';

let host: HTMLDivElement;
let root: Root;

const POINTS: WalletPoints = {
  balance: 12_500,
  name: 'Nuggets',
  iconUrl: null,
  loading: false,
  lastGain: null,
};

const BITS: ChannelBitsFace = {
  enabled: true,
  pick_min: 1,
  balance: 1250,
  gem_url: 'https://example.invalid/gem.png',
  last_gain: { amount: 100, seq: 1, chest: false, reason: null },
};

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

describe('WalletFace hideBitsBalance', () => {
  it('hides bits pill, hover line, and VoiceOver label while keeping channel points visible', async () => {
    const ref = createRef<HTMLButtonElement>();
    await act(async () => {
      root.render(
        <WalletFace
          points={POINTS}
          bits={BITS}
          mode="always"
          gains="all"
          hideBitsBalance={false}
          open={false}
          onToggle={() => {}}
          chest={null}
          buttonRef={ref}
        />,
      );
    });

    expect(host.querySelector('.sn-wallet-bits')).not.toBeNull();
    expect(host.querySelector('button')!.getAttribute('aria-label')).toContain('1,250 bits');
    expect(host.querySelector('[data-testid="tooltip-content"]')!.textContent).toContain('bits');

    await act(async () => {
      root.render(
        <WalletFace
          points={POINTS}
          bits={BITS}
          mode="always"
          gains="all"
          hideBitsBalance
          open={false}
          onToggle={() => {}}
          chest={null}
          buttonRef={ref}
        />,
      );
    });

    expect(host.querySelector('.sn-wallet-bits')).toBeNull();
    expect(host.querySelector('.sn-composer-points-count')!.textContent).toBe('12.5K');
    const aria = host.querySelector('button')!.getAttribute('aria-label')!;
    expect(aria).toContain('12,500 Nuggets');
    expect(aria).not.toContain('bits');
    const tip = host.querySelector('[data-testid="tooltip-content"]')!.textContent!;
    expect(tip).toContain('12,500');
    expect(tip).not.toContain('bits');
  });

  it('falls back to plain Wallet tooltip on bits-only channels when hideBitsBalance is true', async () => {
    const ref = createRef<HTMLButtonElement>();
    await act(async () => {
      root.render(
        <WalletFace
          points={null}
          bits={BITS}
          mode="always"
          gains="all"
          hideBitsBalance
          open={false}
          onToggle={() => {}}
          chest={null}
          buttonRef={ref}
        />,
      );
    });

    expect(host.querySelector('.sn-wallet-bits')).toBeNull();
    expect(host.querySelector('button')!.getAttribute('aria-label')).toBe('Wallet');
    expect(host.querySelector('[data-testid="tooltip-content"]')!.textContent).toBe('Wallet');
  });

  it('suppresses bits gain pops while hidden and never replays stale gains on un-hide', async () => {
    const ref = createRef<HTMLButtonElement>();
    await act(async () => {
      root.render(
        <WalletFace
          points={POINTS}
          bits={BITS}
          mode="always"
          gains="all"
          hideBitsBalance
          open={false}
          onToggle={() => {}}
          chest={null}
          buttonRef={ref}
        />,
      );
    });

    const gainedWhileHidden: ChannelBitsFace = {
      ...BITS,
      balance: 1750,
      last_gain: { amount: 500, seq: 2, chest: false, reason: null },
    };
    await act(async () => {
      root.render(
        <WalletFace
          points={POINTS}
          bits={gainedWhileHidden}
          mode="always"
          gains="all"
          hideBitsBalance
          open={false}
          onToggle={() => {}}
          chest={null}
          buttonRef={ref}
        />,
      );
    });
    expect(host.querySelector('[aria-live="polite"]')).toBeNull();

    await act(async () => {
      root.render(
        <WalletFace
          points={POINTS}
          bits={gainedWhileHidden}
          mode="always"
          gains="all"
          hideBitsBalance={false}
          open={false}
          onToggle={() => {}}
          chest={null}
          buttonRef={ref}
        />,
      );
    });
    expect(host.querySelector('[aria-live="polite"]')).toBeNull();

    const gainedAfterUnhide: ChannelBitsFace = {
      ...gainedWhileHidden,
      balance: 2000,
      last_gain: { amount: 250, seq: 3, chest: false, reason: null },
    };
    await act(async () => {
      root.render(
        <WalletFace
          points={POINTS}
          bits={gainedAfterUnhide}
          mode="always"
          gains="all"
          hideBitsBalance={false}
          open={false}
          onToggle={() => {}}
          chest={null}
          buttonRef={ref}
        />,
      );
    });
    expect(host.querySelector('[aria-live="polite"]')!.textContent).toContain('+250');

    await act(async () => {
      root.render(
        <WalletFace
          points={POINTS}
          bits={gainedAfterUnhide}
          mode="always"
          gains="all"
          hideBitsBalance
          open={false}
          onToggle={() => {}}
          chest={null}
          buttonRef={ref}
        />,
      );
    });
    expect(host.querySelector('[aria-live="polite"]')).toBeNull();
  });
});
