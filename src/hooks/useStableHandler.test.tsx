// @vitest-environment happy-dom
import { act, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { useStableHandler } from './useStableHandler';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('keeps one identity and runs the newest render, from a child layout effect too', async () => {
  const seen: { read: () => number; value: number }[] = [];
  const Child = ({ n, read }: { n: number; read: () => number }) => {
    useLayoutEffect(() => {
      seen.push({ read, value: read() });
    }, [n, read]);
    return null;
  };
  const Parent = ({ n }: { n: number }) => <Child n={n} read={useStableHandler(() => n)} />;
  const root = createRoot(document.createElement('div'));
  for (const n of [1, 2, 3]) await act(async () => root.render(<Parent n={n} />));
  expect(seen.map((s) => s.value)).toEqual([1, 2, 3]);
  expect(new Set(seen.map((s) => s.read)).size).toBe(1);
  await act(async () => root.unmount());
});
