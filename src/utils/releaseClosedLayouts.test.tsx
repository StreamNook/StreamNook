// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { motion, NodeStack } from 'framer-motion';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { releaseClosedLayouts } from './releaseClosedLayouts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const stacks = new Set<NodeStack>();
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  releaseClosedLayouts();
  stacks.clear();
  const add = NodeStack.prototype.add;
  vi.spyOn(NodeStack.prototype, 'add').mockImplementation(function (this: NodeStack, node) {
    stacks.add(this);
    return add.call(this, node);
  });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const draw = (key: string | null) =>
  act(async () => root.render(key ? <motion.div key={key} layoutId="pill" /> : null));

it('lets go of a closed element once nothing has taken its place', async () => {
  vi.useFakeTimers();
  await draw('a');
  const [stack] = [...stacks];
  expect(stack.lead).toBeDefined();

  await draw(null);
  await act(async () => vi.advanceTimersByTime(2000));
  expect(stack.members).toHaveLength(0);
  expect(stack.lead).toBeUndefined();
  expect(stack.prevLead).toBeUndefined();
});

it('still hands its place to the element that replaces it', async () => {
  vi.useFakeTimers();
  await draw('a');
  const [stack] = [...stacks];
  const first = stack.lead;

  await draw('b');
  await act(async () => vi.advanceTimersByTime(2000));
  expect(stack.lead).toBeDefined();
  expect(stack.lead).not.toBe(first);
});
