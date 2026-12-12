// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

import { useAppStore } from '../../stores/AppStore';
import ChatTextSizeButton from './ChatTextSizeButton';
import { ChatProfileProvider } from './ChatProfileContext';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

const settings = useAppStore.getState().settings;
const mine = { id: 'mine', name: 'Mine', icon: 'eye', overrides: { font_size: 27 } };
let host: HTMLDivElement;
let root: Root;
const press = (label: string) =>
  act(async () => {
    const buttons = [...document.querySelectorAll('button')];
    buttons.find((b) => b.getAttribute('aria-label') === label || b.textContent === label)!.click();
  });
const saved = () => vi.mocked(invoke).mock.calls.filter(([c]) => c === 'set_settings_fields').at(-1)?.[1];
const mount = (profile: string | null) =>
  act(async () =>
    root.render(
      <ChatProfileProvider paneOverride={profile}>
        <ChatTextSizeButton />
      </ChatProfileProvider>,
    ),
  );

beforeEach(() => {
  vi.mocked(invoke).mockClear();
  useAppStore.setState({
    settings: { ...settings, chat_design: { ...settings.chat_design, font_size: 15 }, chat_profiles: { active_id: null, auto_streaming_profile_id: null, profiles: [mine] } } as never,
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  useAppStore.setState({ settings });
});

it('changes the size one step at a time, at once', async () => {
  await mount(null);
  await press('Text size');
  await press('Larger text');
  await press('Larger text');
  expect(document.body.textContent).toContain('17 px');
  expect(saved()).toEqual({ changes: { 'chat_design.font_size': 17 } });
  await press('Back to 14 px');
  expect(saved()).toEqual({ changes: { 'chat_design.font_size': 14 } });
});

it('changes the chat profile that sets the size, up to what a profile allows', async () => {
  await mount('mine');
  await press('Text size');
  await press('Larger text');
  expect(saved()).toEqual({ changes: { 'chat_profiles.profiles': [{ ...mine, overrides: { font_size: 28 } }] } });
  expect(useAppStore.getState().settings.chat_design?.font_size).toBe(15);
  expect(document.querySelector<HTMLButtonElement>('[aria-label="Larger text"]')!.disabled).toBe(true);
});
