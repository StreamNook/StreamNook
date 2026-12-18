// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => null),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({ WebviewWindow: class {}, getCurrentWebviewWindow: () => ({ label: 'main' }) }));

import ChatMessage from './ChatMessage';
import { useAppStore } from '../stores/AppStore';

const PULLS = [
  { id: 'emotesv2_ee8bbd6cde674bb7add3a7cd1366419b', token: 'LULEpic', tier: 'epic' },
  { id: 'emotesv2_32664d3b16e543d8a2c8fe2cb7011503', token: 'LULDivine', tier: 'divine' },
];

function shareMessage(tags: Record<string, string> = {}) {
  return {
    id: 'share-1',
    user_id: '2002',
    username: 'viewer_b',
    display_name: 'Viewer_B',
    color: '#9ACD32',
    badges: [],
    timestamp: '1000',
    content: '',
    provider: 'twitch',
    channel: 'chan',
    tags: {
      id: 'share-1',
      'user-id': '2002',
      login: 'viewer_b',
      'display-name': 'Viewer_B',
      'room-id': '115',
      'msg-id': 'emotelevelingchestshare',
      'system-msg': 'Opened\\sa\\schest\\sand\\sgot\\s2\\semote(s)!',
      'msg-param-emote-id-0': 'emotesv2_32664d3b16e543d8a2c8fe2cb7011503',
      'msg-param-emote-token-0': 'LULDivine',
      'msg-param-emote-rarity-0': '5',
      'msg-param-emote-id-1': 'emotesv2_ee8bbd6cde674bb7add3a7cd1366419b',
      'msg-param-emote-token-1': 'LULEpic',
      'msg-param-emote-rarity-1': '4',
      ...tags,
    },
    segments: [],
    metadata: {
      is_action: false,
      is_mentioned: false,
      is_first_message: false,
      is_from_shared_chat: false,
      msg_type: 'emotelevelingchestshare',
      shown_name: 'Viewer_B',
      legendary_pulls: PULLS,
    },
  };
}

describe('ChatMessage Emote Chest share card', () => {
  let container: HTMLDivElement;
  let root: Root;
  let saved: ReturnType<typeof useAppStore.getState>['settings'];

  beforeEach(() => {
    saved = useAppStore.getState().settings;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useAppStore.setState({ settings: saved });
  });

  const pullsRow = () => container.querySelector('[data-legendary-pulls]');

  it('says who opened an Emote Chest and lists the pulls rarest first, each with its rarity word', () => {
    act(() => {
      root.render(<ChatMessage message={shareMessage() as never} />);
    });
    expect(container.textContent).toContain('Viewer_B');
    expect(container.textContent).toContain('opened an Emote Chest');
    const row = pullsRow();
    expect(row).not.toBeNull();
    expect([...row!.querySelectorAll('img')].map((img) => img.getAttribute('alt'))).toEqual(['LULDivine', 'LULEpic']);
    const words = [...row!.querySelectorAll('.sn-legendary-ink')];
    expect(words.map((w) => w.textContent)).toEqual(['Divine', 'Epic']);
    expect(words.map((w) => w.getAttribute('data-tier'))).toEqual(['divine', 'epic']);
    expect(container.querySelector('.sn-legendary-ring')).toBeNull();
  });

  it('draws the same card for a share that arrives through shared chat', () => {
    act(() => {
      root.render(<ChatMessage message={shareMessage({ 'msg-id': 'sharedchatnotice', 'source-msg-id': 'emotelevelingchestshare' }) as never} />);
    });
    expect([...pullsRow()!.querySelectorAll('img')].map((img) => img.getAttribute('alt'))).toEqual(['LULDivine', 'LULEpic']);
  });

  it('opens the emote card for a pull', () => {
    const onEmoteOpen = vi.fn();
    act(() => {
      root.render(<ChatMessage message={shareMessage() as never} onEmoteOpen={onEmoteOpen} />);
    });
    const first = pullsRow()!.querySelector('button') as HTMLButtonElement;
    act(() => {
      first.click();
    });
    expect(onEmoteOpen).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'twitch',
        id: 'emotesv2_32664d3b16e543d8a2c8fe2cb7011503',
        name: 'LULDivine',
        channelLogin: 'chan',
        channelId: '115',
      }),
      [expect.objectContaining({ id: 'emotesv2_32664d3b16e543d8a2c8fe2cb7011503' })],
    );
  });

  it("uses the viewer's own wording, with {emotes} filled in", () => {
    useAppStore.setState({
      settings: { ...saved, chat_events: { ...saved.chat_events, event_templates: { legendary: '{username} pulled {emotes}' } } },
    });
    act(() => {
      root.render(<ChatMessage message={shareMessage() as never} />);
    });
    expect(container.textContent).toContain('pulled LULDivine LULEpic');
    expect(container.textContent).not.toContain('opened an Emote Chest');
  });
});
