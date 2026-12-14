// @vitest-environment happy-dom
// One row at the top of chat: a lead card with the others as icons at its end.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));

import { invoke } from '@tauri-apps/api/core';
import { StackMarks, marksStyle } from './StackMarks';
import {
  fallbackLayout,
  iconNote,
  marksOf,
  marksWidth,
  useChatTopStack,
  type StackKind,
  type StackRequest,
  type StackSlot,
} from './chatTopStack';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const slot = (kind: StackKind, form: StackSlot['form'], open = false): StackSlot => ({ kind, form, open, height: form === 'side' ? 0 : 36 });

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  };
  vi.mocked(invoke).mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('the icons of the lead card', () => {
  it('are the cards Rust put beside it, in its order, and a press opens that card', () => {
    const toggle = vi.fn();
    const marks = marksOf([slot('hype', 'strip'), slot('poll', 'side'), slot('channel_pin', 'side')], { poll: { text: 'Next game?', live: true } }, toggle);
    expect(marks.map((m) => m.kind)).toEqual(['poll', 'channel_pin']);
    act(() => root.render(<StackMarks marks={marks} />));
    const poll = host.querySelector<HTMLButtonElement>('[data-stack-mark="poll"]')!;
    expect(poll.getAttribute('aria-label')).toBe('Poll: Next game?');
    expect(poll.hasAttribute('data-live')).toBe(true);
    act(() => poll.click());
    expect(toggle).toHaveBeenCalledWith('poll');
  });

  it('a hype train that gave up its place comes back when its icon is pressed', () => {
    const toggle = vi.fn();
    const [train] = marksOf([slot('poll', 'open', true), slot('hype', 'side')], {}, toggle);
    train.onPress();
    expect(toggle).toHaveBeenCalledWith('poll');
  });

  it('keep their order and their place when a card opens, and its icon folds it', () => {
    const closed = marksOf([slot('hype', 'strip'), slot('channel_pin', 'side'), slot('prediction', 'side')], {}, vi.fn());
    const toggle = vi.fn();
    const open = marksOf([slot('hype', 'strip'), slot('channel_pin', 'open', true), slot('prediction', 'side')], {}, toggle);
    expect(open.map((m) => m.kind)).toEqual(closed.map((m) => m.kind));
    expect(open.map((m) => m.active)).toEqual([false, true]);
    open[1].onPress();
    expect(toggle).toHaveBeenCalledWith('channel_pin');
    expect(marksOf([slot('poll', 'strip'), slot('channel_pin', 'open', true)], {}, vi.fn(), false)).toEqual([]);
  });

  it('take room only when there are some', () => {
    expect(marksStyle([])).toEqual({});
    expect(marksStyle(undefined)).toEqual({});
    expect(marksWidth(0)).toBe(0);
    expect(marksWidth(2)).toBeGreaterThan(48);
    act(() => root.render(<StackMarks marks={[]} />));
    expect(host.innerHTML).toBe('');
  });

  it('say what a vote is about and where it stands', () => {
    expect(iconNote('Who wins?', 'Closed')).toBe('Who wins? \u00b7 Closed');
    expect(iconNote('Who wins?', null)).toBe('Who wins?');
  });
});

describe('without an answer from Rust', () => {
  it('one card leads, the opened one shows and the rest are icons', () => {
    const l = fallbackLayout(['hype', 'prediction', 'channel_pin', 'mention_pins'], 'channel_pin', true);
    expect(l.slots.map((s) => [s.kind, s.form])).toEqual([
      ['hype', 'strip'],
      ['prediction', 'side'],
      ['channel_pin', 'open'],
      ['mention_pins', 'floor'],
    ]);
    expect(fallbackLayout(['hype', 'prediction'], null).slots.map((s) => s.form)).toEqual(['strip', 'strip']);
  });
});

describe('the hook', () => {
  let latest: ReturnType<typeof useChatTopStack>;
  const col = document.createElement('div');
  function Host({ phone }: { phone?: boolean }) {
    const stack = useChatTopStack(col, { phone });
    React.useLayoutEffect(() => {
      latest = stack;
    });
    const { hype, poll } = stack.control;
    React.useEffect(() => hype.onPresence('h'), [hype.onPresence]);
    React.useEffect(() => poll.onPresence('p'), [poll.onPresence]);
    React.useEffect(() => poll.onNote?.({ text: 'Next game?' }), [poll.onNote]);
    return null;
  }
  const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))));
  const asked = () => vi.mocked(invoke).mock.calls.filter(([command]) => command === 'chat_top_stack');
  const sent = () => (asked().at(-1)![1] as { request: StackRequest }).request;

  it('asks for one row on the desktop and gives the icons to the lead alone', async () => {
    vi.mocked(invoke).mockResolvedValue({
      slots: [slot('hype', 'strip'), slot('poll', 'side')],
      max_height: 400,
      height: 36,
      room_key: 'room',
    });
    act(() => root.render(<Host />));
    await settle();
    expect(sent().row).toBe(true);
    expect(latest.control.hype.marks?.map((m) => [m.kind, m.note?.text])).toEqual([['poll', 'Next game?']]);
    expect(latest.control.poll.marks).toEqual([]);
    act(() => latest.control.hype.marks![0].onPress());
    await settle();
    expect(sent().opened).toBe('poll');
  });

  it('leaves the phones their strips', async () => {
    vi.mocked(invoke).mockResolvedValue({ slots: [], max_height: 0, height: 0, room_key: '' });
    act(() => root.render(<Host phone />));
    await settle();
    expect('row' in sent()).toBe(false);
  });
});
