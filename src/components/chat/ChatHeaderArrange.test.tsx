// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn(async (..._args: unknown[]): Promise<unknown> => null) }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: invokeMock,
}));

import { ChatHeaderArrangeActions, ChatHeaderTrays } from './ChatHeaderArrange';
import { DEFAULT_CHAT_HEADER, addChatHeaderWidget, hiddenChatHeaderWidgets } from './chatHeaderLayout';
import { useAppStore } from '../../stores/AppStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settings = useAppStore.getState().settings;
let host: HTMLDivElement;
let root: Root;
const tray = (id: string) =>
  [...host.querySelectorAll(`[data-chat-header-tray="${id}"] [data-chat-header-piece]`)].map((el) =>
    el.getAttribute('data-chat-header-piece'),
  );
const press = (label: string) =>
  act(async () =>
    [...host.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === label || b.textContent === label)!.click(),
  );
const saved = () => invokeMock.mock.calls.filter(([command]) => command === 'set_settings_fields').at(-1);

beforeEach(async () => {
  invokeMock.mockClear();
  useAppStore.setState({ settings: { ...settings, chat_header: undefined } });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <>
        <ChatHeaderTrays />
        <ChatHeaderArrangeActions />
      </>,
    ),
  );
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useAppStore.setState({ settings });
});

it('a press moves a piece in or out, at once and saved', async () => {
  expect(tray('shown')).toEqual([...DEFAULT_CHAT_HEADER]);
  expect(tray('hidden')).toEqual(hiddenChatHeaderWidgets(DEFAULT_CHAT_HEADER));
  await press('Show Live time');
  const shown = addChatHeaderWidget(DEFAULT_CHAT_HEADER, 'uptime');
  expect(tray('shown')).toEqual(shown);
  await press('Hide Look and filter');
  expect(tray('hidden')).toContain('look');
  expect(tray('hidden')).not.toContain('uptime');
  expect(saved()).toEqual([
    'set_settings_fields',
    { changes: { chat_header: shown.filter((id) => id !== 'look') } },
  ]);
});

it('hides it all, and goes back to the usual set', async () => {
  await press('Hide it all');
  expect(tray('shown')).toEqual([]);
  expect(saved()).toEqual(['set_settings_fields', { changes: { chat_header: [] } }]);
  await press('Reset');
  expect(tray('shown')).toEqual([...DEFAULT_CHAT_HEADER]);
  expect(saved()).toEqual(['set_settings_fields', { changes: { chat_header: null } }]);
});
