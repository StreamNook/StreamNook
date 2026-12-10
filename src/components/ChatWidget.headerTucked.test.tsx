// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import ChatWidget, { type ChatWidgetChannelOverride } from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const chat = vi.hoisted(() => ({
  connectChat: vi.fn(), sendMessage: vi.fn(), setPaused: vi.fn(), isConnected: true,
  roomState: { subsOnly: false, modes: null }, userBadges: '',
}));
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn((command: string) => command === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

const slice = (header_tucked: boolean): ChatWidgetChannelOverride => ({
  provider: 'twitch',
  context: 'main',
  user_login: 'room',
  user_id: '2',
  user_name: 'Room',
  is_live: true,
  started_at: new Date(Date.now() - 60_000).toISOString(),
  header_tucked,
});

async function mount(override: ChatWidgetChannelOverride) {
  mockWindows('main');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<ChatWidget channelOverride={override} />));
  const done = () => {
    act(() => root.unmount());
    host.remove();
    clearMocks();
  };
  return { host, done };
}

it('folded, the measured chrome holds only the glance line; the full row lives outside it', async () => {
  const ui = await mount(slice(true));
  try {
    const chrome = ui.host.querySelector('[data-chat-chrome]');
    const glance = ui.host.querySelector('[data-chat-glance]');
    const row = ui.host.querySelector('.chat-header-row');
    expect(chrome).not.toBeNull();
    expect(glance?.closest('[data-chat-chrome]')).toBe(chrome);
    expect(row).not.toBeNull();
    expect(row!.closest('[data-chat-chrome]')).toBeNull();
    expect(row!.closest('[data-chat-reveal-row]')).not.toBeNull();
  } finally {
    ui.done();
  }
});

it('folded, there is one uptime, on the glance line', async () => {
  const ui = await mount(slice(true));
  try {
    const uptimes = ui.host.querySelectorAll('.chat-header-uptime');
    expect(uptimes).toHaveLength(1);
    expect(uptimes[0].closest('[data-chat-glance]')).not.toBeNull();
  } finally {
    ui.done();
  }
});

it('unfolded, the header is as it was: the row inside the measured chrome, no glance line', async () => {
  const ui = await mount(slice(false));
  try {
    expect(ui.host.querySelector('[data-chat-glance]')).toBeNull();
    expect(ui.host.querySelector('.chat-header-row')?.closest('[data-chat-chrome]')).not.toBeNull();
    const uptimes = ui.host.querySelectorAll('.chat-header-uptime');
    expect(uptimes).toHaveLength(1);
    expect(uptimes[0].closest('.chat-header-row')).not.toBeNull();
  } finally {
    ui.done();
  }
});

it('folded, there is one status dot on the glance line and clicking it pins the header open', async () => {
  const ui = await mount(slice(true));
  try {
    const dots = ui.host.querySelectorAll('.chat-header-dot');
    expect(dots).toHaveLength(1);
    expect(dots[0].closest('[data-chat-glance]')).not.toBeNull();
    expect(ui.host.querySelector('.chat-header-row .chat-header-dot')).toBeNull();

    const glance = ui.host.querySelector<HTMLElement>('[data-chat-glance]')!;
    const revealRow = ui.host.querySelector<HTMLElement>('[data-chat-reveal-row]')!;
    expect(glance.className).toContain('cursor-pointer');
    expect(revealRow.style.transform).toContain('-100%');

    await act(async () => {
      glance.click();
    });
    expect(revealRow.style.transform).toMatch(/^translateY\(0(px)?\)$/);
  } finally {
    ui.done();
  }
});
