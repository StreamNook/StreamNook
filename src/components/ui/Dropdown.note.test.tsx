// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Dropdown } from './Dropdown';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'grid', label: 'Grid', note: 'Faint on this theme' },
  { value: 'dots', label: 'Dots' },
];

describe('Dropdown option notes', () => {
  let host: HTMLDivElement;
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

  const render = (value: string, onPreview?: (v: string | null) => void) =>
    act(() => root.render(<Dropdown value={value} options={OPTIONS} onChange={() => {}} onPreview={onPreview} ariaLabel="Style" />));

  const trigger = () => host.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!;
  const open = () => act(() => trigger().click());
  const options = () => [...document.body.querySelectorAll<HTMLElement>('[role="option"]')];

  it('shows no tag on the trigger while the chosen option has no note', () => {
    render('default');
    expect(trigger().textContent).toBe('Default');
  });

  it('puts the note with its info mark on the trigger while its option is chosen', () => {
    render('grid');
    expect(trigger().textContent).toContain('Grid');
    expect(trigger().textContent).toContain('Faint on this theme');
    expect(trigger().querySelector('svg.text-accent')).not.toBeNull();
  });

  it('marks the noted options inside the open list, so hovering tells the truth before picking', () => {
    render('default');
    open();
    const marked = options().filter((o) => o.textContent?.includes('Faint on this theme'));
    expect(marked.map((o) => o.textContent)).toEqual(['GridFaint on this theme']);
  });

  it('previews an option on keyboard focus as it does on hover', () => {
    const previews: Array<string | null> = [];
    render('default', (v) => previews.push(v));
    open();
    previews.length = 0;
    act(() => options()[1].focus());
    expect(previews).toContain('grid');
  });

  it('moves focus through the list with the arrow keys', () => {
    render('default');
    open();
    expect(document.activeElement).toBe(options()[0]);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(document.activeElement).toBe(options()[1]);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    });
    expect(document.activeElement).toBe(options()[2]);
  });
});
