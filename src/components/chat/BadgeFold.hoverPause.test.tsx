// @vitest-environment happy-dom
// Run with: npm test
//
// SN-299: an open badge strip holds a hover-paused chat list still. The chip
// tells the list's root when it opens, and when it closes or goes.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../../utils/platform', () => ({
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import { BadgeFoldChip } from './BadgeFold';
import { CHAT_HOLD_EVENT, HOVER_PAUSE_ROOT_ATTR, type ChatHoldDetail } from '../../utils/hoverPause';

let host: HTMLElement;
let root: Root;
let seen: Array<Pick<ChatHoldDetail, 'token' | 'on'>>;

beforeEach(() => {
  // The open strip rides its row each frame; these cases need no frames.
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  host = document.createElement('div');
  host.setAttribute(HOVER_PAUSE_ROOT_ATTR, '');
  seen = [];
  host.addEventListener(CHAT_HOLD_EVENT, (e) => {
    const d = (e as CustomEvent<ChatHoldDetail>).detail;
    seen.push({ token: d.token, on: d.on });
  });
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const show = (on: boolean) =>
  act(() =>
    root.render(
      on ? (
        <BadgeFoldChip count={3} peeks={[]}>
          {() => <span>badges</span>}
        </BadgeFoldChip>
      ) : (
        <span />
      ),
    ),
  );
const chip = () => host.querySelector('button.sn-badge-fold-chip') as HTMLButtonElement;

describe('an open badge strip holds the chat list', () => {
  // Fails without the chip's hold: chat thaws under an open strip.
  it('tells the list when it opens and when it closes', () => {
    show(true);
    act(() => chip().click());
    expect(seen).toEqual([{ token: 'fold', on: true }]);
    act(() => chip().click());
    expect(seen).toEqual([
      { token: 'fold', on: true },
      { token: 'fold', on: false },
    ]);
  });

  // Fails if a chip trimmed while open leaves chat frozen.
  it('lets go when it goes while open', () => {
    show(true);
    act(() => chip().click());
    show(false);
    expect(seen).toEqual([
      { token: 'fold', on: true },
      { token: 'fold', on: false },
    ]);
  });

  // Fails if a strip outside a hover-paused list (a phone row, a list with hover pause off) sends anything.
  it('sends nothing outside a hover-paused list', () => {
    host.removeAttribute(HOVER_PAUSE_ROOT_ATTR);
    show(true);
    act(() => chip().click());
    act(() => chip().click());
    expect(seen).toEqual([]);
  });
});
