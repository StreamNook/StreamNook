// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import { useAppStore } from '../stores/AppStore';
import { OwnLineRefusedError, useChatConnectionStore, type OwnLineComposer, type RoomModeView } from '../stores/chatConnectionStore';
import ChatWidget from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const chat = vi.hoisted(() => ({
  connectChat: vi.fn(), sendMessage: vi.fn(), setPaused: vi.fn(), isConnected: true,
  roomState: { subsOnly: false, slow: 0, modes: null as RoomModeView | null }, userBadges: '',
}));
const composers = vi.hoisted(() => new Set<import('../stores/chatConnectionStore').OwnLineComposer>());
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('../stores/chatConnectionStore', async (importOriginal) => ({
  ...await importOriginal<typeof import('../stores/chatConnectionStore')>(),
  subscribeOwnLines: (c: OwnLineComposer) => {
    composers.add(c);
    return () => composers.delete(c);
  },
}));
vi.mock('./ChatMessageList', () => ({ default: () => null }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn((command: string) => command === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

const refusedLine = (text: string) => ({ key: 'room', tempId: 'local-1', text, replyTo: null, reason: 'you are sending messages too quickly' });

async function mount() {
  mockWindows('multichat-default');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  await act(async () => root.render(<ChatWidget channelOverride={{ user_login: 'room', user_id: '2' }} />));
  const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
  const type = (value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, value);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const enter = () => act(async () => {
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  const done = () => {
    act(() => root.unmount());
    host.remove();
    chat.sendMessage.mockReset();
    clearMocks();
  };
  const rerender = () => act(async () => root.render(<ChatWidget channelOverride={{ user_login: 'room', user_id: '2' }} />));
  return { host, box, type, enter, rerender, done };
}

it('a refused send comes back into the empty box with why, and Send again sends it', async () => {
  const previous = useAppStore.getState().currentUser;
  chat.sendMessage.mockReset().mockImplementationOnce(async (text: string) => {
    for (const c of composers) if (c.refused(refusedLine(text))) break;
    throw new OwnLineRefusedError('Twitch refused it');
  }).mockResolvedValue(true);
  const ui = await mount();
  try {
    await ui.type('hello chat');
    await ui.enter();
    expect(chat.sendMessage).toHaveBeenCalledOnce();
    expect(ui.box.value).toBe('hello chat');
    const note = ui.host.querySelector('[role="alert"]')!;
    expect(note.textContent).toContain('Not sent: you are sending messages too quickly');
    const again = Array.from(note.querySelectorAll('button')).find((b) => b.textContent === 'Send again')!;
    await act(async () => again.click());
    expect(chat.sendMessage).toHaveBeenCalledTimes(2);
    expect(chat.sendMessage.mock.lastCall?.[0]).toBe('hello chat');
    expect(ui.box.value).toBe('');
    expect(ui.host.textContent).not.toContain('Not sent:');
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('the Not sent note does not come back when the same words are typed again after a good send', async () => {
  const previous = useAppStore.getState().currentUser;
  chat.sendMessage.mockReset().mockImplementationOnce(async (text: string) => {
    for (const c of composers) if (c.refused(refusedLine(text))) break;
    throw new OwnLineRefusedError('Twitch refused it');
  }).mockResolvedValue(true);
  const ui = await mount();
  try {
    await ui.type('hello chat');
    await ui.enter();
    expect(ui.host.textContent).toContain('Not sent:');
    await ui.enter();
    expect(chat.sendMessage).toHaveBeenCalledTimes(2);
    expect(ui.box.value).toBe('');
    await ui.type('hello chat');
    expect(ui.host.textContent).not.toContain('Not sent:');
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('a send that reports nothing went out puts the words back in the box', async () => {
  const previous = useAppStore.getState().currentUser;
  chat.sendMessage.mockReset().mockResolvedValue(false);
  const ui = await mount();
  try {
    await ui.type('are you there');
    await ui.enter();
    expect(chat.sendMessage).toHaveBeenCalledOnce();
    expect(ui.box.value).toBe('are you there');
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('a refused line comes back as the typed words, without the duplicate-bypass tail', async () => {
  const previous = useAppStore.getState().currentUser;
  const ui = await mount();
  try {
    await ui.type('');
    await act(async () => {
      for (const c of composers) if (c.refused(refusedLine('same again \u{E0000}'))) break;
    });
    expect(ui.box.value).toBe('same again');
    await act(async () => {
      for (const c of composers) if (c.put(refusedLine('more \u{E0000}'))) break;
    });
    expect(ui.box.value).toBe('same again more');
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('Send again is off while the room does not let you chat', async () => {
  const previous = useAppStore.getState().currentUser;
  chat.sendMessage.mockReset().mockImplementationOnce(async (text: string) => {
    for (const c of composers) if (c.refused(refusedLine(text))) break;
    throw new OwnLineRefusedError('Twitch refused it');
  });
  const ui = await mount();
  try {
    await ui.type('hello chat');
    await ui.enter();
    const again = () => Array.from(ui.host.querySelectorAll('button')).find((b) => b.textContent === 'Send again')!;
    expect(again().disabled).toBe(false);
    chat.roomState.subsOnly = true;
    await ui.rerender();
    expect(again().disabled).toBe(true);
  } finally {
    chat.roomState.subsOnly = false;
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('a line the room dropped says so once, in its note, and Send again waits for the room to reconnect', async () => {
  const previous = useAppStore.getState().currentUser;
  const addToast = useAppStore.getState().addToast;
  const toasts = vi.fn();
  useAppStore.setState({ addToast: toasts });
  const channelsBefore = useChatConnectionStore.getState().channels;
  chat.sendMessage.mockReset().mockImplementationOnce(async (text: string) => {
    for (const c of composers) if (c.refused({ ...refusedLine(text), reason: 'chat is not connected' })) break;
    return false;
  });
  const ui = await mount();
  try {
    await ui.type('hello chat');
    await ui.enter();
    expect(ui.box.value).toBe('hello chat');
    expect(ui.host.querySelector('[role="alert"]')?.textContent).toContain('Not sent: chat is not connected');
    expect(toasts).not.toHaveBeenCalled();

    const again = () => Array.from(ui.host.querySelectorAll('button')).find((b) => b.textContent === 'Send again')!;
    const withHistory = new Map(useChatConnectionStore.getState().channels);
    withHistory.set('room', { ...withHistory.get('room'), messages: [{ id: 'earlier', content: 'hi', user_id: '9', username: 'other', display_name: 'Other', timestamp: '0', badges: [], tags: {} }] } as never);
    useChatConnectionStore.setState({ channels: withHistory });
    chat.isConnected = false;
    await ui.rerender();
    expect(again().disabled).toBe(true);
    chat.isConnected = true;
    await ui.rerender();
    expect(again().disabled).toBe(false);
  } finally {
    chat.isConnected = true;
    useChatConnectionStore.setState({ channels: channelsBefore });
    useAppStore.setState({ addToast });
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('a restored line is not wiped when a slow-room send then reports it went out', async () => {
  const previous = useAppStore.getState().currentUser;
  chat.roomState.slow = 30;
  chat.sendMessage.mockReset().mockImplementationOnce(async (text: string) => {
    for (const c of composers) if (c.refused(refusedLine(text))) break;
    return true;
  });
  const ui = await mount();
  try {
    await ui.type('hello chat');
    await ui.enter();
    expect(chat.sendMessage).toHaveBeenCalledOnce();
    expect(ui.box.value).toBe('hello chat');
  } finally {
    chat.roomState.slow = 0;
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('the Not sent note goes as soon as the restored words are edited', async () => {
  const previous = useAppStore.getState().currentUser;
  chat.sendMessage.mockReset().mockImplementationOnce(async (text: string) => {
    for (const c of composers) if (c.refused(refusedLine(text))) break;
    throw new OwnLineRefusedError('Twitch refused it');
  });
  const ui = await mount();
  try {
    await ui.type('hello chat');
    await ui.enter();
    expect(ui.host.textContent).toContain('Not sent:');
    await ui.type('hello chat!');
    await ui.type('hello chat');
    expect(ui.host.textContent).not.toContain('Not sent:');
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('a refused line with other words in the box stays in chat, and the box is untouched', async () => {
  const previous = useAppStore.getState().currentUser;
  const ui = await mount();
  try {
    await ui.type('still typing');
    let taken: ReturnType<OwnLineComposer['refused']> = null;
    await act(async () => {
      for (const c of composers) if ((taken = c.refused(refusedLine('earlier line')))) break;
    });
    expect(taken).toBe('kept');
    expect(ui.box.value).toBe('still typing');
    expect(ui.host.textContent).not.toContain('Not sent:');

    let put = false;
    await act(async () => {
      for (const c of composers) if ((put = c.put(refusedLine('earlier line')))) break;
    });
    expect(put).toBe(true);
    expect(ui.box.value).toBe('still typing earlier line');
    let other: ReturnType<OwnLineComposer['refused']> = 'kept';
    await act(async () => {
      other = [...composers].map((c) => c.refused({ ...refusedLine('x'), key: 'elsewhere' })).find(Boolean) ?? null;
    });
    expect(other).toBeNull();
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});
