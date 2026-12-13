// @vitest-environment happy-dom
// The one button for how chat looks: its menu opens the panel picked, and it says what is on.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, expect, it } from 'vitest';
import ChatViewButton from './ChatViewButton';
import ChatFilterPopover from './ChatFilterPopover';
import { useLocalChatViewStore } from '../../stores/localChatViewStore';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
const button = () => host.querySelector<HTMLButtonElement>('button[aria-label^="Look and filter"]')!;
const row = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((el) => el.textContent?.includes(label));
const panel = () => document.querySelector('[role="dialog"]');
const press = (el: HTMLElement) => act(async () => el.click());

beforeEach(async () => {
  useLocalChatViewStore.setState({ views: {}, savedFilters: {} });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <ChatViewButton
        panels={['profiles', 'filter']}
        channelKey="forsen"
        surfaceId="main-chat"
        panel={(id, control) =>
          id === 'filter' && <ChatFilterPopover channelKey="forsen" surfaceId="main-chat" filterId={null} control={control} />
        }
      />,
    ),
  );
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  useLocalChatViewStore.setState({ views: {}, savedFilters: {} });
});

it('opens the panel picked from its menu, and Escape puts it away', async () => {
  expect(host.querySelectorAll('button')).toHaveLength(1);
  await press(button());
  expect(row('Closet and badges')).toBeUndefined();
  await press(row('Filter')!);
  expect(panel()?.textContent).toContain('Mods only');
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  expect(panel()).toBeNull();
});

it('lights up and says which filter is on', async () => {
  expect(button().className).not.toContain('text-accent-on-surface');
  await act(async () => useLocalChatViewStore.getState().toggleView('forsen', 'mod', 'main-chat'));
  expect(button().className).toContain('text-accent-on-surface');
  await press(button());
  expect(row('Filter')?.textContent).toContain('Mods only');
});
