// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn(async (..._args: unknown[]): Promise<unknown> => null) }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: invokeMock,
}));

import ChatHeaderArrange from './ChatHeaderArrange';
import { DEFAULT_CHAT_HEADER, chatHeaderRows } from './chatHeaderLayout';
import { useAppStore } from '../../stores/AppStore';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settings = useAppStore.getState().settings;
let host: HTMLDivElement;
let root: Root;
const rows = () => [...document.querySelectorAll('[data-chat-header-row]')].map((el) => el.getAttribute('data-chat-header-row'));
const shown = () =>
  [...document.querySelectorAll('[data-chat-header-row][data-on="true"]')].map((el) => el.getAttribute('data-chat-header-row'));
const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === label || b.textContent === label);
const press = (label: string) => act(async () => button(label)!.click());
const saved = () => invokeMock.mock.calls.filter(([command]) => command === 'set_settings_fields').at(-1)?.[1];
const render = () =>
  act(async () =>
    root.render(<ChatHeaderArrange anchor={null} absences={{ popout: 'Shows on the chat beside the stream' }} onClose={() => {}} />),
  );

beforeEach(async () => {
  invokeMock.mockClear();
  useAppStore.setState({ settings: { ...settings, chat_header: undefined } });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await render();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useAppStore.setState({ settings });
});

it('a switch shows or hides a thing at once, and its row stays where it is', async () => {
  const before = chatHeaderRows(DEFAULT_CHAT_HEADER);
  expect(rows()).toEqual(before);
  expect(shown()).toEqual([...DEFAULT_CHAT_HEADER]);
  await press('Search');
  expect(shown()).toEqual([...DEFAULT_CHAT_HEADER, 'search']);
  await press('Look and filter');
  expect(rows()).toEqual(before);
  expect(saved()).toEqual({ changes: { chat_header: ['platforms', 'viewers', 'pinned', 'search', 'menu'] } });
  await press('Look and filter');
  expect(shown()).toEqual([...DEFAULT_CHAT_HEADER, 'search']);
});

it('only a thing on the bar has a handle to move it', async () => {
  expect(button('Move Viewers')).toBeDefined();
  expect(button('Move Search')).toBeUndefined();
  await press('Search');
  expect(button('Move Search')).toBeDefined();
});

it('says why a thing that is on does not show in this chat', async () => {
  const about = () => document.querySelector('[data-chat-header-row="popout"]')!.textContent;
  expect(about()).toContain('Open this chat in its own window');
  await press('Pop out');
  expect(about()).toContain('Shows on the chat beside the stream');
});

it('hides the bar and brings it back as it was', async () => {
  await press('Search');
  await press('Hide the bar');
  expect(rows()).toEqual([]);
  expect(saved()).toEqual({ changes: { chat_header: ['hidden', ...DEFAULT_CHAT_HEADER, 'search'] } });
  await press('Show the bar');
  expect(shown()).toEqual([...DEFAULT_CHAT_HEADER, 'search']);
});

it('resets to the usual bar', async () => {
  await press('Viewers');
  await press('Reset');
  expect(shown()).toEqual([...DEFAULT_CHAT_HEADER]);
  expect(saved()).toEqual({ changes: { chat_header: null } });
});
