// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useFirstScreen, useNewestFirst } from './useFirstScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const items = Array.from({ length: 100 }, (_, i) => i);
let drawn: string[] = [];
let host: HTMLDivElement;
let root: Root;

function Lists({ view, now }: { view: string; now?: boolean }) {
  const first = useFirstScreen(items, 10, view, now);
  const newest = useNewestFirst(items, 10, view, now);
  drawn.push(`${first.length}:${first[0]} ${newest.length}:${newest[0]}`);
  return null;
}

beforeEach(() => {
  drawn = [];
  host = document.createElement('div');
  root = createRoot(host);
});
afterEach(() => act(() => root.unmount()));

describe('long lists', () => {
  it('open on a screenful, then hold everything', async () => {
    await act(async () => root.render(<Lists view="a" />));
    expect(drawn[0]).toBe('10:0 10:90');
    expect(drawn.at(-1)).toBe('100:0 100:0');
  });

  it('start over on a screenful when the view changes, and not when it only redraws', async () => {
    await act(async () => root.render(<Lists view="a" />));
    drawn = [];
    await act(async () => root.render(<Lists view="a" />));
    expect(new Set(drawn)).toEqual(new Set(['100:0 100:0']));
    drawn = [];
    await act(async () => root.render(<Lists view="b" />));
    expect(drawn[0]).toBe('10:0 10:90');
    expect(drawn.at(-1)).toBe('100:0 100:0');
  });

  it('draw everything at once when asked, so a saved scroll spot exists', async () => {
    await act(async () => root.render(<Lists view="a" now />));
    expect(new Set(drawn)).toEqual(new Set(['100:0 100:0']));
  });
});
