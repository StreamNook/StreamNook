// @vitest-environment happy-dom
// Run with: npm test
//
// SN-299: "Chat Paused (N new)" counts the rows a hover pause drew below the
// reader before a scroll ended it, and counts as before without them.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../stores/chatConnectionStore', async () => {
  const { create } = await import('zustand');
  return {
    useChatConnectionStore: create<{ channels: Map<string, { liveMessageCount: number }> }>(() => ({ channels: new Map() })),
  };
});

import { usePausedNewCount } from './usePausedNewCount';
import { useChatConnectionStore } from '../stores/chatConnectionStore';

function Probe({ paused, carried }: { paused: boolean; carried?: number }) {
  return <span>{usePausedNewCount('chan', paused, carried)}</span>;
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const live = (n: number) =>
  act(() => useChatConnectionStore.setState({ channels: new Map([['chan', { liveMessageCount: n }]]) } as never));
const show = (p: { paused: boolean; carried?: number }) => act(() => root.render(<Probe {...p} />));

describe('the paused count', () => {
  // Fails without `carried`: "Chat Paused" reads no count after a wheel-up during a freeze, though 5 rows came.
  it('counts the rows a hover pause carried as new from the pause on', () => {
    live(100);
    show({ paused: true, carried: 5 });
    expect(host.textContent).toBe('5');
    live(103);
    expect(host.textContent).toBe('8');
    show({ paused: false, carried: 5 });
    expect(host.textContent).toBe('0');
  });

  // Fails if the default changes today's count.
  it('counts from the pause edge without a carry, as before', () => {
    live(100);
    show({ paused: true });
    expect(host.textContent).toBe('0');
    live(104);
    expect(host.textContent).toBe('4');
  });
});
