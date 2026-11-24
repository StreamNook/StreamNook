// @vitest-environment happy-dom
// SN-298: the Add a tag field. Enter picks only from Rust's answer for exactly
// the text on screen, waits for that answer, and says why when there is nothing
// to pick; rows act on mouse down; Escape and Backspace on an empty field close
// it; the dropdown has no positioned wrapper of its own (the owner's slot is
// its containing block).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));

import { invoke } from '@tauri-apps/api/core';
import { ENTER_HINT } from '../../utils/streamTags';
import { StreamTagSearchBox } from './StreamTagSearchBox';

const onPick = vi.fn();
const onClose = vi.fn();
const onHint = vi.fn();
let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(invoke).mockReset();
  onPick.mockReset();
  onClose.mockReset();
  onHint.mockReset();
  host = document.createElement('div');
  host.className = 'relative';
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const mount = () => act(() => root.render(<StreamTagSearchBox onPick={onPick} onClose={onClose} onHint={onHint} />));
const input = () => host.querySelector('input') as HTMLInputElement;
const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const type = (value: string) =>
  act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input(), value);
    input().dispatchEvent(new Event('input', { bubbles: true }));
  });
const key = (k: string) =>
  act(async () => {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  });
const answer = (labels: string[], offer: string | null = null) =>
  vi.mocked(invoke).mockResolvedValue({ labels, offer_typed: offer, retry_after_ms: null });
const rowNamed = (text: string) => Array.from(host.querySelectorAll('[data-tag-dropdown] button')).find((b) => b.textContent === text);

describe('StreamTagSearchBox', () => {
  it('says the text can never be a tag at once, with no answer needed', async () => {
    // Fails without ENTER_HINT: an over-long Enter did nothing and said nothing.
    answer([]);
    await mount();
    await type('x'.repeat(26));
    await key('Enter');
    expect(onHint).toHaveBeenCalledWith(ENTER_HINT.invalid);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('says Twitch could not be reached when the read failed', async () => {
    vi.mocked(invoke).mockRejectedValue(new Error('ipc'));
    await mount();
    await type('spee');
    await wait(250);
    await key('Enter');
    expect(onHint).toHaveBeenCalledWith(ENTER_HINT.failed);
  });

  it('says why when Rust answered nothing to pick', async () => {
    answer([]);
    await mount();
    await type('x!');
    await wait(250);
    await key('Enter');
    expect(onHint).toHaveBeenCalledWith(ENTER_HINT.invalid);
  });

  it('picks the first label of the answer for this exact text', async () => {
    answer(['Speedrun', 'Speedrunner']);
    await mount();
    await type('spee');
    await wait(250);
    await key('Enter');
    expect(onPick).toHaveBeenCalledWith('Speedrun');
  });

  it('waits for the answer when Enter comes first, then picks from it', async () => {
    // Fails without the wait: Enter before the answer picked nothing, or picked older text's label.
    answer(['Speedrun']);
    await mount();
    await type('spee');
    await key('Enter');
    expect(onPick).not.toHaveBeenCalled();
    await wait(250);
    expect(onPick).toHaveBeenCalledWith('Speedrun');
    expect(onHint).not.toHaveBeenCalled();
  });

  it('rows act on mouse down without taking focus from the field', async () => {
    // Fails with onClick rows: the field's blur closes the box before the click lands.
    answer(['Speedrun'], 'spee');
    await mount();
    await type('spee');
    await wait(250);
    const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    await act(async () => {
      rowNamed('Speedrun')!.dispatchEvent(ev);
    });
    expect(ev.defaultPrevented).toBe(true);
    expect(onPick).toHaveBeenCalledWith('Speedrun');
    await act(async () => {
      rowNamed('Show streams tagged "spee"')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    });
    expect(onPick).toHaveBeenLastCalledWith('spee');
  });

  it('Escape closes and asks for focus back; Backspace closes only on an empty field', async () => {
    answer([]);
    await mount();
    await key('Escape');
    expect(onClose).toHaveBeenLastCalledWith(true);
    await type('a');
    await key('Backspace');
    expect(onClose).toHaveBeenCalledTimes(1);
    await type('');
    await key('Backspace');
    expect(onClose).toHaveBeenLastCalledWith(false);
  });

  it('places its dropdown against the owner, with no positioned wrapper of its own', async () => {
    // Fails with the dropdown inside the field's own relative wrapper: it would sit over the field, not under the slot.
    answer(['Speedrun']);
    await mount();
    await type('spee');
    await wait(250);
    const dropdown = host.querySelector('[data-tag-dropdown]') as HTMLElement;
    expect(dropdown.parentElement).toBe(host);
    expect(dropdown.className).toContain('absolute');
    expect(dropdown.className).toContain('top-full');
  });
});
